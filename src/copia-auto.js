import { hojeIso, iso } from './datas.js';
import { dados } from './bd.js';
import { toast } from './estado.js';
import { Sync } from './sync.js';
import { construirCopia } from './exportar.js';

/* Cópia de segurança automática: uma vez por dia, com a app aberta, para uma pasta escolhida pelo utilizador
 * (File System Access API: Chrome e Edge). Só grava depois de confirmar os dados com o registo partilhado. */
const NOME_BD = 'registo-altas-pasta';
const NOME_RE = /^copia_auto_registo_altas_(\d{4}-\d{2}-\d{2})\.json$/;
export const MAX_COPIAS_DIARIAS = 30;

let onRender = () => {};
export function configurarCopiaAuto({ render }) { onRender = render; }

function bd(modo, fn) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(NOME_BD, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pasta');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction('pasta', modo);
      const out = fn(tx.objectStore('pasta'));
      tx.oncomplete = () => { r.result.close(); res(out?.result); };
      tx.onerror = tx.onabort = () => { r.result.close(); rej(tx.error); };
    };
  });
}

// Nomes a apagar: ficam as 30 cópias mais recentes e a primeira de cada mês. Só considera ficheiros criados pela app.
export function copiasAApagar(nomes) {
  const lista = nomes.filter(n => NOME_RE.test(n)).sort();
  const primeiraDoMes = new Map();
  lista.forEach(n => { const m = NOME_RE.exec(n)[1].slice(0, 7); if (!primeiraDoMes.has(m)) primeiraDoMes.set(m, n); });
  const manter = new Set([...lista.slice(-MAX_COPIAS_DIARIAS), ...primeiraDoMes.values()]);
  return lista.filter(n => !manter.has(n));
}

export const CopiaAuto = {
  pasta: null, // { handle, conta }
  permissao: '',
  erro: '',
  avisou: false,
  aCorrer: false,

  get suportada() { return typeof window.showDirectoryPicker === 'function'; },
  // Quem pode configurar: administradores ou, sem registo partilhado, o próprio utilizador.
  get disponivel() { return Sync.user ? Sync.admin : !Sync.disponivel || Sync.pronto; },
  get daConta() { return !!this.pasta && this.pasta.conta === (Sync.user ? Sync.email : ''); },
  get ultima() { return Number(localStorage.getItem('copiaAutoUltima')) || 0; },

  async iniciar() {
    if (!this.suportada) return;
    try { this.pasta = await bd('readonly', st => st.get('pasta')) || null; } catch (e) { console.warn(e); return; }
    await this.verificar();
  },

  async escolher() {
    let handle;
    try { handle = await window.showDirectoryPicker({ id: 'copias-altas', mode: 'readwrite', startIn: 'documents' }); }
    catch (e) { if (e.name !== 'AbortError') toast('Não foi possível usar essa pasta'); return; }
    this.pasta = { handle, conta: Sync.user ? Sync.email : '' };
    this.erro = '';
    try { await bd('readwrite', st => st.put(this.pasta, 'pasta')); } catch (e) { console.warn(e); }
    await this.verificar(true);
  },

  async autorizar() {
    if (!this.pasta) return;
    this.permissao = await this.pasta.handle.requestPermission({ mode: 'readwrite' }).catch(() => 'denied');
    await this.verificar(true);
  },

  async parar() {
    this.pasta = null; this.permissao = ''; this.erro = '';
    localStorage.removeItem('copiaAutoUltima');
    try { await bd('readwrite', st => st.delete('pasta')); } catch (e) { console.warn(e); }
    onRender();
  },

  // Faz a cópia do dia, se ainda não existir. «forcar» repete-a.
  async verificar(forcar = false) {
    if (!this.pasta || this.aCorrer || !this.disponivel || !this.daConta) return false;
    this.aCorrer = true;
    try {
      this.permissao = await this.pasta.handle.queryPermission({ mode: 'readwrite' }).catch(() => 'prompt');
      if (this.permissao !== 'granted') {
        if (!this.avisou) toast('As cópias automáticas estão paradas: autorize de novo a pasta em Definições → Geral.', 7000);
        this.avisou = true;
        return false;
      }
      const hoje = hojeIso();
      if (!forcar && this.ultima && iso(new Date(this.ultima)) === hoje) return false;
      if (Sync.user && Sync.primeiraSincronizacao) return false;
      const copia = await construirCopia();
      // Uma cópia incompleta não substitui nem adia a cópia do dia.
      if (copia.aviso || !dados.size) {
        if (forcar) toast(copia.aviso ? 'Sem ligação ao registo partilhado: a cópia será feita quando houver rede.' : 'Ainda não há registos para copiar.', 5000);
        return false;
      }
      const texto = JSON.stringify(copia, null, 1);
      const ficheiro = await this.pasta.handle.getFileHandle(`copia_auto_registo_altas_${hoje}.json`, { create: true });
      const w = await ficheiro.createWritable();
      await w.write(texto);
      await w.close();
      if (await (await ficheiro.getFile()).text() !== texto) throw new Error('A cópia gravada não coincide');
      localStorage.setItem('copiaAutoUltima', String(Date.now()));
      this.erro = '';
      if (forcar) toast('Cópia de segurança guardada na pasta escolhida');
      try {
        const nomes = [];
        for await (const [nome, h] of this.pasta.handle.entries()) if (h.kind === 'file') nomes.push(nome);
        for (const nome of copiasAApagar(nomes)) await this.pasta.handle.removeEntry(nome);
      } catch (e) { console.warn('Cópias antigas não arrumadas', e); }
      return true;
    } catch (e) {
      console.warn('Cópia automática', e);
      this.erro = e.name === 'NotFoundError' ? 'A pasta escolhida já não existe ou não está acessível.' : 'Não foi possível gravar a última cópia automática.';
      if (!this.avisou || forcar) toast(`${this.erro} Veja Definições → Geral.`, 6000);
      this.avisou = true;
      return false;
    } finally { this.aCorrer = false; onRender(); }
  },
};
