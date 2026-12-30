import { hojeIso, somaDias, iso, lerDataTexto, fmtCurta } from './datas.js';
import {
  AREAS, aplicarEstrutura, payloadEstrutura, assinaturaEstrutura, descreverAlteracoes, ENF_LISTA, estadoEstrutura, ORDEM_ENF,
} from './estrutura.js';
import {
  campoValido, valorValido, rotuloCampo, valorCampo, definirValorCampo, novoRec,
  fmtNum, limparNome, pl,
} from './calculos.js';
import {
  BD, dados, meta, pendentesLocais, chavePendente, marcarPendente, limparPendentes,
  obterMeta, guardarMeta, gravarLocal, relogio, verTs, tsNum, canal,
} from './bd.js';
import { estado, toast, confirmar, diaFechado } from './estado.js';
import { Notificacoes } from './notificacoes.js';

const SERVICO = 'mi';
const JANELA_DIAS = 60;
const ATRASO_ENVIO = 800;
const MAX_CAMPOS_ENVIO = 6; // tem de coincidir com MAX_CAMPOS em scripts/gerar-regras.mjs

const carregamentos = {};
export function carregarScript(src) {
  return carregamentos[src] ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => { delete carregamentos[src]; rej(new Error(`Não foi possível carregar ${src}`)); };
    document.head.appendChild(s);
  });
}

let hooks = {
  render: () => {},
  renderRemoto: () => {},
  atualizarIndicadorNuvem: () => {},
  atualizarResumo: () => {},
  descarregarObsPendentes: () => {},
  aposSincronizar: () => {},
  aoLimpar: async () => {},
  plataforma: () => ({ so: 'outro', nav: 'outro' }),
  instalada: () => false,
};
export function configurarSync(h) { hooks = { ...hooks, ...h }; }

export const nomeDe = email => {
  const e = String(email || '').toLowerCase();
  return limparNome(Sync.nomes[e]) || e;
};

export const Sync = {
  disponivel: false,
  pronto: false,
  fb: null, auth: null, db: null,
  user: null,
  acesso: 'desconhecido',
  config: null,
  avisoRecusa: '',
  appCheck: '', // '' (por configurar), 'a-verificar', 'ok' ou 'erro'
  estado: 'desligado',
  erro: '',
  cancelarDias: null,
  cancelarConfig: null,
  cancelarEstrutura: null,
  primeiraSincronizacao: true,
  ultimaSinc: null,
  remoto: new Map(),
  buscados: new Map(),
  filaEnvio: new Map(),
  temporizadorEnvio: null,
  tentativas: new Map(),
  falhasDia: new Set(),
  enviosEmCurso: 0,
  _envioAtual: null,
  _reenviar: false,
  _geracao: 0, // muda em cada troca de sessão: invalida os envios da sessão anterior

  chaveSincTotal() { return `sincTotal:${this.email}`; },
  get email() { return (this.user?.email || '').toLowerCase(); },
  get nomes() { const n = this.config?.nomes; return n && typeof n === 'object' ? n : {}; },
  get nomeProprio() { return limparNome(this.nomes[this.email]) || limparNome(this.user?.displayName || '') || this.email; },
  get admin() { return this.acesso === 'autorizado' && !!this.config?.admins?.includes(this.email); },
  // Conta só de consulta: vê e exporta, mas não altera o registo.
  get leitor() { return this.acesso === 'autorizado' && this.temPapel('leitores') && !this.temPapel('admins') && !this.temPapel('emails'); },
  temPapel(lista, email = this.email) { return (this.config?.[lista] || []).some(x => String(x).toLowerCase() === email); },
  get ativo() { return !!this.user && this.acesso === 'autorizado'; },
  get corte() { return somaDias(hojeIso(), -JANELA_DIAS); },

  // Alterações por enviar da conta atual (as de outras contas esperam que estas voltem a iniciar sessão).
  pendentesProprios() { return [...pendentesLocais.values()].filter(p => !p.por || p.por === this.email); },
  porEnviar() { return this.leitor ? 0 : this.pendentesProprios().length; },

  async iniciar() {
    if (!window.FIREBASE_CONFIG) return;
    this.disponivel = true;
    hooks.atualizarIndicadorNuvem();
    try {
      await carregarScript('lib/firebase-bundle.js');
      const F = this.fb = window.FB;
      const appFb = F.initializeApp(window.FIREBASE_CONFIG);
      if (window.FIREBASE_APPCHECK_SITE_KEY) {
        this.appCheck = 'a-verificar';
        const ac = F.initializeAppCheck(appFb, { provider: new F.ReCaptchaEnterpriseProvider(window.FIREBASE_APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
        F.getAppCheckToken(ac).then(() => { this.appCheck = 'ok'; }, e => { console.warn('App Check', e); this.appCheck = 'erro'; }).then(() => this.atualizarUI());
      }
      this.auth = F.getAuth(appFb);
      this.auth.languageCode = 'pt-PT';
      this.db = F.initializeFirestore(appFb, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
      const q = new URLSearchParams(location.search);
      if (location.hostname === 'localhost' && q.has('emulador')) {
        F.connectAuthEmulator(this.auth, 'http://localhost:9099', { disableWarnings: true });
        F.connectFirestoreEmulator(this.db, 'localhost', 8080);
        window.__entrarTeste = email => F.signInWithCredential(this.auth,
          F.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: email })));
      }
      F.onAuthStateChanged(this.auth, u => {
        this.user = u;
        this.desligar();
        if (u) this.verificarAcesso();
        this.pronto = true;
        this.atualizarUI();
      });
    } catch (e) { this.falha(e); }
  },

  refConfig() { return this.fb.doc(this.db, 'servicos', SERVICO, 'config', 'acesso'); },
  refEstrutura() { return this.fb.doc(this.db, 'servicos', SERVICO, 'config', 'estrutura'); },
  refDia(data) { return this.fb.doc(this.db, 'servicos', SERVICO, 'dias', data); },
  colAuditoria() { return this.fb.collection(this.db, 'servicos', SERVICO, 'auditoria'); },
  colDias() { return this.fb.collection(this.db, 'servicos', SERVICO, 'dias'); },

  verificarAcesso() {
    this.acesso = 'desconhecido';
    this.estado = 'a-ligar';
    this.cancelarConfig = this.fb.onSnapshot(this.refConfig(), { includeMetadataChanges: true }, snap => {
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists()) {
        if (snap.metadata.fromCache) return;
        this.config = null; this.acesso = 'sem-config'; this.pararDias(); this.desligarEstrutura();
      } else {
        const eraLeitor = this.acesso === 'autorizado' ? this.leitor : null;
        this.config = snap.data();
        const lista = [...(this.config.admins || []), ...(this.config.emails || []), ...(this.config.leitores || [])].map(x => String(x).toLowerCase());
        if (lista.includes(this.email)) {
          if (this.acesso !== 'autorizado') {
            this.acesso = 'autorizado';
            this.ligarEstrutura();
            this.ligarDias();
          } else if (eraLeitor !== this.leitor) this.mudouPapel();
        } else { this.acesso = 'sem-acesso'; this.pararDias(); this.desligarEstrutura(); }
      }
      this.erro = this.avisoRecusa || '';
      this.atualizarUI();
    }, e => {
      if (e.code === 'permission-denied') { this.acesso = 'sem-acesso'; this.config = null; this.pararDias(); this.desligarEstrutura(); this.erro = ''; this.estado = 'desligado'; this.atualizarUI(); }
      else this.falha(e);
    });
  },

  // O administrador mudou o papel desta conta com a app aberta.
  mudouPapel() {
    if (this.leitor) { clearTimeout(this.temporizadorEnvio); this.filaEnvio.clear(); }
    else if (!this.primeiraSincronizacao) this.reconciliarTudo();
    toast(this.leitor ? 'A sua conta passou a ser só de consulta.' : 'A sua conta já pode registar valores.', 6000);
    hooks.render();
  },

  ligarEstrutura() {
    this.desligarEstrutura();
    // Os dias só se leem depois da estrutura: sem ela, os valores das enfermarias personalizadas seriam ignorados.
    let pronta;
    this._estruturaPronta = Promise.race([new Promise(r => { pronta = r; }), new Promise(r => setTimeout(r, 5000))]);
    this.cancelarEstrutura = this.fb.onSnapshot(this.refEstrutura(), { includeMetadataChanges: true }, snap => {
      if (snap.metadata.hasPendingWrites) return;
      if (snap.exists()) {
        const antesAreas = new Set(AREAS.map(a => a.id));
        const antes = new Set(ORDEM_ENF);
        aplicarEstrutura(snap.data(), true);
        // Garante que novas áreas e enfermarias ficam selecionadas por defeito na exportação.
        AREAS.forEach(a => { if (!antesAreas.has(a.id)) estado.exp.areas.add(a.id); });
        ORDEM_ENF.forEach(id => { if (!antes.has(id)) estado.exp.enf.add(id); });
      } else if (!snap.metadata.fromCache) {
        aplicarEstrutura(null, false);
        try { localStorage.removeItem('estruturaLocal'); } catch { /* ignora */ }
      }
      if (!snap.metadata.fromCache || !navigator.onLine) pronta();
      hooks.renderRemoto();
    }, e => {
      pronta();
      if (e.code !== 'permission-denied') console.warn('Estrutura não obtida', e);
    });
  },

  desligarEstrutura() {
    if (this.cancelarEstrutura) { this.cancelarEstrutura(); this.cancelarEstrutura = null; }
  },

  // Lê e grava a estrutura numa transação: exige rede (não fica em fila) e nunca parte de uma cópia desatualizada.
  async _transacaoEstrutura(construir, aviso) {
    if (!this.admin) { toast('Só os administradores podem alterar a estrutura do Serviço'); return false; }
    if (!navigator.onLine) { toast('É necessária ligação à rede para alterar a estrutura ou o fecho de período. Nada foi alterado.', 6000); return false; }
    const antesAreas = new Set(AREAS.map(a => a.id));
    const antes = new Set(ORDEM_ENF);
    let conflito = false, payload;
    const F = this.fb;
    try {
      await this.fb.runTransaction(this.db, async tx => {
        const snap = await tx.get(this.refEstrutura());
        const servidor = snap.exists() ? snap.data() : {};
        payload = construir(servidor);
        conflito = !payload;
        if (conflito) { payload = servidor; return; }
        const txt = descreverAlteracoes(servidor, payload);
        if (!txt.length) return;
        const ref = F.doc(this.colAuditoria());
        payload.aud = ref.id; // as regras exigem que cada alteração tenha a sua entrada no histórico
        tx.set(this.refEstrutura(), payload);
        tx.set(ref, this.entradaAuditoria('estrutura', txt.join('\n')));
      });
    } catch (e) { this.falha(e); return false; }
    aplicarEstrutura(payload, true);
    AREAS.forEach(a => { if (!antesAreas.has(a.id)) estado.exp.areas.add(a.id); });
    ORDEM_ENF.forEach(id => { if (!antes.has(id)) estado.exp.enf.add(id); });
    toast(conflito ? 'Outro administrador alterou entretanto a estrutura. Já vê a versão atual: confirme-a e repita a alteração.' : aviso, conflito ? 8000 : undefined);
    hooks.render();
    return !conflito;
  },

  // Áreas e enfermarias. A data de fecho é sempre a do servidor.
  guardarEstrutura(enfermarias = ENF_LISTA, areas = AREAS) {
    const base = assinaturaEstrutura(ENF_LISTA, AREAS);
    return this._transacaoEstrutura(srv => assinaturaEstrutura(srv.enfermarias, srv.areas) === base
      ? payloadEstrutura(enfermarias, srv.fechadosAte || null, areas) : null, 'Estrutura do Serviço guardada');
  },

  // Fecho de período. As áreas e as enfermarias são sempre as do servidor.
  definirFechoPeriodo(data) {
    return this._transacaoEstrutura(srv => payloadEstrutura(srv.enfermarias || [], data || null, srv.areas || []),
      data ? `Período fechado até ${fmtCurta(data)}` : 'Período reaberto');
  },

  /* ---------- Histórico da administração ---------- */
  entradaAuditoria(tipo, txt) {
    return { quando: this.fb.serverTimestamp(), por: this.email, tipo, txt: txt.length > 1500 ? `${txt.slice(0, 1499)}…` : txt };
  },
  async gravarAcesso(corpo, tipo, txt) {
    const lote = this.fb.writeBatch(this.db);
    lote.set(this.refConfig(), corpo, { merge: true });
    lote.set(this.fb.doc(this.colAuditoria()), this.entradaAuditoria(tipo, txt));
    await lote.commit();
  },
  async auditoria(max = 200) {
    const F = this.fb;
    const snap = await F.getDocs(F.query(this.colAuditoria(), F.orderBy('quando', 'desc'), F.limit(max)));
    if (snap.metadata.fromCache && !navigator.onLine) throw new Error('sem rede');
    return snap.docs.map(d => { const x = d.data(); return { ts: x.quando?.toMillis?.() || 0, por: x.por, tipo: x.tipo, txt: x.txt }; });
  },

  // Há algum valor nestes campos, em qualquer data do registo partilhado? (null = não foi possível saber)
  async temValoresRemotos(campos) {
    if (!navigator.onLine) return null;
    try {
      const snap = await this.fb.getDocs(this.colDias());
      if (snap.metadata.fromCache) return null;
      return snap.docs.some(d => campos.some(c => { const v = d.data().campos?.[c]?.v; return v !== null && v !== undefined; }));
    } catch (e) { console.warn(e); return null; }
  },

  async tornarAdmin() {
    try {
      await this.fb.setDoc(this.refConfig(), { admins: [this.email], emails: [] });
      toast('Ficou como administrador do acesso');
      this.fb.setDoc(this.fb.doc(this.colAuditoria()), this.entradaAuditoria('acesso', `Acesso configurado; administrador: ${this.email}`)).catch(e => console.warn(e));
    } catch (e) { this.falha(e); }
  },

  async alterarLista(lista, email, adicionar, nome = null) {
    email = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('E-mail inválido'); return; }
    const atual = (this.config?.[lista] || []).map(x => String(x).toLowerCase());
    if (adicionar && atual.includes(email)) { toast('Esse e-mail já consta da lista'); return; }
    if (adicionar && lista === 'leitores' && this.temPapel('admins', email)) { toast('Essa conta é de administrador: retire-a primeiro dessa lista', 5000); return; }
    if (!adicionar && lista === 'admins' && atual.filter(x => x !== email).length === 0) { toast('Tem de existir pelo menos um administrador'); return; }
    const F = this.fb;
    const corpo = { [lista]: adicionar ? F.arrayUnion(email) : F.arrayRemove(email) };
    nome = limparNome(nome);
    if (adicionar && nome) corpo.nomes = { [email]: nome };
    // Uma conta não pode ser de consulta e de registo ao mesmo tempo: a atribuição mais recente substitui a anterior.
    const trocas = !adicionar ? [] : (lista === 'leitores' ? ['emails'] : ['leitores']).filter(l => this.temPapel(l, email));
    trocas.forEach(l => { corpo[l] = F.arrayRemove(email); });
    if (!adicionar && !['admins', 'emails', 'leitores'].some(l => l !== lista && this.temPapel(l, email)) && this.nomes[email]) corpo.nomes = { [email]: F.deleteField() };
    try {
      const papel = { admins: 'administrador', emails: 'utilizador', leitores: 'consulta' }[lista];
      await this.gravarAcesso(corpo, 'acesso', adicionar ? `Acesso de ${papel} concedido a ${email}${nome ? ` (${nome})` : ''}` : `Acesso de ${papel} retirado a ${email}`);
      toast(adicionar ? 'Acesso concedido' : 'Acesso retirado');
    } catch (e) { this.falha(e); }
  },

  async definirNome(email, nome) {
    const F = this.fb;
    nome = limparNome(nome);
    try {
      const antes = limparNome(this.nomes[email]);
      await this.gravarAcesso({ nomes: { [email]: nome ?? F.deleteField() } }, 'nome', `Nome de ${email}: ${antes ? `«${antes}»` : 'sem nome'} → ${nome ? `«${nome}»` : 'sem nome'}`);
      toast(nome ? 'Nome guardado' : 'Nome removido');
    } catch (e) { this.falha(e); }
  },

  async ligarDias() {
    const F = this.fb;
    this.pararDias();
    this.estado = 'a-ligar';
    this.primeiraSincronizacao = true;
    const geracao = this._geracao;
    await this._estruturaPronta;
    if (this._geracao !== geracao || !this.ativo) return;
    const chaveTotal = this.chaveSincTotal();
    if (localStorage.getItem('sincTotal') === '1' && !localStorage.getItem(chaveTotal)) {
      localStorage.setItem(chaveTotal, '1');
    }
    if (localStorage.getItem(chaveTotal) !== '1') {
      try {
        const snap = await F.getDocs(this.colDias());
        if (!snap.metadata.fromCache) {
          let mudou = false;
          snap.forEach(d => { if (this.aplicarRemoto(d.data(), d.id, null, true)) mudou = true; });
          localStorage.setItem(chaveTotal, '1');
          if (mudou) hooks.renderRemoto();
        }
      } catch (e) { console.warn('Histórico completo não obtido', e); }
    }
    const q = F.query(this.colDias(), F.where('data', '>=', this.corte));
    this.cancelarDias = F.onSnapshot(q, { includeMetadataChanges: true }, snap => {
      let mudou = false;
      const alteracoes = !this.primeiraSincronizacao && !snap.metadata.fromCache ? [] : null;
      const confirmado = !snap.metadata.hasPendingWrites && !snap.metadata.fromCache;
      snap.docChanges().forEach(ch => {
        if (ch.type === 'removed') return;
        if (this.aplicarRemoto(ch.doc.data(), ch.doc.id, alteracoes, confirmado)) mudou = true;
      });
      if (alteracoes && alteracoes.length) Notificacoes.registar(alteracoes);
      if (this.primeiraSincronizacao && !snap.metadata.fromCache) {
        this.primeiraSincronizacao = false;
        this.reconciliarTudo();
        setTimeout(() => hooks.aposSincronizar(), 1500);
      }
      this.estado = !navigator.onLine ? 'sem-rede' : (snap.metadata.hasPendingWrites || this.filaEnvio.size || this.enviosEmCurso > 0 || this.porEnviar() > 0) ? 'pendente' : snap.metadata.fromCache ? 'sem-rede' : 'sincronizado';
      if (this.estado === 'sincronizado') this.ultimaSinc = new Date();
      if (this.avisoRecusa) { this.estado = 'erro'; this.erro = this.avisoRecusa; }
      else if (this.estado !== 'erro') this.erro = '';
      if (mudou) hooks.renderRemoto(); else hooks.atualizarIndicadorNuvem();
    }, e => {
      this.cancelarDias = null;
      if (e.code === 'permission-denied' && this.acesso === 'autorizado') setTimeout(() => { if (this.acesso === 'autorizado' && !this.cancelarDias) this.ligarDias(); }, 3000);
      this.falha(e);
    });
  },

  // Meses do período, anteriores à janela em escuta, ainda não confirmados com o servidor.
  mesesPorObter(de, ate) {
    const corte = this.corte;
    if (de >= corte) return [];
    const fim = ate < corte ? ate : somaDias(corte, -1);
    const meses = [];
    const agora = Date.now();
    const TTL_MES = 5 * 60000;
    for (let d = `${de.slice(0, 7)}-01`; d <= fim; ) {
      const m = d.slice(0, 7);
      const tBuscado = this.buscados.get(m) || 0;
      if (agora - tBuscado > TTL_MES) meses.push(m);
      const [y, mm] = m.split('-').map(Number);
      d = iso(new Date(y, mm, 1));
    }
    return meses;
  },

  // Com sessão iniciada: os dados do período podem estar incompletos ou desatualizados neste dispositivo?
  periodoPorConfirmar(de, ate) {
    if (!this.user || this.acesso === 'sem-acesso' || this.acesso === 'sem-config') return false;
    if (!this.ativo || !navigator.onLine || this.estado === 'sem-rede') return true;
    return (ate >= this.corte && this.primeiraSincronizacao) || this.mesesPorObter(de, ate).length > 0;
  },

  async garantirPeriodo(de, ate) {
    if (!this.ativo) return false;
    const meses = this.mesesPorObter(de, ate);
    if (!meses.length) return false;
    const F = this.fb;
    try {
      const snap = await F.getDocs(F.query(this.colDias(), F.where('data', '>=', `${meses[0]}-01`), F.where('data', '<=', `${meses[meses.length - 1]}-31`)));
      let mudou = false;
      const confirmado = !snap.metadata.fromCache;
      snap.forEach(d => { if (this.aplicarRemoto(d.data(), d.id, null, confirmado)) mudou = true; });
      if (confirmado) {
        const tsBusca = Date.now();
        meses.forEach(m => this.buscados.set(m, tsBusca));
      }
      return mudou;
    } catch (e) { console.warn('Período antigo não obtido', e); return false; }
  },

  pararDias() {
    if (this.cancelarDias) { this.cancelarDias(); this.cancelarDias = null; }
    this.estado = this.user ? this.estado : 'desligado';
  },
  desligarConfig() { if (this.cancelarConfig) { this.cancelarConfig(); this.cancelarConfig = null; } },
  desligar() {
    this.pararDias();
    this.desligarConfig();
    this.desligarEstrutura();
    // Um envio sem rede fica suspenso até a mesma conta regressar: não pode bloquear a sessão seguinte.
    // Nada se perde: as alterações continuam em «pendentes» e são reenviadas por reconciliarTudo().
    this._geracao++;
    clearTimeout(this.temporizadorEnvio);
    this.filaEnvio.clear(); this._envioAtual = null; this._reenviar = false; this.enviosEmCurso = 0;
    this.acesso = 'desconhecido'; this.config = null; this.estado = 'desligado'; this.erro = ''; this.avisoRecusa = '';
    this.remoto.clear(); this.buscados.clear(); this.tentativas.clear(); this.falhasDia.clear();
  },

  aplicarRemoto(d, id, alteracoes = null, confirmado = true) {
    if (!d || typeof d.data !== 'string' || lerDataTexto(d.data) !== d.data || (id && id !== d.data) || !d.campos) return false;
    const conhecidos = confirmado ? { ...(this.remoto.get(d.data) || {}) } : null;
    const m = obterMeta(d.data);
    const atual = dados.get(d.data);
    const rec = novoRec(d.data, atual);
    let mudou = false;
    const avisos = [];
    for (const [c, info] of Object.entries(d.campos)) {
      if (!campoValido(c) || !info) continue;
      const ts = tsNum(info.ts);
      const v = valorValido(c, info.v);
      const por = typeof info.por === 'string' ? info.por : '';
      if (confirmado) {
        conhecidos[c] = { v, ts, por };
        const pend = pendentesLocais.get(chavePendente(d.data, c));
        if (pend && ts >= pend.ts) limparPendentes([pend]);
      }
      verTs(ts);
      if (ts > tsNum(m.ts[c])) {
        const anterior = valorCampo(atual, c);
        if (anterior !== v && this.email && m.por[c] === this.email && por && por !== this.email) avisos.push(`${rotuloCampo(c)}: ${fmtNum(anterior)} → ${fmtNum(v)}, por ${nomeDe(por)}`);
        if (alteracoes && anterior !== v && por && por !== this.email) alteracoes.push({ data: d.data, c, anterior, v, por, ts });
        definirValorCampo(rec, c, v);
        m.ts[c] = ts; m.por[c] = por;
        mudou = true;
      }
    }
    if (confirmado) this.remoto.set(d.data, conhecidos);
    if (mudou) {
      rec.atualizado = new Date(Math.max(...Object.values(m.ts).map(tsNum))).toISOString();
      guardarMeta(d.data, m); gravarLocal(rec);
      if (avisos.length && alteracoes) alteracoes.avisoProprio = true;
      if (avisos.length) toast(`Valor que registou foi alterado: ${avisos[0]}${avisos.length > 1 ? ` (e mais ${avisos.length - 1})` : ''}`, 6000);
    }
    return mudou;
  },

  pendentes(datas) {
    const proprios = [], semAutor = [];
    for (const data of datas) {
      const m = meta.get(data);
      if (!m) continue;
      const rc = this.remoto.get(data) || {};
      for (const [c, t] of Object.entries(m.ts)) {
        const ts = tsNum(t);
        if (rc[c] && rc[c].ts >= ts) continue;
        const item = { data, c, ts, v: valorCampo(dados.get(data), c) };
        if (m.por[c] === this.email) proprios.push(item);
        else if (!m.por[c]) semAutor.push(item);
      }
    }
    return { proprios, semAutor };
  },

  async reconciliarTudo() {
    const corte = this.corte;
    const propriosMap = new Map();
    const jaConfirmados = [];
    for (const p of pendentesLocais.values()) {
      const rc = this.remoto.get(p.data) || {};
      if (rc[p.c] && rc[p.c].ts >= p.ts) { jaConfirmados.push(p); continue; }
      if (!p.por || p.por === this.email) propriosMap.set(p.chave, p);
    }
    if (jaConfirmados.length) limparPendentes(jaConfirmados);
    const datasJanela = [...meta.keys()].filter(d => d >= corte);
    const { proprios, semAutor } = this.pendentes(datasJanela);
    proprios.forEach(p => {
      const ch = chavePendente(p.data, p.c);
      if (!propriosMap.has(ch)) {
        propriosMap.set(ch, p);
        marcarPendente(p.data, p.c, p.v, p.ts, this.email);
      }
    });
    const semAutorMap = new Map(semAutor.map(p => [chavePendente(p.data, p.c), p]));
    for (const p of pendentesLocais.values()) {
      if (!p.por && !semAutorMap.has(p.chave)) semAutorMap.set(p.chave, p);
    }
    const listaSemAutor = [...semAutorMap.values()];
    if (this.leitor) {
      // Nada se envia: ficam assinaladas em Definições, onde se podem repor os valores do servidor.
      listaSemAutor.forEach(p => marcarPendente(p.data, p.c, p.v, p.ts, ''));
      if (this.pendentesProprios().length) hooks.renderRemoto();
      return;
    }
    for (const p of propriosMap.values()) this.agendar(p.data, p.c, p.v, p.ts, true);
    if (listaSemAutor.length) {
      const dias = [...new Set(listaSemAutor.map(p => p.data))].sort();
      const ok = await confirmar({
        titulo: 'Alterações feitas sem sessão',
        texto: `${listaSemAutor.length === 1 ? 'Existe' : 'Existem'} ${pl(listaSemAutor.length, 'alteração feita', 'alterações feitas')} neste dispositivo sem sessão autorizada (${dias.length > 4 ? `${dias.length} dias, de ${fmtCurta(dias[0])} a ${fmtCurta(dias[dias.length - 1])}` : dias.map(fmtCurta).join(', ')}). Pretende enviá-las para o registo partilhado em seu nome? Se escolher «Descartar», estes valores são substituídos pelos do registo partilhado.`,
        ok: 'Enviar', cancelar: 'Descartar',
      });
      if (ok) {
        listaSemAutor.forEach(p => {
          const m = obterMeta(p.data); m.por[p.c] = this.email; guardarMeta(p.data, m);
          const ts = Math.max(p.ts, 1);
          marcarPendente(p.data, p.c, p.v, ts, this.email);
          this.agendar(p.data, p.c, p.v, ts, true);
        });
      } else {
        const porDia = new Map();
        listaSemAutor.forEach(p => { if (!porDia.has(p.data)) porDia.set(p.data, []); porDia.get(p.data).push(p.c); });
        for (const [data, campos] of porDia) {
          const rc = this.remoto.get(data) || {};
          const m = obterMeta(data);
          const rec = novoRec(data, dados.get(data));
          campos.forEach(c => { definirValorCampo(rec, c, rc[c] ? rc[c].v : null); m.ts[c] = rc[c] ? rc[c].ts : 0; m.por[c] = rc[c] ? rc[c].por : ''; });
          guardarMeta(data, m); gravarLocal(rec);
        }
        limparPendentes(listaSemAutor);
        hooks.render();
      }
    }
    this.enviarAgora();
  },

  agendar(data, c, v, ts, imediato = false) {
    if (!this.ativo || this.leitor) return;
    if (!this.filaEnvio.has(data)) this.filaEnvio.set(data, {});
    this.filaEnvio.get(data)[c] = { v, ts, por: this.email };
    clearTimeout(this.temporizadorEnvio);
    if (!imediato) this.temporizadorEnvio = setTimeout(() => this.enviarAgora(), ATRASO_ENVIO);
    this.estado = navigator.onLine ? 'pendente' : 'sem-rede';
    hooks.atualizarIndicadorNuvem();
  },

  enviarAgora() {
    clearTimeout(this.temporizadorEnvio);
    if (!this.ativo || this.leitor) return Promise.resolve();
    if (this._envioAtual) {
      if (this.filaEnvio.size) this._reenviar = true;
      return this._envioAtual;
    }
    if (!this.filaEnvio.size) return Promise.resolve();
    const geracao = this._geracao;
    const envio = (async () => {
      const F = this.fb;
      do {
        this._reenviar = false;
        const fila = [...this.filaEnvio.entries()];
        this.filaEnvio.clear();
        for (const [data, todos] of fila) {
          const entradas = Object.entries(todos);
          let diaOk = true;
          for (let i = 0; i < entradas.length; i += MAX_CAMPOS_ENVIO) {
            if (this._geracao !== geracao) return;
            if (!this.ativo || this.leitor) { diaOk = false; break; }
            const parte = entradas.slice(i, i + MAX_CAMPOS_ENVIO);
            const campos = Object.fromEntries(parte);
            const lote = F.writeBatch(this.db);
            lote.set(this.refDia(data), { data, alt: Object.keys(campos), campos }, { merge: true });
            for (const [c, info] of parte) {
              lote.set(F.doc(F.collection(this.db, 'servicos', SERVICO, 'historico')), { data, campo: c, v: info.v, ts: info.ts, por: info.por });
            }
            this.enviosEmCurso++;
            try {
              await lote.commit();
              limparPendentes(parte.map(([c, info]) => ({ data, c, ts: info.ts })));
            } catch (e) {
              diaOk = false;
              if (this._geracao !== geracao) return;
              this.recusado(data, parte, e);
              break;
            } finally {
              if (this._geracao === geracao) this.enviosEmCurso--;
            }
          }
          if (this._geracao !== geracao) return;
          if (diaOk) {
            this.tentativas.delete(data);
            this.falhasDia.delete(data);
            if (this.avisoRecusa && !this.tentativas.size && !this.falhasDia.size && !this.pendentesProprios().length) {
              this.avisoRecusa = ''; this.erro = '';
            }
          }
        }
      } while (this._reenviar || this.filaEnvio.size);
      if (this.ativo) {
        if (this.avisoRecusa) { this.estado = 'erro'; this.erro = this.avisoRecusa; }
        else if (!navigator.onLine) this.estado = 'sem-rede';
        else if (this.porEnviar()) this.estado = 'pendente';
        else { this.estado = 'sincronizado'; this.ultimaSinc = new Date(); }
        this.atualizarUI();
      }
    })().finally(() => { if (this._envioAtual === envio) this._envioAtual = null; });
    this._envioAtual = envio;
    return envio;
  },

  recusado(data, parte, e) {
    console.warn('Escrita recusada', data, e);
    const n = (this.tentativas.get(data) || 0) + 1;
    this.tentativas.set(data, n);
    if (e.code !== 'permission-denied') { this.falha(e); return; }
    const fechado = diaFechado(data) && !this.admin;
    if (fechado || n > 2) {
      this.falhasDia.add(data);
      this.avisoRecusa = fechado ? `As alterações feitas neste dispositivo em ${fmtCurta(data)} não foram partilhadas, porque o período até ${fmtCurta(estadoEstrutura.fechadosAte)} foi entretanto fechado. Peça a um administrador que o reabra e toque em «Sincronizar agora», ou reponha os valores do servidor em Definições → Conta e sincronização.` : 'Algumas alterações deste dispositivo foram recusadas pelo servidor e não estão partilhadas. Confirme que a data e a hora do dispositivo estão certas (acerto automático) e volte a editar os valores ou reponha os valores do servidor em Definições → Conta e sincronização.';
      this.erro = this.avisoRecusa; this.estado = 'erro';
      toast(this.erro, 8000); this.atualizarUI(); return;
    }
    setTimeout(async () => {
      if (!this.ativo) return;
      try {
        const F = this.fb;
        const snap = await F.getDocs(F.query(this.colDias(), F.where('data', '==', data)));
        const confirmado = !snap.metadata.fromCache;
        snap.forEach(d => { if (this.aplicarRemoto(d.data(), d.id, null, confirmado)) hooks.renderRemoto(); });
      } catch (err) { console.warn(err); }
      const pendsDia = [...pendentesLocais.values()].filter(p => p.data === data && (!p.por || p.por === this.email));
      if (!pendsDia.length) { this.tentativas.delete(data); return; }
      const m = obterMeta(data);
      pendsDia.forEach(p => {
        const tsNovo = relogio();
        m.ts[p.c] = tsNovo;
        m.por[p.c] = this.email;
        marcarPendente(data, p.c, p.v, tsNovo, this.email);
        this.agendar(data, p.c, p.v, tsNovo, true);
      });
      guardarMeta(data, m);
      this.enviarAgora();
    }, 1500);
  },

  async reporServidor() {
    if (!this.ativo) return;
    const dias = new Set([...this.falhasDia, ...this.pendentesProprios().map(p => p.data)]);
    if (!dias.size) return;
    const F = this.fb;
    try {
      for (const data of dias) {
        const snap = await F.getDocs(F.query(this.colDias(), F.where('data', '==', data)));
        const rc = {};
        snap.forEach(d => {
          const obj = d.data();
          if (obj && obj.campos) Object.entries(obj.campos).forEach(([c, info]) => { if (campoValido(c) && info) rc[c] = { v: valorValido(c, info.v), ts: tsNum(info.ts), por: typeof info.por === 'string' ? info.por : '' }; });
        });
        this.remoto.set(data, rc);
        const rec = novoRec(data, dados.get(data));
        const m = obterMeta(data);
        for (const p of this.pendentesProprios().filter(x => x.data === data)) {
          if (rc[p.c]) {
            definirValorCampo(rec, p.c, rc[p.c].v);
            m.ts[p.c] = rc[p.c].ts; m.por[p.c] = rc[p.c].por;
          } else {
            definirValorCampo(rec, p.c, null);
            delete m.ts[p.c]; delete m.por[p.c];
          }
          pendentesLocais.delete(p.chave);
          if (BD.db) BD.apagar(p.chave, 'pendentes').catch(erroGravacaoLocal);
        }
        guardarMeta(data, m);
        gravarLocal(rec);
        this.tentativas.delete(data);
        this.falhasDia.delete(data);
      }
      this.avisoRecusa = ''; this.erro = '';
      this.estado = navigator.onLine ? 'sincronizado' : 'sem-rede';
      toast('Valores repostos a partir do registo partilhado');
      hooks.render();
    } catch (e) { this.falha(e); }
  },

  sincronizarAgora() {
    if (!this.ativo || this.leitor) return;
    for (const p of pendentesLocais.values()) {
      if (!p.por || p.por === this.email) this.agendar(p.data, p.c, p.v, p.ts, true);
    }
    this.enviarAgora();
  },

  async historico(data) {
    const F = this.fb;
    const snap = await F.getDocs(F.query(F.collection(this.db, 'servicos', SERVICO, 'historico'), F.where('data', '==', data)));
    const itens = [];
    snap.forEach(d => { const h = d.data(); if (campoValido(h.campo)) itens.push({ ...h, ts: tsNum(h.ts) }); });
    return itens.sort((a, b) => b.ts - a.ts);
  },

  async entrarGoogle() {
    const F = this.fb;
    const prov = new F.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account', hl: 'pt-PT' });
    const iosInstalada = hooks.plataforma().so === 'ios' && hooks.instalada();
    try { await F.signInWithPopup(this.auth, prov); }
    catch (e) {
      if (iosInstalada && e.code !== 'auth/cancelled-popup-request') {
        this.erro = 'O início de sessão não foi concluído. Tente de novo; se voltar a falhar no iPhone/iPad, abra o endereço da app diretamente no Safari e inicie lá a sessão.';
        toast(this.erro, 9000); this.atualizarUI(); return;
      }
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        this.erro = 'Não foi possível abrir a janela de início de sessão. Autorize janelas pop-up para este endereço e tente de novo.';
        toast(this.erro, 6000); this.atualizarUI(); return;
      }
      this.falha(e);
    }
  },

  async sair(limpar) {
    const emailAntigo = this.email;
    hooks.descarregarObsPendentes();
    if (this.ativo) {
      await Promise.race([this.enviarAgora(), new Promise(r => setTimeout(r, 4000))]);
    }
    this.desligar();
    await this.fb.signOut(this.auth);
    if (limpar) {
      try { await this.fb.terminate(this.db); await this.fb.clearIndexedDbPersistence(this.db); } catch (e) { console.warn(e); }
      await BD.limpar(); await BD.limpar('meta'); await BD.limpar('pendentes');
      dados.clear(); meta.clear(); pendentesLocais.clear();
      await hooks.aoLimpar();
      localStorage.removeItem('sincTotal');
      if (emailAntigo) localStorage.removeItem(`sincTotal:${emailAntigo}`);
      canal?.postMessage({ tipo: 'limpar' });
      toast('Sessão terminada e dados deste dispositivo apagados');
      setTimeout(() => location.reload(), 800);
    }
  },

  atualizarUI() {
    if (estado.tab === 'definicoes') hooks.renderRemoto();
    else { hooks.atualizarIndicadorNuvem(); if (estado.tab === 'registo') hooks.atualizarResumo(); }
  },

  falha(e) {
    console.error(e);
    const msgs = {
      'auth/network-request-failed': 'Sem ligação à rede.',
      'auth/unauthorized-domain': 'Este endereço não está autorizado no projeto Firebase (Authentication → Definições → Domínios autorizados).',
      'auth/operation-not-allowed': 'O início de sessão com Google não está ativado no projeto Firebase.',
      'auth/too-many-requests': 'Demasiadas tentativas. Tente mais tarde.',
      'unavailable': 'Sem ligação ao servidor. Tente de novo quando houver rede.',
      'permission-denied': `Acesso recusado pelas regras de segurança do Firestore.${this.admin ? ' Confirme na consola do Firebase que estão publicadas as regras da versão 2.5.' : ''}`,
    };
    this.erro = msgs[e && e.code] || `Erro de sincronização${e && e.code ? ` (${e.code})` : ''}.`;
    if (e && e.code === 'permission-denied') this.estado = 'erro';
    toast(this.erro);
    this.atualizarUI();
  },
};

function erroGravacaoLocal(e) { console.error(e); toast('Erro ao guardar os dados'); }
