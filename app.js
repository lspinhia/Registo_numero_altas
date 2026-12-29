'use strict';
/*
 * Registo de Altas — Serviço de Medicina Interna
 * Aplicação web instalável (PWA). Os dados consistem apenas em contagens diárias
 * agregadas (sem dados de doentes). Ficam no dispositivo (IndexedDB) e, com sessão
 * Google autorizada, no registo partilhado do Serviço (Firebase/Cloud Firestore),
 * com o e-mail do autor de cada alteração.
 * © Luís Santos Pinheiro · desenvolvido com Claude Code (ano e versão: ver VERSAO e DATA_VERSAO).
 */

const VERSAO = '1.9.2';
const DATA_VERSAO = '2026-12-28'; // data de publicação da versão (o ano do copyright é o desta data)
const COPYRIGHT = `© ${DATA_VERSAO.slice(0, 4)} Luís Santos Pinheiro · versão ${VERSAO} · desenvolvido com Claude Code`;

/* ---------- Estrutura do Serviço ---------- */
const AREAS = [
  { id: 'A', nome: 'Área A', cor: '#0e7490', enf: [['3B', 'Med. 3-B'], ['3C', 'Med. 3-C']] },
  { id: 'B', nome: 'Área B', cor: '#4f46e5', enf: [['1A', 'Med. 1-A'], ['1B', 'Med. 1-B'], ['1C', 'Med. 1-C']] },
  { id: 'C', nome: 'Área C', cor: '#c2410c', enf: [['1D', 'Med. 1-D'], ['2A', 'Med. 2-A'], ['2C', 'Med. 2-C'], ['UCIMI', 'UCIMI']] },
  { id: 'D', nome: 'Área D', cor: '#be185d', enf: [['2B', 'Med. 2-B'], ['2D', 'Med. 2-D'], ['2F', 'Med. 2-F']] },
];
const ENF = {};
const ORDEM_ENF = [];
AREAS.forEach(a => a.enf.forEach(([id, nome]) => { ENF[id] = { id, nome, area: a }; ORDEM_ENF.push(id); }));
const AREA_POR_ID = Object.fromEntries(AREAS.map(a => [a.id, a]));
const corTextoArea = id => `var(--cor-${id})`;

/* ---------- Datas ---------- */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIAS_ABREV = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const INICIAIS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const deIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const hojeIso = () => iso(new Date());
const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const fmtCurta = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
const fmtLonga = s => { const d = deIso(s); return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const diaSemana = s => DIAS_SEMANA[deIso(s).getDay()];
const diaAbrev = s => DIAS_ABREV[deIso(s).getDay()];
const nomeMes = (ano, mes) => `${MESES[mes]} de ${ano}`;
const ultimoDiaMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();
// Semana ISO 8601: de segunda-feira a domingo; a semana 1 é a que contém a primeira quinta-feira do ano.
const inicioSemana = s => somaDias(s, -((deIso(s).getDay() + 6) % 7));
function semanaIso(s) {
  const qui = deIso(somaDias(inicioSemana(s), 3));
  const ano = qui.getFullYear();
  const n = Math.round((qui - new Date(ano, 0, 1)) / 86400000) / 7;
  return { ano, n: Math.floor(n) + 1 };
}
function rotuloSemana(s) {
  const de = inicioSemana(s), ate = somaDias(de, 6);
  const d1 = deIso(de), d2 = deIso(ate);
  const intervalo = d1.getMonth() === d2.getMonth()
    ? `${d1.getDate()} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}`
    : d1.getFullYear() === d2.getFullYear()
      ? `${d1.getDate()} de ${MESES[d1.getMonth()]} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}`
      : `${d1.getDate()} de ${MESES[d1.getMonth()]} de ${d1.getFullYear()} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}`;
  const w = semanaIso(s);
  return { de, ate, titulo: `Semana ${w.n} de ${w.ano}`, intervalo };
}

function lerDataTexto(t) {
  t = (t || '').trim();
  let y, m, d;
  let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (r) { [y, m, d] = [+r[1], +r[2], +r[3]]; }
  else {
    r = t.match(/^(\d{1,2})[\/\-. ](\d{1,2})(?:[\/\-. ](\d{2}|\d{4}))?$/);
    if (r) { d = +r[1]; m = +r[2]; y = r[3] ? +r[3] : new Date().getFullYear(); if (y < 100) y += 2000; }
    else {
      r = t.match(/^(\d{2})(\d{2})(\d{4})$/); // 12122026
      if (!r) return null;
      d = +r[1]; m = +r[2]; y = +r[3];
    }
  }
  if (y < 2000 || y > 2099) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return iso(dt);
}

function rotuloRelativo(s) {
  const h = hojeIso();
  if (s === h) return 'Hoje';
  if (s === somaDias(h, -1)) return 'Ontem';
  if (s === somaDias(h, 1)) return 'Amanhã';
  if (s > h) return 'Data futura';
  return '';
}

/* ---------- Utilitários ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = v => (v === null || v === undefined) ? '—' : String(v);
const fmtMedia = v => (v === null || v === undefined) ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ehInteiro = v => Number.isInteger(v) && v >= 0;

let temporizadorToast;
function toast(txt, ms = 2200) {
  const t = document.getElementById('toast');
  t.textContent = txt;
  t.classList.add('mostrar');
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => t.classList.remove('mostrar'), ms);
}
// Concordância em número: pl(1, 'dia', 'dias') → «1 dia»; pl(3, …) → «3 dias».
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Janela de diálogo acessível (elemento <dialog> nativo: Esc fecha, foco retido e devolvido).
// Fila FIFO para evitar colisões quando surgem vários diálogos em simultâneo.
let modalAtivo = false;
const filaModal = [];
function confirmar(opc) {
  return new Promise(resolve => {
    const executar = () => {
      modalAtivo = true;
      abrirModal(opc).then(r => {
        modalAtivo = false;
        resolve(r);
        if (filaModal.length) filaModal.shift()();
      });
    };
    if (!modalAtivo) executar();
    else filaModal.push(executar);
  });
}
function abrirModal({ titulo, texto = '', html = '', ok = 'Confirmar', cancelar = 'Cancelar', perigo = false, soFechar = false }) {
  return new Promise(resolve => {
    const d = document.getElementById('modal');
    const origem = document.activeElement;
    d.innerHTML = `<h2 id="mTit">${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}${html}
      <div class="botoes-linha">
        ${soFechar ? '' : `<button class="btn sec" data-r="0">${esc(cancelar)}</button>`}
        <button class="btn ${perigo ? 'perigo-cheio' : ''}" data-r="1">${esc(soFechar ? 'Fechar' : ok)}</button>
      </div>`;
    let resposta = false;
    const fim = () => {
      d.removeEventListener('close', fim);
      confirmar.campos = {};
      d.querySelectorAll('input[id]').forEach(i => { confirmar.campos[i.id] = i.type === 'checkbox' ? i.checked : i.value; });
      d.innerHTML = '';
      if (renderPendente) setTimeout(() => renderRemoto(), 0);
      if (origem && origem.isConnected) origem.focus();
      resolve(resposta);
    };
    d.addEventListener('close', fim);
    d.onclick = e => {
      const b = e.target.closest('[data-r]');
      if (b) { resposta = b.dataset.r === '1' && !soFechar; d.close(); }
      else if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }
    };
    d.showModal();
    const campo = d.querySelector('input:not([type="checkbox"]):not([type="hidden"])');
    if (campo) campo.focus();
    else if (perigo && !soFechar) d.querySelector('[data-r="0"]').focus();
    else d.querySelector('[data-r="1"]').focus();
  });
}

/* ---------- Base de dados local (IndexedDB) ---------- */
const BD = {
  db: null,
  abrir() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('registo-altas-mi', 3);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('dias')) db.createObjectStore('dias', { keyPath: 'data' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'data' });
        if (!db.objectStoreNames.contains('pendentes')) db.createObjectStore('pendentes', { keyPath: 'chave' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  _tx(modo, fn, loja = 'dias') {
    return new Promise((res, rej) => {
      const tx = this.db.transaction(loja, modo);
      const st = tx.objectStore(loja);
      const out = fn(st);
      tx.oncomplete = () => res(out && out.result);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  },
  todos(loja = 'dias') { return this._tx('readonly', st => st.getAll(), loja); },
  gravar(rec, loja = 'dias') { return this._tx('readwrite', st => st.put(rec), loja); },
  apagar(data, loja = 'dias') { return this._tx('readwrite', st => st.delete(data), loja); },
  limpar(loja = 'dias') { return this._tx('readwrite', st => st.clear(), loja); },
};

/* Indicadores registados por enfermaria e por área.
 * Em cada registo diário: enf/ret/fda = valores por enfermaria; man/mret/mfda = totais manuais por área. */
const INDICADORES = [
  { k: 'alt', nome: 'Altas', curto: 'Altas', enf: 'enf', man: 'man' },
  { k: 'ret', nome: 'Altas retidas', curto: 'Retidas', enf: 'ret', man: 'mret' },
  { k: 'fda', nome: 'Fora de área', curto: 'Fora de área', enf: 'fda', man: 'mfda' },
];
const IND = Object.fromEntries(INDICADORES.map(i => [i.k, i]));
const PROPS_ENF = INDICADORES.map(i => i.enf);
const PROPS_AREA = INDICADORES.map(i => i.man);
const PROPS = [...PROPS_ENF, ...PROPS_AREA];           // propriedades numéricas
const PROPS_REC = [...PROPS, 'obs'];                    // todas as propriedades de um registo diário
const MAX_OBS = 200; // caracteres da observação de cada área; tem de coincidir com MAX_OBS em scripts/gerar-regras.mjs
const MAX_NOME = 60; // caracteres do nome de cada utilizador; tem de coincidir com MAX_NOME em scripts/gerar-regras.mjs
const TODOS_CAMPOS = [
  ...PROPS_ENF.flatMap(p => ORDEM_ENF.map(id => `${p}_${id}`)),
  ...PROPS_AREA.flatMap(p => AREAS.map(a => `${p}_${a.id}`)),
  ...AREAS.map(a => `obs_${a.id}`),
];

const dados = new Map(); // data ISO -> { data, enf, ret, fda, man, mret, mfda, obs, atualizado }
const pendentesLocais = new Map(); // "${data}|${campo}" -> { chave, data, c, v, ts, por }
const chavePendente = (data, c) => `${data}|${c}`;
function marcarPendente(data, c, v, ts, por) {
  const chave = chavePendente(data, c);
  const item = { chave, data, c, v, ts, por };
  pendentesLocais.set(chave, item);
  if (BD.db) BD.gravar(item, 'pendentes').catch(erroGravacao);
}
function limparPendentes(itens) {
  for (const it of itens) {
    const chave = chavePendente(it.data, it.c);
    const cur = pendentesLocais.get(chave);
    if (!cur || cur.ts !== it.ts) continue;
    pendentesLocais.delete(chave);
    if (BD.db) BD.apagar(chave, 'pendentes').catch(erroGravacao);
  }
}

function novoRec(data, base) {
  const r = { data };
  PROPS_REC.forEach(p => { r[p] = { ...(base?.[p] || {}) }; });
  if (base?.atualizado) r.atualizado = base.atualizado;
  return r;
}
// Registo sem qualquer valor (nem contagens nem observações): não é guardado.
function registoVazio(rec) {
  return !rec || PROPS_REC.every(p => !Object.keys(rec[p] || {}).length);
}
// Registo sem contagens (pode ter observações): conta como «sem registo» nos totais e no calendário.
function semContagens(rec) {
  return !rec || PROPS.every(p => !Object.keys(rec[p] || {}).length);
}
// Observação: uma linha de texto livre, sem caracteres de controlo, com o máximo de MAX_OBS caracteres.
function limparObs(t, aparar = true) {
  if (typeof t !== 'string') return null;
  let v = t.replace(/[\u0000-\u001f\u007f]+/g, ' ');
  if (aparar) v = v.trim();
  v = v.slice(0, MAX_OBS);
  return v.trim() ? v : null;
}
function obsArea(rec, area) { const v = rec?.obs?.[area.id]; return typeof v === 'string' && v.trim() ? v : null; }
function limparNome(t) {
  if (typeof t !== 'string') return null;
  const v = t.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NOME).trim();
  return v || null;
}

function editar(data, fn, silencioso = false) {
  const atual = dados.get(data);
  const rec = novoRec(data, atual);
  fn(rec);
  const mudados = TODOS_CAMPOS.filter(c => valorCampo(atual, c) !== valorCampo(rec, c));
  if (!mudados.length) return;
  const ts = relogio();
  rec.atualizado = new Date(ts).toISOString();
  const m = obterMeta(data);
  const por = Sync.ativo ? Sync.email : '';
  mudados.forEach(c => { m.ts[c] = ts; m.por[c] = por; });
  guardarMeta(data, m);
  gravarLocal(rec);
  mudados.forEach(c => {
    const v = valorCampo(rec, c);
    if (Sync.ativo) marcarPendente(data, c, v, ts, por);
    Sync.agendar(data, c, v, ts);
  });
  if (!silencioso) toast('Guardado');
}
function erroGravacao(e) { console.error(e); toast('Erro ao guardar os dados'); }

/* ---------- Cálculos (ind = 'alt' | 'ret' | 'fda') ---------- */
function somaArea(rec, area, ind = 'alt') {
  if (!rec) return null;
  const p = IND[ind].enf;
  let s = 0, n = 0;
  for (const [id] of area.enf) { const v = rec[p]?.[id]; if (ehInteiro(v)) { s += v; n++; } }
  return n ? s : null;
}
function manualArea(rec, area, ind = 'alt') { const v = rec?.[IND[ind].man]?.[area.id]; return ehInteiro(v) ? v : null; }
function totalArea(rec, area, ind = 'alt') { const m = manualArea(rec, area, ind); return m !== null ? m : somaArea(rec, area, ind); }
function divergeArea(rec, area, ind = 'alt') {
  const m = manualArea(rec, area, ind), s = somaArea(rec, area, ind);
  return m !== null && s !== null && m !== s;
}
function temManual(rec, area) { return INDICADORES.some(i => manualArea(rec, area, i.k) !== null); }
function totalServico(rec, areas = AREAS, ind = 'alt') {
  let s = 0, n = 0;
  for (const a of areas) { const t = totalArea(rec, a, ind); if (t !== null) { s += t; n++; } }
  return n ? s : null;
}
function valorEnf(rec, id, ind = 'alt') { const v = rec?.[IND[ind].enf]?.[id]; return ehInteiro(v) ? v : null; }
function enfRegistadas(rec) { return rec ? ORDEM_ENF.filter(id => ehInteiro(rec.enf?.[id])).length : 0; }
function enfComValor(rec, area, ind = 'alt') { return area.enf.filter(([id]) => valorEnf(rec, id, ind) !== null).length; }
// Origem do total de uma área, por indicador. Distingue a divergência verdadeira (soma completa
// diferente do total manual) da soma incompleta (faltam enfermarias, pelo que a diferença é esperada).
function origemArea(rec, area, ind = 'alt') {
  const n = enfComValor(rec, area, ind), N = area.enf.length;
  if (manualArea(rec, area, ind) !== null) {
    if (!divergeArea(rec, area, ind)) return 'total manual';
    return n === N ? 'total manual · diverge da soma' : `total manual · soma incompleta (${n}/${N})`;
  }
  if (n) return n === N ? 'soma das enfermarias' : `soma parcial (${n}/${N})`;
  return 'sem registo';
}
// Divergência verdadeira: total manual diferente da soma de TODAS as enfermarias da área.
function divergeReal(rec, area, ind = 'alt') { return divergeArea(rec, area, ind) && enfComValor(rec, area, ind) === area.enf.length; }

/* Completude do registo de um dia (indicador Altas): uma área está completa quando tem total manual
 * de altas ou todas as enfermarias obrigatórias com valor; o dia está completo quando as quatro áreas
 * o estão. As enfermarias de ENF_OPCIONAIS (UCIMI) contam para os totais, mas não para a completude. */
const ENF_OPCIONAIS = new Set(['UCIMI']);
function areaCompleta(rec, a) {
  return manualArea(rec, a) !== null || a.enf.every(([id]) => ENF_OPCIONAIS.has(id) || valorEnf(rec, id) !== null);
}
function estadoRegisto(rec) {
  if (semContagens(rec)) return { cls: 'vazio', completo: false, n: 0, txt: 'Sem registo' };
  const n = AREAS.filter(a => areaCompleta(rec, a)).length;
  return n === AREAS.length
    ? { cls: 'completo', completo: true, n, txt: 'Completo' }
    : { cls: 'parcial', completo: false, n, txt: `Incompleto (${n}/${AREAS.length} áreas)` };
}

/* ---------- Estado da interface ---------- */
let hoje = hojeIso(); // atualizado quando muda o dia (ver verificarMudancaDia)
const estado = {
  tab: 'registo',
  data: hoje,
  mesCal: { ano: deIso(hoje).getFullYear(), mes: deIso(hoje).getMonth() },
  calAberto: true,
  vistaTotais: 'dia',
  manualAberto: new Set(),
  areasAbertas: new Set(),
  exp: {
    de: `${hoje.slice(0, 8)}01`,
    ate: hoje,
    areas: new Set(AREAS.map(a => a.id)),
    enf: new Set(ORDEM_ENF),
    vazios: false,
    ind: new Set(['alt', 'ret', 'fda']),
    acao: 'descarregar',
    excluirIncompletos: false,
  },
  futuroOk: new Set(), // datas futuras em que o utilizador confirmou querer registar
};

function irPara(data) {
  descarregarObsPendentes();
  estado.data = data;
  const d = deIso(data);
  estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
  estado.manualAberto.clear();
  render();
  garantirMes(estado.mesCal);
}
// Abre o dia indicado numa notificação (toque na notificação do sistema).
function abrirDiaNotificado(dia) {
  if (document.getElementById('modal').open) return;
  if (document.activeElement && document.activeElement.matches('input')) document.activeElement.blur();
  estado.tab = 'registo';
  irPara(dia);
}
// Com o registo partilhado, os meses fora da janela de escuta contínua são obtidos a pedido.
function garantirMes({ ano, mes }) {
  const de = `${ano}-${pad(mes + 1)}-01`, ate = `${ano}-${pad(mes + 1)}-${pad(ultimoDiaMes(ano, mes))}`;
  Sync.garantirPeriodo(de, ate).then(mudou => { if (mudou) renderRemoto(); });
}
function garantirSemana(data) {
  const de = inicioSemana(data);
  Sync.garantirPeriodo(de, somaDias(de, 6)).then(mudou => { if (mudou) renderRemoto(); });
}
// Mudança de dia com a aplicação aberta (p. ex. turno da noite): atualiza «hoje» e avisa.
function verificarMudancaDia() {
  const h = hojeIso();
  if (h === hoje) return;
  const antigo = hoje;
  hoje = h;
  if (estado.exp.ate === antigo) estado.exp.ate = h;
  if (estado.data === antigo) toast(`Mudou o dia: hoje é ${fmtLonga(h)}. Está ainda a ver ${fmtCurta(antigo)}; toque em «Hoje» para mudar.`, 7000);
  renderRemoto();
}
setInterval(verificarMudancaDia, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verificarMudancaDia(); });

// Registo em data futura: pede confirmação uma vez por data.
async function podeEditar() {
  if (estado.data <= hoje || estado.futuroOk.has(estado.data)) return true;
  const ok = await confirmar({ titulo: 'Data futura', texto: `${fmtLonga(estado.data)} é uma data futura. Pretende mesmo registar valores neste dia?`, ok: 'Registar' });
  if (ok) estado.futuroOk.add(estado.data);
  return ok;
}

/* ---------- Componentes ---------- */
const SVG = {
  esq: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  dir: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>',
};

function blocoData() {
  const rel = rotuloRelativo(estado.data);
  return `<section class="cartao caixa-data">
    <div class="data-nav">
      <button class="icone" data-acao="dia-ant" aria-label="Dia anterior">${SVG.esq}</button>
      <div class="data-txt"><div class="data-longa">${fmtLonga(estado.data)}</div><div class="data-sub">${rel}</div></div>
      <button class="icone" data-acao="dia-seg" aria-label="Dia seguinte">${SVG.dir}</button>
    </div>
    <form class="data-manual" data-form="data-manual" autocomplete="off">
      <input id="dataTexto" inputmode="numeric" placeholder="dd/mm/aaaa" value="${fmtCurta(estado.data)}" aria-label="Introduzir data (dd/mm/aaaa)">
      <button class="btn pequeno" type="submit">Ir</button>
      <button class="btn sec pequeno" type="button" data-acao="hoje">Hoje</button>
      <button class="icone" type="button" data-acao="toggle-cal" aria-label="${estado.calAberto ? 'Ocultar' : 'Mostrar'} calendário" aria-pressed="${estado.calAberto}">${SVG.cal}</button>
    </form>
  </section>`;
}

// Linha «x/x» (altas retidas/fora de área) do quadrado do calendário (altas retidas e fora de área do Serviço);
// vazia quando nenhum dos dois indicadores está preenchido nesse dia.
function textoArFa(rec) {
  const ar = totalServico(rec, AREAS, 'ret'), fa = totalServico(rec, AREAS, 'fda');
  return ar === null && fa === null ? '' : `${fmtNum(ar)}/${fmtNum(fa)}`;
}
function ariaArFa(rec) {
  return `altas retidas: ${fmtNum(totalServico(rec, AREAS, 'ret'))}, fora de área: ${fmtNum(totalServico(rec, AREAS, 'fda'))}`;
}

/* Barra de data compacta (uma linha, setas laterais): aparece fixa sob o cabeçalho quando a caixa
 * da data sai do ecrã ao fazer scroll no Registo. */
const maiusc = t => t.charAt(0).toUpperCase() + t.slice(1);
function blocoDataFixa() {
  const rel = rotuloRelativo(estado.data);
  return `<div class="data-fixa" id="dataFixa" aria-hidden="true" inert>
    <button class="icone" data-acao="dia-ant" aria-label="Dia anterior">${SVG.esq}</button>
    <div class="df-txt"><span class="df-longa">${maiusc(fmtLonga(estado.data))}</span><span class="df-curta">${maiusc(diaAbrev(estado.data))} ${fmtCurta(estado.data)}</span>${rel ? `<span class="df-rel"> · ${rel}</span>` : ''}</div>
    <button class="icone" data-acao="dia-seg" aria-label="Dia seguinte">${SVG.dir}</button>
  </div>`;
}
function atualizarDataFixa() {
  const barra = document.getElementById('dataFixa');
  if (!barra) return;
  const caixa = app.querySelector('.cartao.caixa-data');
  const topoEl = document.querySelector('.topo');
  const topo = topoEl ? topoEl.getBoundingClientRect().bottom : 64;
  document.documentElement.style.setProperty('--topo-fim', `${Math.max(0, Math.round(topo))}px`);
  const mostrar = !!caixa && caixa.getBoundingClientRect().bottom <= topo;
  if (mostrar === barra.classList.contains('visivel')) return;
  barra.classList.toggle('visivel', mostrar);
  barra.toggleAttribute('inert', !mostrar);
  barra.setAttribute('aria-hidden', String(!mostrar));
}
let dataFixaPedida = false;
const pedirDataFixa = () => { if (dataFixaPedida) return; dataFixaPedida = true; requestAnimationFrame(() => { dataFixaPedida = false; atualizarDataFixa(); }); };
window.addEventListener('scroll', pedirDataFixa, { passive: true });
window.addEventListener('resize', pedirDataFixa);

function blocoCalendario() {
  if (!estado.calAberto) return '';
  const { ano, mes } = estado.mesCal;
  const offset = (new Date(ano, mes, 1).getDay() + 6) % 7;
  const n = ultimoDiaMes(ano, mes);
  let totalMes = 0, diasReg = 0, diasInc = 0;
  let cel = INICIAIS.map(l => `<div class="cal-sem" aria-hidden="true">${l}</div>`).join('');
  for (let i = 0; i < offset; i++) cel += '<div></div>';
  for (let d = 1; d <= n; d++) {
    const s = `${ano}-${pad(mes + 1)}-${pad(d)}`;
    const rec = dados.get(s);
    const t = totalServico(rec);
    const er = estadoRegisto(rec);
    if (er.cls !== 'vazio') diasReg++;
    if (er.cls === 'parcial') diasInc++;
    if (t !== null) totalMes += t;
    const dow = deIso(s).getDay();
    const cls = ['cal-dia', er.cls !== 'vazio' ? 'com' : '', er.cls === 'parcial' ? 'parcial' : '', s === estado.data ? 'sel' : '', s === hoje ? 'hoje' : '', (dow === 0 || dow === 6) ? 'fds' : ''].join(' ');
    const arfa = textoArFa(rec);
    cel += `<button class="${cls}" data-dia="${s}" ${s === estado.data ? 'aria-current="date"' : ''} aria-label="${fmtLonga(s)}${t !== null ? `, ${pl(t, 'alta', 'altas')}` : ''}${arfa ? `, ${ariaArFa(rec)}` : ''}${er.cls === 'parcial' ? ', registo incompleto' : ''}"><span>${d}</span><small>${t !== null ? t : ''}</small><em class="cal-arfa">${arfa}</em></button>`;
  }
  return `<section class="cartao">
    <div class="cal-cab">
      <button class="icone" data-acao="mes-ant" aria-label="Mês anterior">${SVG.esq}</button>
      <h2>${nomeMes(ano, mes)}<small data-cal-sub>${pl(diasReg, 'dia de registo', 'dias de registo')}${diasInc ? ` (${diasInc} ${diasInc === 1 ? 'incompleto' : 'incompletos'})` : ''} · ${pl(totalMes, 'alta', 'altas')}</small></h2>
      <button class="icone" data-acao="mes-seg" aria-label="Mês seguinte">${SVG.dir}</button>
    </div>
    <div class="cal-grelha">${cel}</div>
    <div class="cal-legenda"><span><i style="background:var(--realce)"></i>registo completo</span><span><i class="leg-parcial"></i>registo incompleto</span><span><i style="box-shadow:inset 0 0 0 2px var(--primaria-2)"></i>hoje</span><span>em cada dia: total de altas e, por baixo, altas retidas/fora de área</span></div>
  </section>`;
}

function stepper(campo, valor, rotulo) {
  return `<div class="stepper">
    <button type="button" data-passo="-1" data-campo="${campo}" aria-label="Diminuir ${esc(rotulo)}">−</button>
    <input type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="${campo}" value="${valor ?? ''}" placeholder="—" aria-label="${esc(rotulo)}">
    <button type="button" data-passo="1" data-campo="${campo}" aria-label="Aumentar ${esc(rotulo)}">+</button>
  </div>`;
}
function campoSimples(campo, valor, rotulo) {
  return `<input class="num" type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="${campo}" value="${valor ?? ''}" placeholder="—" aria-label="${esc(rotulo)}">`;
}
const SVG_CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

function cartaoArea(a, rec) {
  const aberto = temManual(rec, a) || estado.manualAberto.has(a.id);
  const desenrolada = estado.areasAbertas.has(a.id);
  const linha = (rot, pEnf, pRet, pFda, id, rotAria) => `<div class="linha3">
      <span class="rot">${rot}</span>
      ${stepper(`${pEnf}:${id}`, rec?.[pEnf]?.[id], `Altas, ${rotAria}`)}
      ${campoSimples(`${pRet}:${id}`, rec?.[pRet]?.[id], `Altas retidas, ${rotAria}`)}
      ${campoSimples(`${pFda}:${id}`, rec?.[pFda]?.[id], `Fora de área, ${rotAria}`)}
    </div>`;
  return `<section class="cartao area ${desenrolada ? 'aberta' : ''}" style="--cor:${a.cor};--cor-txt:${corTextoArea(a.id)}">
    <header class="area-cab" data-desenrolar="${a.id}">
      <h2 class="area-h"><button type="button" class="area-botao" aria-expanded="${desenrolada}" aria-controls="corpo-${a.id}"><span class="area-nome">${a.nome}</span><span class="area-sub">${a.enf.map(e => e[1]).join(' · ')}</span></button></h2>
      <div class="area-total"><span class="n" data-total-area="${a.id}">—</span><span class="origem" data-origem-area="${a.id}"></span></div>
      <span class="chev">${SVG_CHEV}</span>
    </header>
    <div class="area-mini">
      <span>Retidas <b data-tot-ret="${a.id}">—</b></span><span>Fora de área <b data-tot-fda="${a.id}">—</b></span>
      <span class="aviso-mini" data-aviso-mini="${a.id}" hidden>⚠ divergência</span>
      <span class="obs-mini" data-obs-mini="${a.id}" ${obsArea(rec, a) ? '' : 'hidden'} title="Tem observação">Obs.</span>
    </div>
    <div class="area-corpo" id="corpo-${a.id}" ${desenrolada ? '' : 'hidden'}>
      <div class="aviso" data-aviso-area="${a.id}" hidden></div>
      <div class="linha3 cab3"><span></span><span>Altas</span><span>Retidas</span><span>Fora de área</span></div>
      ${a.enf.map(([id, nome]) => linha(nome, 'enf', 'ret', 'fda', id, nome)).join('')}
      <div class="manual">
        <label class="interruptor"><input type="checkbox" data-manual-toggle="${a.id}" ${aberto ? 'checked' : ''}><span class="pista"></span><span>Introduzir os totais da área manualmente</span></label>
        <div data-manual-linha="${a.id}" ${aberto ? '' : 'hidden'}>${linha(`Total ${a.id}`, 'man', 'mret', 'mfda', a.id, `total manual da ${a.nome}`)}</div>
      </div>
      <label class="obs-linha"><span>Obs.</span><input type="text" data-campo="obs:${a.id}" maxlength="${MAX_OBS}" value="${esc(obsArea(rec, a) ?? '')}" placeholder="Observações da área (opcional)" autocomplete="off" enterkeyhint="next" aria-label="Observações, ${a.nome}"></label>
    </div>
  </section>`;
}

/* ---------- Vista: Registo ---------- */
function vistaRegisto() {
  const rec = dados.get(estado.data);
  return `${blocoDataFixa()}${blocoData()}${blocoCalendario()}
    <section class="cartao resumo-dia">
      <div><div class="rot">Altas do Serviço neste dia</div><div class="sub3" id="resumoInd"></div><div class="sub" id="resumoSub"></div></div>
      <div class="n" id="resumoTotal">—</div>
    </section>
    ${AREAS.map(a => cartaoArea(a, rec)).join('')}
    <div class="acoes-dia">
      <button class="btn sec" data-acao="desenrolar-todas">${estado.areasAbertas.size === AREAS.length ? 'Recolher todas as áreas' : 'Expandir todas as áreas'}</button>
      <button class="btn sec" data-acao="sem-altas">Dia sem altas (todos os indicadores a 0)</button>
      ${Sync.ativo ? '<button class="btn sec" data-acao="historico-dia">Histórico de alterações do dia</button>' : ''}
      <button class="btn perigo" data-acao="limpar-dia">Apagar registo do dia</button>
    </div>
    <p class="info" style="text-align:center">Os valores são guardados automaticamente. Um campo vazio («—») significa «não registado»; para indicar zero, introduza 0. Toque ou clique no título de uma área para mostrar ou ocultar as enfermarias.</p>`;
}

function atualizarResumo() {
  if (estado.tab !== 'registo') return;
  const rec = dados.get(estado.data);
  const q = sel => document.querySelector(sel);
  for (const a of AREAS) {
    const elN = q(`[data-total-area="${a.id}"]`);
    if (!elN) continue;
    elN.textContent = fmtNum(totalArea(rec, a));
    q(`[data-origem-area="${a.id}"]`).textContent = origemArea(rec, a);
    q(`[data-tot-ret="${a.id}"]`).textContent = fmtNum(totalArea(rec, a, 'ret'));
    q(`[data-tot-fda="${a.id}"]`).textContent = fmtNum(totalArea(rec, a, 'fda'));
    const div = INDICADORES.filter(i => divergeArea(rec, a, i.k));
    const elA = q(`[data-aviso-area="${a.id}"]`);
    elA.hidden = !div.length;
    elA.textContent = div.map(i => divergeReal(rec, a, i.k)
      ? `⚠ ${i.nome}: o total manual (${manualArea(rec, a, i.k)}) difere da soma das enfermarias (${somaArea(rec, a, i.k)}).`
      : `${i.nome}: total manual ${manualArea(rec, a, i.k)}; a soma das enfermarias está incompleta (${enfComValor(rec, a, i.k)}/${a.enf.length}).`).join(' ') + (div.length ? ' Prevalece o total manual.' : '');
    elA.classList.toggle('suave', !div.some(i => divergeReal(rec, a, i.k)));
    q(`[data-aviso-mini="${a.id}"]`).hidden = !INDICADORES.some(i => divergeReal(rec, a, i.k));
    q(`[data-obs-mini="${a.id}"]`).hidden = !obsArea(rec, a);
  }
  const ts = totalServico(rec);
  q('#resumoTotal').textContent = fmtNum(ts);
  q('#resumoInd').textContent = rec ? `Retidas: ${fmtNum(totalServico(rec, AREAS, 'ret'))} · Fora de área: ${fmtNum(totalServico(rec, AREAS, 'fda'))}` : '';
  const er = estadoRegisto(rec);
  const temObs = AREAS.some(a => obsArea(rec, a));
  q('#resumoSub').textContent = er.cls === 'vazio'
    ? (temObs ? 'Ainda sem registo (apenas observações)' : 'Ainda sem registo')
    : `${er.completo ? 'Registo completo' : `Registo incompleto: ${er.n} de ${AREAS.length} áreas completas`} · ${enfRegistadas(rec)} de ${ORDEM_ENF.length} enfermarias`;
  const cel = q(`.cal-dia[data-dia="${estado.data}"]`);
  if (cel) {
    const arfa = textoArFa(rec);
    cel.classList.toggle('com', er.cls !== 'vazio');
    cel.classList.toggle('parcial', er.cls === 'parcial');
    cel.querySelector('small').textContent = ts !== null ? ts : '';
    const elArFa = cel.querySelector('.cal-arfa');
    if (elArFa) elArFa.textContent = arfa;
    cel.setAttribute('aria-label', `${fmtLonga(estado.data)}${ts !== null ? `, ${pl(ts, 'alta', 'altas')}` : ''}${arfa ? `, ${ariaArFa(rec)}` : ''}${er.cls === 'parcial' ? ', registo incompleto' : ''}`);
  }
  const calSub = q('[data-cal-sub]');
  if (calSub) {
    const { ano, mes } = estado.mesCal;
    const nDiasMes = ultimoDiaMes(ano, mes);
    let totalMes = 0, diasReg = 0, diasInc = 0;
    for (let d = 1; d <= nDiasMes; d++) {
      const rDia = dados.get(`${ano}-${pad(mes + 1)}-${pad(d)}`);
      const eDia = estadoRegisto(rDia);
      if (eDia.cls !== 'vazio') diasReg++;
      if (eDia.cls === 'parcial') diasInc++;
      const tDia = totalServico(rDia);
      if (tDia !== null) totalMes += tDia;
    }
    calSub.textContent = `${pl(diasReg, 'dia de registo', 'dias de registo')}${diasInc ? ` (${diasInc} ${diasInc === 1 ? 'incompleto' : 'incompletos'})` : ''} · ${pl(totalMes, 'alta', 'altas')}`;
  }
}

/* Buffer local de observações para evitar gravar frases a meio no histórico/Firestore. */
const obsPendentes = new Map(); // areaId -> { data, timer, texto, original }
const ATRASO_OBS = 2500;
function agendarObs(areaId, texto) {
  const data = estado.data;
  const anterior = obsPendentes.get(areaId);
  if (anterior && anterior.data !== data) descarregarObs(areaId);
  const atual = obsPendentes.get(areaId);
  const original = atual ? atual.original : valorCampo(dados.get(data), `obs_${areaId}`);
  const v = limparObs(texto, false);
  const base = novoRec(data, dados.get(data));
  if (v === null) delete base.obs[areaId]; else base.obs[areaId] = v;
  if (registoVazio(base)) dados.delete(data); else dados.set(data, base);
  atualizarResumo();
  if (atual) clearTimeout(atual.timer);
  const timer = setTimeout(() => descarregarObs(areaId), ATRASO_OBS);
  obsPendentes.set(areaId, { data, timer, texto, original });
}
function descarregarObs(areaId) {
  const p = obsPendentes.get(areaId);
  if (!p) return false;
  clearTimeout(p.timer);
  obsPendentes.delete(areaId);
  const v = limparObs(p.texto, true);
  const mudou = v !== p.original;
  const inp = estado.tab === 'registo' && estado.data === p.data ? document.querySelector(`input[data-campo="obs:${areaId}"]`) : null;
  if (mudou) editarObsFinal(p.data, areaId, v);
  if (inp && document.activeElement !== inp) inp.value = valorCampo(dados.get(p.data), `obs_${areaId}`) ?? '';
  atualizarResumo();
  return mudou;
}
function descarregarObsPendentes() {
  for (const id of [...obsPendentes.keys()]) descarregarObs(id);
}
function editarObsFinal(data, areaId, v) {
  const c = `obs_${areaId}`;
  const m = obterMeta(data);
  const atual = dados.get(data);
  const rec = novoRec(data, atual);
  if (v === null) delete rec.obs[areaId]; else rec.obs[areaId] = v;
  const ts = relogio();
  rec.atualizado = new Date(ts).toISOString();
  const por = Sync.ativo ? Sync.email : '';
  m.ts[c] = ts; m.por[c] = por;
  guardarMeta(data, m);
  gravarLocal(rec);
  if (Sync.ativo) marcarPendente(data, c, v, ts, por);
  Sync.agendar(data, c, v, ts);
}

function definirCampo(campo, texto) {
  const [tipo, id] = campo.split(':');
  if (tipo === 'obs') {
    if (!AREA_POR_ID[id]) return;
    agendarObs(id, texto);
    return;
  }
  if (!PROPS.includes(tipo)) return;
  let v = texto === '' || texto === null ? null : parseInt(texto, 10);
  if (v !== null && (isNaN(v) || v < 0)) v = v < 0 ? 0 : null;
  if (v !== null && v > 999) v = 999;
  editar(estado.data, rec => {
    if (v === null) delete rec[tipo][id]; else rec[tipo][id] = v;
  });
  atualizarResumo();
}

/* ---------- Vista: Totais ---------- */
// Grelha: nome · barra (altas) · altas · retidas · fora de área
function grelhaInd(itens, max) {
  return `<div class="grelha-ind">
    <div class="gi-cab"><span></span><span></span><span>Altas</span><span>Retidas</span><span>Fora de área</span></div>
    ${itens.map(it => `<div class="gi-linha" style="--cor:${it.cor}">
      <span class="gi-nome">${it.ponto ? '<i class="ponto"></i>' : ''}${esc(it.nome)}</span>
      <div class="barra"><i style="width:${it.alt && max ? Math.max(3, Math.round(it.alt / max * 100)) : 0}%"></i></div>
      <b>${fmtNum(it.alt)}</b><span>${fmtNum(it.ret)}</span><span>${fmtNum(it.fda)}</span></div>`).join('')}
  </div>`;
}
const itemEnf = (rec, id, ponto = false) => ({ nome: ENF[id].nome, cor: ENF[id].area.cor, ponto, alt: valorEnf(rec, id), ret: valorEnf(rec, id, 'ret'), fda: valorEnf(rec, id, 'fda') });

function vistaTotaisDia() {
  const rec = dados.get(estado.data);
  if (semContagens(rec) && !AREAS.some(a => obsArea(rec, a))) {
    return `<section class="cartao vazio"><div class="grande">📋</div><p>Não existe registo para ${fmtLonga(estado.data)}.</p>
      <button class="btn" data-tab="registo">Registar este dia</button></section>`;
  }
  const ts = totalServico(rec);
  const heroi = `<section class="cartao heroi">
    <div class="rot">Total de altas do Serviço</div>
    <div class="n">${fmtNum(ts)}</div>
    <div class="ind-heroi"><span>Altas retidas <b>${fmtNum(totalServico(rec, AREAS, 'ret'))}</b></span><span>Fora de área <b>${fmtNum(totalServico(rec, AREAS, 'fda'))}</b></span></div>
    <div class="sub">${estadoRegisto(rec).txt} · ${enfRegistadas(rec)} de ${ORDEM_ENF.length} enfermarias registadas</div>
    <div class="chips-areas">${AREAS.map(a => `<span>${a.nome}: ${fmtNum(totalArea(rec, a))}</span>`).join('')}</div>
  </section>`;
  const maxEnf = Math.max(1, ...ORDEM_ENF.map(id => valorEnf(rec, id) ?? 0));
  const areas = AREAS.map(a => {
    const div = INDICADORES.filter(i => divergeArea(rec, a, i.k));
    const real = div.some(i => divergeReal(rec, a, i.k));
    const nota = div.length ? `<p class="info">${div.map(i => `${i.nome}: ${origemArea(rec, a, i.k)}; soma das enfermarias ${somaArea(rec, a, i.k)}, total manual ${manualArea(rec, a, i.k)}`).join(' · ')}</p>` : '';
    return `<section class="cartao area-tot" style="--cor:${a.cor};--cor-txt:${corTextoArea(a.id)}">
      <div class="area-tot-cab"><h3>${a.nome}</h3><span class="n">${fmtNum(totalArea(rec, a))}</span></div>
      <span class="selo ${real ? 'aviso-selo' : ''}">${origemArea(rec, a)}</span>
      <div class="area-mini" style="margin-bottom:4px"><span>Retidas <b>${fmtNum(totalArea(rec, a, 'ret'))}</b></span><span>Fora de área <b>${fmtNum(totalArea(rec, a, 'fda'))}</b></span></div>
      ${grelhaInd(a.enf.map(([id]) => itemEnf(rec, id)), maxEnf)}${nota}
      ${obsArea(rec, a) ? `<p class="obs-tot"><b>Obs.:</b> ${esc(obsArea(rec, a))}</p>` : ''}
    </section>`;
  }).join('');
  const porEnf = ORDEM_ENF.map(id => itemEnf(rec, id, true)).sort((x, y) => (y.alt ?? -1) - (x.alt ?? -1));
  return `${heroi}
    <h2 class="tit-seccao">Por área, com discriminação por enfermaria</h2>
    <div class="grelha-areas">${areas}</div>
    <h2 class="tit-seccao">Por enfermaria</h2>
    <section class="cartao">${grelhaInd(porEnf, maxEnf)}</section>`;
}

// Totais de um período (semana ISO ou mês civil): dias = datas ISO do período, por ordem.
function vistaTotaisPeriodo(dias, cabecalho, txt) {
  const linhas = [];
  // Somas e número de dias com valor, por coluna (médias = soma ÷ dias com valor nessa coluna).
  const acc = () => ({ s: 0, n: 0 });
  const junta = (o, v) => { if (v !== null) { o.s += v; o.n++; } };
  const somaA = Object.fromEntries(INDICADORES.map(i => [i.k, Object.fromEntries(AREAS.map(a => [a.id, acc()]))]));
  const somaE = Object.fromEntries(INDICADORES.map(i => [i.k, Object.fromEntries(ORDEM_ENF.map(id => [id, acc()]))]));
  const somaT = Object.fromEntries(INDICADORES.map(i => [i.k, acc()]));
  let nDias = 0, nInc = 0;
  let nObs = 0;
  for (const s of dias) {
    const rec = dados.get(s);
    const obsDia = AREAS.filter(a => obsArea(rec, a));
    nObs += obsDia.length;
    const er = estadoRegisto(rec);
    if (er.cls === 'vazio') continue;
    nDias++;
    if (!er.completo) nInc++;
    const t = {};
    INDICADORES.forEach(i => {
      t[i.k] = totalServico(rec, AREAS, i.k); junta(somaT[i.k], t[i.k]);
      AREAS.forEach(a => junta(somaA[i.k][a.id], totalArea(rec, a, i.k)));
      ORDEM_ENF.forEach(id => junta(somaE[i.k][id], valorEnf(rec, id, i.k)));
    });
    linhas.push(`<tr data-dia="${s}" tabindex="0" role="button"><td>${txt.rotDia(s)} <small style="color:var(--suave)">${diaAbrev(s)}</small>${obsDia.length ? ` <span class="marca-obs" title="Com observações" aria-label="Com observações">✎</span>` : ''}${er.completo ? '' : ` <span class="marca-inc" title="${er.txt}" aria-label="${er.txt}">◐</span>`}</td>${AREAS.map(a => `<td class="${manualArea(rec, a) !== null ? 'man' : ''}">${fmtNum(totalArea(rec, a))}</td>`).join('')}<td class="tot">${fmtNum(t.alt)}</td><td class="sep">${fmtNum(t.ret)}</td><td>${fmtNum(t.fda)}</td></tr>`);
  }
  const cab = cabecalho(`${pl(nDias, 'dia de registo', 'dias de registo')}${nInc ? ` (${nInc} ${nInc === 1 ? 'incompleto' : 'incompletos'})` : ''}`);
  // Observações do período (por dia e por área)
  const obs = dias.flatMap(s => AREAS.filter(a => obsArea(dados.get(s), a)).map(a => `<li data-dia="${s}" tabindex="0" role="button"><span class="obs-quando">${fmtCurta(s)}</span> <b class="obs-area" style="--cor-txt:${corTextoArea(a.id)}">${a.nome}</b> · ${esc(obsArea(dados.get(s), a))}</li>`));
  const blocoObs = obs.length ? `<h2 class="tit-seccao">Observações ${txt.doPeriodo}</h2><section class="cartao"><ul class="lista-obs">${obs.join('')}</ul></section>` : '';
  if (!nDias) return `${cab}<section class="cartao vazio"><div class="grande">🗓️</div><p>Sem registos ${txt.nestePeriodo}.</p></section>${blocoObs}`;
  const media = o => o.n ? fmtMedia(o.s / o.n) : '—';
  const maxE = Math.max(1, ...Object.values(somaE.alt).map(o => o.s));
  const maxA = Math.max(1, ...Object.values(somaA.alt).map(o => o.s));
  return `${cab}
    <section class="cartao heroi"><div class="rot">Total de altas do Serviço ${txt.noPeriodo}</div><div class="n">${somaT.alt.s}</div>
      <div class="ind-heroi"><span>Altas retidas <b>${somaT.ret.s}</b></span><span>Fora de área <b>${somaT.fda.s}</b></span></div>
      <div class="sub">média de ${media(somaT.alt)} altas por dia com registo</div>
      <div class="chips-areas">${AREAS.map(a => `<span>${a.nome}: ${somaA.alt[a.id].s}</span>`).join('')}</div></section>
    <h2 class="tit-seccao">Totais diários</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab">
      <thead><tr><th scope="col">Dia</th>${AREAS.map(a => `<th scope="col" title="${a.nome}">${a.id}</th>`).join('')}<th scope="col">Altas</th><th scope="col" class="sep">Retidas</th><th scope="col">Fora de área</th></tr></thead>
      <tbody>${linhas.join('')}</tbody>
      <tfoot><tr><td>Total</td>${AREAS.map(a => `<td>${somaA.alt[a.id].s}</td>`).join('')}<td>${somaT.alt.s}</td><td class="sep">${somaT.ret.s}</td><td>${somaT.fda.s}</td></tr>
      <tr><td>Média/dia</td>${AREAS.map(a => `<td>${media(somaA.alt[a.id])}</td>`).join('')}<td>${media(somaT.alt)}</td><td class="sep">${media(somaT.ret)}</td><td>${media(somaT.fda)}</td></tr></tfoot>
    </table></div><p class="info">Colunas A a D: altas por área; * total da área introduzido manualmente; ◐ registo incompleto (nem todas as áreas têm total completo). Média/dia: soma da coluna ÷ número de dias com valor nessa coluna. ${nObs ? ' ✎ dia com observações.' : ''} Toque ou clique num dia para o abrir.</p></section>
    <h2 class="tit-seccao">Por área ${txt.noPeriodo}</h2>
    <section class="cartao">${grelhaInd(AREAS.map(a => ({ nome: a.nome, cor: a.cor, ponto: true, alt: somaA.alt[a.id].s, ret: somaA.ret[a.id].s, fda: somaA.fda[a.id].s })), maxA)}
      <p class="info">Soma dos totais diários de cada área (incluindo totais introduzidos manualmente).</p></section>
    <h2 class="tit-seccao">Por enfermaria ${txt.noPeriodo}</h2>
    <section class="cartao">${grelhaInd(ORDEM_ENF.map(id => ({ nome: ENF[id].nome, cor: ENF[id].area.cor, ponto: true, alt: somaE.alt[id].s, ret: somaE.ret[id].s, fda: somaE.fda[id].s })), maxE)}
      <p class="info">Soma dos valores registados por enfermaria (não inclui totais de área introduzidos apenas manualmente).</p></section>${blocoObs}`;
}

function vistaTotaisMes() {
  const { ano, mes } = estado.mesCal;
  const dias = Array.from({ length: ultimoDiaMes(ano, mes) }, (_, i) => `${ano}-${pad(mes + 1)}-${pad(i + 1)}`);
  return vistaTotaisPeriodo(dias, sub => `<div class="cal-cab cartao" style="margin-bottom:12px">
      <button class="icone" data-acao="mes-ant" aria-label="Mês anterior">${SVG.esq}</button>
      <h2>${nomeMes(ano, mes)}<small>${sub}</small></h2>
      <button class="icone" data-acao="mes-seg" aria-label="Mês seguinte">${SVG.dir}</button></div>`,
  { rotDia: s => s.slice(8), noPeriodo: 'no mês', nestePeriodo: 'neste mês', doPeriodo: 'do mês' });
}

function vistaTotaisSemana() {
  const sem = rotuloSemana(estado.data);
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(sem.de, i));
  return vistaTotaisPeriodo(dias, sub => `<div class="cal-cab cartao" style="margin-bottom:12px">
      <button class="icone" data-acao="sem-ant" aria-label="Semana anterior">${SVG.esq}</button>
      <h2>${sem.titulo}<small>${sem.intervalo} · ${sub}</small></h2>
      <button class="icone" data-acao="sem-seg" aria-label="Semana seguinte">${SVG.dir}</button></div>`,
  { rotDia: s => `${s.slice(8)}/${s.slice(5, 7)}`, noPeriodo: 'na semana', nestePeriodo: 'nesta semana', doPeriodo: 'da semana' });
}

function vistaTotais() {
  const seg = `<div class="segmentado" role="group" aria-label="Período dos totais">
    <button data-seg="dia" class="${estado.vistaTotais === 'dia' ? 'ativo' : ''}">Dia</button>
    <button data-seg="semana" class="${estado.vistaTotais === 'semana' ? 'ativo' : ''}">Semana</button>
    <button data-seg="mes" class="${estado.vistaTotais === 'mes' ? 'ativo' : ''}">Mês</button></div>`;
  if (estado.vistaTotais === 'mes') return seg + vistaTotaisMes();
  if (estado.vistaTotais === 'semana') return seg + vistaTotaisSemana();
  return seg + blocoData() + blocoCalendario() + vistaTotaisDia();
}

/* ---------- Vista: Exportar ---------- */
const podePartilhar = (() => {
  try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] })); }
  catch { return false; }
})();

function atalhosPeriodo() {
  const h = deIso(hoje);
  const y = h.getFullYear(), m = h.getMonth();
  const pm = new Date(y, m - 1, 1);
  const seg = inicioSemana(hoje);
  return [
    ['Hoje', hoje, hoje],
    ['Ontem', somaDias(hoje, -1), somaDias(hoje, -1)],
    ['Esta semana', seg, hoje],
    ['Semana anterior', somaDias(seg, -7), somaDias(seg, -1)],
    ['Este mês', `${y}-${pad(m + 1)}-01`, hoje],
    ['Mês anterior', iso(pm), iso(new Date(y, m, 0))],
    ['Últimos 30 dias', somaDias(hoje, -29), hoje],
    ['Este ano', `${y}-01-01`, hoje],
    ['Ano anterior', `${y - 1}-01-01`, `${y - 1}-12-31`],
  ];
}

function vistaExportar() {
  const f = estado.exp;
  const at = atalhosPeriodo();
  const areasSel = AREAS.filter(a => f.areas.has(a.id));
  if (Sync.ativo && f.de <= f.ate && periodoValido(f) && f.de < Sync.corte) {
    Sync.garantirPeriodo(f.de, f.ate).then(mudou => { if (mudou && estado.tab === 'exportar') renderRemoto(); });
  }
  const tabs = construirTabelas(f);
  const tab = tabs[0] || construirTabela(f, 'alt');
  const resumoInds = tabs.length
    ? tabs.map(t => `${t.nomeInd}: ${t.somas[t.somas.length - 1] ?? 0}`).join(' · ')
    : 'nenhum indicador selecionado';
  return `<section class="cartao">
      <h2 class="tit">Período</h2>
      <div class="grelha2">
        <label class="campo">De<input type="date" data-exp="de" value="${f.de}"></label>
        <label class="campo">Até<input type="date" data-exp="ate" value="${f.ate}"></label>
      </div>
      <div class="chips">${at.map(([r, de, ate], i) => `<button class="chip ${f.de === de && f.ate === ate ? 'ativo' : ''}" data-atalho="${i}">${r}</button>`).join('')}</div>
    </section>
    <section class="cartao">
      <h2 class="tit">Indicadores</h2>
      <div class="chips">${INDICADORES.map(i => `<button class="chip ${f.ind.has(i.k) ? 'ativo' : ''}" data-toggle-ind="${i.k}">${i.nome}</button>`).join('')}</div>
      <p class="info">No CSV, os indicadores surgem em colunas lado a lado; no XLSX, em folhas separadas; no PDF, em secções separadas.</p>
    </section>
    <section class="cartao">
      <h2 class="tit">Áreas <span><button class="link" data-acao="areas-todas">Todas</button></span></h2>
      <div class="chips">${AREAS.map(a => `<button class="chip ${f.areas.has(a.id) ? 'ativo' : ''}" style="--cor:${a.cor}" data-toggle-area="${a.id}">${a.nome}</button>`).join('')}</div>
    </section>
    <section class="cartao">
      <h2 class="tit">Enfermarias <span><button class="link" data-acao="enf-todas">Todas</button><button class="link" data-acao="enf-nenhuma">Nenhuma</button></span></h2>
      ${areasSel.length ? areasSel.map(a => `<div class="grupo-enf" style="--cor:${a.cor};--cor-txt:${corTextoArea(a.id)}"><h3>${a.nome}</h3>
        <div class="chips">${a.enf.map(([id, nome]) => `<button class="chip ${f.enf.has(id) ? 'ativo' : ''}" data-toggle-enf="${id}">${nome}</button>`).join('')}</div></div>`).join('')
        : '<p class="info">Selecione pelo menos uma área.</p>'}
      <p class="info">O ficheiro inclui as enfermarias selecionadas e o total de cada área selecionada.</p>
    </section>
    <section class="cartao">
      <label class="interruptor"><input type="checkbox" data-exp="vazios" ${f.vazios ? 'checked' : ''}><span class="pista"></span><span>Incluir dias sem registo</span></label>
      <label class="interruptor" style="margin-top:10px"><input type="checkbox" data-exp="excluirIncompletos" ${f.excluirIncompletos ? 'checked' : ''}><span class="pista"></span><span>Excluir dias com registo incompleto</span></label>
      ${podePartilhar ? `<div class="segmentado" style="margin:12px 0 0;box-shadow:none;background:var(--fundo)">
        <button data-acao-exp="descarregar" class="${f.acao === 'descarregar' ? 'ativo' : ''}">Descarregar</button>
        <button data-acao-exp="partilhar" class="${f.acao === 'partilhar' ? 'ativo' : ''}">Partilhar</button></div>` : ''}
      <p class="info">${f.de > f.ate ? '⚠ A data inicial é posterior à data final.' : !periodoValido(f) ? '⚠ O período não pode exceder cinco anos.' : `${pl(tab.nComRegisto, 'dia', 'dias')} com registo no período${tab.nExcluidos ? ` (${tab.nExcluidos} ${tab.nExcluidos === 1 ? 'incompleto excluído' : 'incompletos excluídos'})` : ''} · ${resumoInds}${tab.temIncompletos ? ' · inclui dias com registo incompleto (assinalados no ficheiro)' : ''}`}</p>
      <div class="botoes-exp">
        <button class="btn" data-exportar="csv">CSV<small>texto</small></button>
        <button class="btn" data-exportar="xlsx">XLSX<small>Excel</small></button>
        <button class="btn" data-exportar="pdf">PDF<small>relatório</small></button>
      </div>
    </section>
`;
}

function vistaDefinicoes() {
  return `${blocoSincronizacao()}
    ${blocoNotificacoes()}
    ${blocoInstalar()}
    <h2 class="tit-seccao">Aspeto</h2>
    <section class="cartao">
      <div class="segmentado" style="margin:0;box-shadow:none;background:var(--fundo)">
        ${[['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([k, r]) => `<button data-tema-opcao="${k}" class="${preferenciaTema() === k ? 'ativo' : ''}">${r}</button>`).join('')}
      </div>
      <p class="info">«Automático» segue a definição do telemóvel ou do computador. O botão no cabeçalho alterna rapidamente entre claro e escuro.</p>
      <p class="info" style="margin-bottom:6px;font-weight:600">Cor</p>
      <div class="segmentado" style="margin:0;box-shadow:none;background:var(--fundo)">
        ${[['petroleo', 'Azul petróleo'], ['cinzento', 'Cinzento']].map(([k, r]) => `<button data-paleta-opcao="${k}" class="${preferenciaPaleta() === k ? 'ativo' : ''}">${r}</button>`).join('')}
      </div>
    </section>
    <h2 class="tit-seccao">Dados</h2>
    <section class="cartao">
      <h2 class="tit">Cópia de segurança</h2>
      <p class="info" style="margin-top:0">${Sync.user ? 'Os dados estão sincronizados na nuvem. Pode, ainda assim, exportar uma cópia (ficheiro .json) para arquivo próprio.' : 'Sem sessão iniciada, os dados ficam guardados apenas neste dispositivo. Exporte periodicamente uma cópia (ficheiro .json) para a poder restaurar noutro dispositivo ou após reinstalar a app.'}</p>
      <div class="botoes-linha">
        <button class="btn sec" data-acao="backup-exp">Exportar cópia</button>
        <label class="btn sec">Importar cópia<input type="file" accept="application/json,.json" data-ficheiro="backup" hidden></label>
      </div>
      <p class="info">${pl(dados.size, 'dia de registo', 'dias de registo')} no total.</p>
    </section>
    <section class="cartao" ${Sync.user ? 'hidden' : ''}>
      <h2 class="tit">Apagar todos os dados</h2>
      <p class="info" style="margin-top:0">Elimina definitivamente todos os registos deste dispositivo.</p>
      <button class="btn perigo" data-acao="apagar-tudo">Apagar todos os dados</button>
    </section>
    <h2 class="tit-seccao">Privacidade</h2>
    <section class="cartao privacidade">
      <p style="margin-top:0">A aplicação regista apenas contagens diárias agregadas por enfermaria e por área. <b>Não introduza dados de doentes</b> (nomes, números de processo ou outros elementos identificativos) em nenhum campo.</p>
      <details><summary>Que dados são tratados e onde ficam</summary>
        <ul>
          <li>No dispositivo: os registos, as preferências de aspeto e, com sessão iniciada, uma cópia local da sessão Google (IndexedDB e armazenamento local do navegador).</li>
          <li>Com o registo partilhado: os registos, o endereço de e-mail de quem fez cada alteração (histórico de alterações) e as listas de contas autorizadas ficam no Google Firebase (Cloud Firestore), num projeto gerido pelo responsável do registo. A autenticação é feita pela Google.</li>
          <li>O endereço de e-mail de cada utilizador é visível aos restantes utilizadores autorizados (autoria das alterações e, para administradores, listas de acesso).</li>
          <li>Num computador partilhado, termine a sessão e escolha «Apagar também os dados guardados neste dispositivo».</li>
        </ul>
      </details>
    </section>
    <h2 class="tit-seccao">Sobre</h2>
    <section class="cartao sobre">
      <p style="margin-top:0"><b>Registo de Altas</b> · versão ${VERSAO}</p>
      <p class="info">Registo diário de altas, altas retidas e altas fora de área por enfermaria e por área do Serviço de Medicina Interna. Sem dados de doentes: apenas contagens diárias${Sync.user ? ', partilhadas pelas contas autorizadas' : ', guardadas no dispositivo'}.</p>
      <div class="botoes-linha">
        <a class="btn sec" href="docs/Manual_Registo_Altas.pdf" target="_blank" rel="noopener">Manual de utilização (PDF)</a>
      </div>
      <p class="info">${COPYRIGHT}. Todos os direitos reservados.</p>
    </section>`;
}

/* ---------- Construção dos dados exportados ---------- */
function construirTabela(f, ind = 'alt') {
  const areas = AREAS.filter(a => f.areas.has(a.id));
  const grupos = areas.map(a => ({ area: a, enf: a.enf.filter(([id]) => f.enf.has(id)) }));
  const todas = areas.length === AREAS.length;
  const rotTotal = todas ? 'Total do Serviço' : 'Total das áreas selecionadas';
  const colunas = []; // {rot, tipo:'enf'|'area'|'total', id, area}
  grupos.forEach(g => {
    g.enf.forEach(([id, nome]) => colunas.push({ rot: nome, tipo: 'enf', id, area: g.area }));
    colunas.push({ rot: `Total ${g.area.nome}`, tipo: 'area', id: g.area.id, area: g.area });
  });
  colunas.push({ rot: rotTotal, tipo: 'total' });
  const nomeInd = IND[ind].nome;

  const linhas = [];
  let nComRegisto = 0, nExcluidos = 0;
  if (f.de <= f.ate && areas.length && periodoValido(f)) {
    for (let d = f.de; d <= f.ate; d = somaDias(d, 1)) {
      const rec0 = dados.get(d);
      const er = estadoRegisto(rec0);
      const obs = areas.filter(a => obsArea(rec0, a)).map(a => `${a.nome}: ${obsArea(rec0, a)}`).join('; ');
      // Um dia só com observações (sem contagens) é exportado como «Sem registo», com as observações.
      const rec = er.cls === 'vazio' && !obs ? null : rec0;
      if (er.cls !== 'vazio') nComRegisto++;
      if (!rec && !f.vazios) continue;
      if (er.cls === 'parcial' && f.excluirIncompletos) { nExcluidos++; continue; }
      const valores = colunas.map(c => {
        if (!rec || er.cls === 'vazio') return null;
        if (c.tipo === 'enf') return valorEnf(rec, c.id, ind);
        if (c.tipo === 'area') return totalArea(rec, c.area, ind);
        return totalServico(rec, areas, ind);
      });
      const manuais = colunas.map(c => c.tipo === 'area' && manualArea(rec, c.area, ind) !== null);
      const notas = areas.filter(a => manualArea(rec, a, ind) !== null).map(a => {
        const s = somaArea(rec, a, ind);
        return `${a.nome} (${nomeInd.toLowerCase()}): total introduzido manualmente${s !== null && s !== manualArea(rec, a, ind) ? ` (soma das enfermarias: ${s})` : ''}`;
      }).join('; ');
      linhas.push({ data: d, valores, manuais, notas, obs, estado: er });
    }
  }
  const agrega = media => colunas.map((_, i) => {
    let s = 0, n = 0;
    linhas.forEach(l => { const v = l.valores[i]; if (v !== null) { s += v; n++; } });
    return n ? (media ? Math.round(s / n * 10) / 10 : s) : null;
  });
  const somas = agrega(false), medias = agrega(true);
  const temNotas = linhas.some(l => l.notas);
  const temIncompletos = linhas.some(l => l.estado.cls === 'parcial');
  const temObs = linhas.some(l => l.obs);
  return { ind, nomeInd, areas, grupos, colunas, linhas, somas, medias, rotTotal, temNotas, temObs, nComRegisto, nExcluidos, temIncompletos };
}
const MAX_DIAS_PERIODO = 5 * 366;
function utcMs(s) { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }
function periodoValido(f) { return (utcMs(f.ate) - utcMs(f.de)) / 86400000 < MAX_DIAS_PERIODO; }
const rotEstado = l => l.estado.cls === 'vazio' ? 'Sem registo' : l.estado.txt;
// Uma tabela por indicador selecionado (todas com as mesmas linhas e colunas).
function construirTabelas(f) {
  return INDICADORES.filter(i => f.ind.has(i.k)).map(i => construirTabela(f, i.k));
}

function descricaoFiltros(f, t) {
  const areas = t.areas.map(a => a.nome).join(', ') || '—';
  const enf = t.grupos.flatMap(g => g.enf.map(e => e[1]));
  const enfTxt = enf.length === ORDEM_ENF.length ? 'todas' : (enf.join(', ') || 'nenhuma (apenas totais de área)');
  const ind = INDICADORES.filter(i => f.ind.has(i.k)).map(i => i.nome).join(', ');
  return { periodo: `${fmtCurta(f.de)} a ${fmtCurta(f.ate)}`, areas, enf: enfTxt, ind };
}

function nomeFicheiro(f, ext) {
  return `altas_medicina_interna_${f.de}_a_${f.ate}.${ext}`;
}

// Resumo do período: uma linha por coluna, com o total de cada indicador.
function linhasResumo(ts) {
  const base = ts[0];
  const tAlt = ts.find(t => t.ind === 'alt');
  return base.colunas.map((c, i) => ({
    rot: c.tipo === 'enf' ? [c.area.nome, c.rot] : c.tipo === 'area' ? [c.area.nome, 'Total da área'] : [base.rotTotal, ''],
    totais: ts.map(t => t.somas[i]),
    dias: base.linhas.filter((l, j) => ts.some(t => t.linhas[j].valores[i] !== null)).length,
    mediaAlt: tAlt ? tAlt.medias[i] : null,
    tipo: c.tipo, cor: c.area?.cor,
  }));
}
function cabResumo(ts) {
  return ['Área', 'Enfermaria / total', ...ts.map(t => `Total — ${t.nomeInd}`), 'Dias com registo', ...(ts.some(t => t.ind === 'alt') ? ['Média diária de altas'] : [])];
}
function notasCombinadas(ts, j) { return ts.map(t => t.linhas[j].notas).filter(Boolean).join('; '); }

/* ---------- Exportação: CSV ---------- */
function gerarCSV(f, ts) {
  const sep = ';';
  const q = v => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const num = v => v === null || v === undefined ? '' : String(v);
  const dec = v => v === null || v === undefined ? '' : v.toFixed(1).replace('.', ',');
  const base = ts[0];
  const varios = ts.length > 1;
  // colunas intercaladas: para cada coluna, um valor por indicador
  const inter = fn => base.colunas.flatMap((_, i) => ts.map(t => fn(t, i)));
  const temNotas = ts.some(t => t.temNotas);
  const cab = ['Data', 'Dia da semana', 'Estado do registo', ...inter((t, i) => varios ? `${base.colunas[i].rot} — ${t.nomeInd}` : base.colunas[i].rot)];
  if (temNotas) cab.push('Notas');
  if (base.temObs) cab.push('Observações');
  const L = [cab.map(q).join(sep)];
  base.linhas.forEach((l, j) => {
    const r = [fmtCurta(l.data), diaSemana(l.data), rotEstado(l), ...inter((t, i) => num(t.linhas[j].valores[i]))];
    if (temNotas) r.push(notasCombinadas(ts, j));
    if (base.temObs) r.push(l.obs);
    L.push(r.map(q).join(sep));
  });
  L.push(['Total do período', '', '', ...inter((t, i) => num(t.somas[i]))].map(q).join(sep));
  L.push(['Média diária (dias com valor)', '', '', ...inter((t, i) => dec(t.medias[i]))].map(q).join(sep));
  return new Blob(['\uFEFF' + L.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
}

/* ---------- Exportação: XLSX ---------- */
const carregamentos = {};
function carregarScript(src) {
  return carregamentos[src] ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => { delete carregamentos[src]; rej(new Error(`Não foi possível carregar ${src}`)); };
    document.head.appendChild(s);
  });
}

function serialExcel(d) {
  const [y, m, dd] = d.split('-').map(Number);
  return (Date.UTC(y, m - 1, dd) - Date.UTC(1899, 11, 30)) / 86400000;
}

function folhaDiaria(X, t) {
  const cab = ['Data', 'Dia da semana', 'Estado do registo', ...t.colunas.map(c => c.rot)];
  if (t.temNotas) cab.push('Notas');
  if (t.temObs) cab.push('Observações');
  const aoa = [cab];
  // Valores em falta ficam como células vazias (null), e não como texto vazio, para não afetar fórmulas.
  t.linhas.forEach(l => {
    const r = [serialExcel(l.data), diaSemana(l.data), rotEstado(l), ...l.valores];
    if (t.temNotas) r.push(l.notas || null);
    if (t.temObs) r.push(l.obs || null);
    aoa.push(r);
  });
  aoa.push([]);
  aoa.push(['Total do período', null, null, ...t.somas]);
  aoa.push(['Média diária (dias com valor)', null, null, ...t.medias]);
  const ws = X.utils.aoa_to_sheet(aoa, { sheetStubs: false });
  const nLinhas = t.linhas.length;
  for (let r = 1; r <= nLinhas; r++) {
    const ref = X.utils.encode_cell({ r, c: 0 });
    if (ws[ref]) { ws[ref].t = 'n'; ws[ref].z = 'dd/mm/yyyy'; }
  }
  const rTot = aoa.length - 2;
  const rMed = aoa.length - 1;
  for (let i = 0; i < t.colunas.length; i++) {
    const c = 3 + i;
    const col = X.utils.encode_col(c);
    const refT = X.utils.encode_cell({ r: rTot, c });
    const refM = X.utils.encode_cell({ r: rMed, c });
    if (nLinhas > 0 && t.somas[i] !== null) {
      ws[refT] = { t: 'n', v: t.somas[i], f: `SUM(${col}2:${col}${nLinhas + 1})` };
    } else {
      delete ws[refT];
    }
    if (nLinhas > 0 && t.medias[i] !== null) {
      ws[refM] = { t: 'n', v: t.medias[i], f: `AVERAGE(${col}2:${col}${nLinhas + 1})`, z: '0.0' };
    } else {
      delete ws[refM];
    }
  }
  ws['!cols'] = [{ wch: 12 }, { wch: 15 }, { wch: 22 }, ...t.colunas.map(c => ({ wch: Math.max(9, c.rot.length + 2) })), ...(t.temNotas ? [{ wch: 60 }] : []), ...(t.temObs ? [{ wch: 60 }] : [])];
  ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, t.linhas.length), c: cab.length - 1 } }) };
  return ws;
}

async function gerarXLSX(f, ts) {
  await carregarScript('lib/xlsx.full.min.js');
  const X = window.XLSX;
  const filt = descricaoFiltros(f, ts[0]);
  const wb = X.utils.book_new();
  wb.Props = { Title: 'Registo de Altas — Serviço de Medicina Interna', Author: 'Registo de Altas', CreatedDate: new Date() };
  ts.forEach(t => X.utils.book_append_sheet(wb, folhaDiaria(X, t), t.nomeInd));

  const cabR = cabResumo(ts);
  const res = [
    ['Registo de Altas — Serviço de Medicina Interna'],
    ['Período', filt.periodo],
    ['Indicadores', filt.ind],
    ['Áreas', filt.areas],
    ['Enfermarias', filt.enf],
    ['Dias com registo no período', ts[0].nComRegisto],
    ...(ts[0].nExcluidos ? [['Dias com registo incompleto excluídos', ts[0].nExcluidos]] : []),
    ['Gerado em', new Date().toLocaleString('pt-PT')],
    [],
    cabR,
    ...linhasResumo(ts).map(r => [r.rot[0], r.rot[1], ...r.totais, r.dias, ...(cabR.length > ts.length + 3 ? [r.mediaAlt] : [])]),
  ];
  const r0 = res.findIndex(l => l === cabR) + 1;
  const ws2 = X.utils.aoa_to_sheet(res);
  ws2['!cols'] = [{ wch: 30 }, { wch: 22 }, ...ts.map(() => ({ wch: 22 })), { wch: 16 }, { wch: 20 }];
  const cMed = cabR.length - 1;
  if (cabR.length > ts.length + 3) for (let r = r0; r < res.length; r++) { const ref = X.utils.encode_cell({ r, c: cMed }); if (ws2[ref] && ws2[ref].t === 'n') ws2[ref].z = '0.0'; }
  X.utils.book_append_sheet(wb, ws2, 'Resumo');

  const buf = X.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ---------- Exportação: PDF ---------- */
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function clarear(rgb, f) { return rgb.map(c => Math.round(c + (255 - c) * f)); }
// Transliteração segura para a fonte Helvetica (Windows-1252) do jsPDF, evitando caracteres corrompidos.
function textoPdf(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/→/g, '->').replace(/←/g, '<-').replace(/↔/g, '<->')
    .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≠/g, '!=').replace(/≈/g, '~')
    .replace(/✓|✔/g, 'OK').replace(/⚠/g, '(!)').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/…/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF€‚ƒ„†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, '');
}

async function gerarPDF(f, ts) {
  await carregarScript('lib/jspdf.umd.min.js');
  await carregarScript('lib/jspdf.plugin.autotable.min.js');
  const { jsPDF } = window.jspdf;
  const autoTable = window.autoTable || ((doc, o) => doc.autoTable(o));
  const base = ts[0];
  const nCols = base.colunas.length + 2;
  const paisagem = nCols > 8;
  const doc = new jsPDF({ orientation: paisagem ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const filt = descricaoFiltros(f, base);
  const PRIM = [11, 79, 92];
  const fmtM = v => v === null ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  // Cabeçalho
  doc.setFillColor(...PRIM);
  doc.rect(0, 0, W, 24, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text('Registo de Altas — Serviço de Medicina Interna', 12, 11);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  doc.text(`Período: ${filt.periodo}   ·   Áreas: ${filt.areas}`, 12, 18);
  doc.setTextColor(40);
  doc.setFontSize(8.5);
  const enfLinhas = doc.splitTextToSize(`Enfermarias: ${filt.enf}   ·   Indicadores: ${filt.ind}`, W - 24);
  doc.text(enfLinhas, 12, 30);
  let y = 30 + enfLinhas.length * 4;
  doc.text(`Dias com registo: ${base.nComRegisto}${base.nExcluidos ? ` (${base.nExcluidos} com registo incompleto excluídos)` : ''}   ·   ${ts.map(t => `${t.nomeInd}: ${t.somas[t.somas.length - 1] ?? 0}`).join('   ·   ')}`, 12, y);
  y += 6;

  const colTot = new Set(base.colunas.map((c, i) => c.tipo !== 'enf' ? i + 2 : -1));
  const fs = nCols > 16 ? 7 : nCols > 11 ? 8 : 9;

  ts.forEach((t, k) => {
    if (k > 0) { doc.addPage(); y = 16; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...PRIM);
    doc.text(t.nomeInd, 10, y);
    const h1 = [{ content: 'Data', rowSpan: 2 }, { content: 'Dia', rowSpan: 2 }];
    const h2 = [];
    t.grupos.forEach(g => {
      h1.push({ content: g.area.nome, colSpan: g.enf.length + 1, styles: { fillColor: hexRgb(g.area.cor), halign: 'center' } });
      g.enf.forEach(([, nome]) => h2.push({ content: nome.replace('Med. ', ''), styles: { fillColor: clarear(hexRgb(g.area.cor), .25) } }));
      h2.push({ content: 'Total', styles: { fillColor: clarear(hexRgb(g.area.cor), .1) } });
    });
    h1.push({ content: t.rotTotal === 'Total do Serviço' ? 'Total do Serviço' : 'Total', rowSpan: 2, styles: { fillColor: PRIM } });
    // † assinala os dias com registo incompleto
    const corpo = t.linhas.map(l => [fmtCurta(l.data) + (l.estado.cls === 'parcial' ? ' †' : ''), diaAbrev(l.data), ...l.valores.map((v, i) => (v === null ? '—' : String(v)) + (l.manuais[i] ? '*' : ''))]);
    const pe = [
      [{ content: 'Total do período', colSpan: 2 }, ...t.somas.map(v => fmtNum(v))],
      [{ content: 'Média diária', colSpan: 2 }, ...t.medias.map(fmtM)],
    ];
    autoTable(doc, {
      startY: y + 3,
      head: [h1, h2],
      body: corpo.length ? corpo : [[{ content: 'Sem registos no período selecionado.', colSpan: nCols, styles: { halign: 'center', textColor: 120 } }]],
      foot: corpo.length ? pe : undefined,
      theme: 'grid',
      margin: { left: 10, right: 10, bottom: 14 },
      styles: { fontSize: fs, cellPadding: 1.4, halign: 'center', valign: 'middle', lineColor: [210, 220, 224], lineWidth: .2 },
      headStyles: { fillColor: PRIM, textColor: 255, fontStyle: 'bold', halign: 'center' },
      footStyles: { fillColor: [224, 242, 244], textColor: [11, 79, 92], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [247, 250, 251] },
      columnStyles: { 0: { halign: 'left', cellWidth: t.temIncompletos ? 22 : 20 }, 1: { halign: 'left', cellWidth: 11 } },
      didParseCell: d => {
        if ((d.section === 'body' || d.section === 'foot') && colTot.has(d.column.index)) d.cell.styles.fontStyle = 'bold';
        if (d.section === 'body' && d.column.index === nCols - 1) d.cell.styles.textColor = PRIM;
      },
    });
    y = doc.lastAutoTable.finalY + 6;
    const legenda = [
      t.linhas.some(l => l.manuais.some(Boolean)) ? '* Total da área introduzido manualmente.' : '',
      t.temIncompletos ? '† Registo incompleto: nem todas as áreas têm total completo nesse dia.' : '',
      corpo.length ? 'Média diária: soma da coluna ÷ número de dias com valor nessa coluna.' : '',
    ].filter(Boolean);
    if (legenda.length) {
      if (y + legenda.length * 4 > H - 16) { doc.addPage(); y = 16; }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90);
      legenda.forEach(l => { doc.text(l, 10, y); y += 4; });
      y += 2;
    }
    if (t.temNotas) {
      // Notas em tabela paginada (evita texto cortado no fim da página)
      autoTable(doc, {
        startY: y,
        head: [['Data', 'Notas']],
        body: t.linhas.filter(l => l.notas).map(l => [fmtCurta(l.data), l.notas]),
        theme: 'plain',
        margin: { left: 10, right: 10, bottom: 16 },
        styles: { fontSize: 7.5, cellPadding: 1, textColor: 80 },
        headStyles: { fontStyle: 'bold', textColor: 60 },
        columnStyles: { 0: { cellWidth: 20 } },
      });
      y = doc.lastAutoTable.finalY + 6;
    }
  });

  // Observações das áreas selecionadas (uma vez, independentemente do indicador)
  if (base.temObs) {
    if (y > H - 40) { doc.addPage(); y = 16; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...PRIM);
    doc.text('Observações', 10, y);
    autoTable(doc, {
      startY: y + 3,
      head: [['Data', 'Dia', 'Área', 'Observação']],
      body: base.linhas.flatMap(l => base.areas.filter(a => obsArea(dados.get(l.data), a)).map(a => [fmtCurta(l.data), diaAbrev(l.data), a.nome, textoPdf(obsArea(dados.get(l.data), a))])),
      theme: 'striped',
      margin: { left: 10, right: 10, bottom: 14 },
      styles: { fontSize: 8.5, cellPadding: 1.4 },
      headStyles: { fillColor: PRIM },
      columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 11 }, 2: { cellWidth: 18 } },
    });
    y = doc.lastAutoTable.finalY + 8;
  }

  // Resumo do período
  const resumo = linhasResumo(ts);
  const cabR = cabResumo(ts);
  const comMedia = cabR.length > ts.length + 3;
  if (y > H - 50) { doc.addPage(); y = 16; }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...PRIM);
  doc.text('Resumo do período', 10, y);
  const alinhar = {};
  for (let c = 2; c < cabR.length; c++) alinhar[c] = { halign: 'right' };
  autoTable(doc, {
    startY: y + 3,
    head: [cabR.map(h => h.replace('Total — ', ''))],
    body: resumo.map(r => [r.rot[0], r.rot[1], ...r.totais.map(fmtNum), String(r.dias), ...(comMedia ? [fmtM(r.mediaAlt)] : [])]),
    theme: 'striped',
    margin: { left: 10, right: 10, bottom: 14 },
    tableWidth: Math.min(W - 20, 220),
    styles: { fontSize: 9, cellPadding: 1.6 },
    headStyles: { fillColor: PRIM },
    columnStyles: alinhar,
    didParseCell: d => {
      if (d.section !== 'body') return;
      const r = resumo[d.row.index];
      if (r.tipo !== 'enf') d.cell.styles.fontStyle = 'bold';
      if (r.tipo === 'total') d.cell.styles.fillColor = [224, 242, 244];
      if (d.column.index === 0 && r.cor) d.cell.styles.textColor = hexRgb(r.cor);
    },
  });

  // Rodapé
  const nPag = doc.getNumberOfPages();
  const gerado = new Date().toLocaleString('pt-PT');
  for (let p = 1; p <= nPag; p++) {
    doc.setPage(p);
    // Rodapé em duas linhas, para não haver sobreposição em formato vertical
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120);
    doc.text(`Gerado em ${gerado} · Registo de Altas`, 10, H - 9);
    doc.text(`Página ${p} de ${nPag}`, W - 10, H - 9, { align: 'right' });
    doc.text(COPYRIGHT, W / 2, H - 5, { align: 'center' });
  }
  return doc.output('blob');
}

/* ---------- Entrega de ficheiros ---------- */
async function entregar(blob, nome) {
  if (estado.exp.acao === 'partilhar' && podePartilhar) {
    const file = new File([blob], nome, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: nome }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(`Ficheiro criado: ${nome}`);
}

async function exportar(fmt) {
  descarregarObsPendentes();
  const f = estado.exp;
  if (f.de > f.ate) { toast('A data inicial é posterior à data final'); return; }
  if (!f.areas.size) { toast('Selecione pelo menos uma área'); return; }
  if (!f.ind.size) { toast('Selecione pelo menos um indicador'); return; }
  if (!periodoValido(f)) { toast('O período não pode exceder cinco anos'); return; }
  if (Sync.ativo && f.de < Sync.corte) { toast('A obter do registo partilhado os dias mais antigos…'); await Sync.garantirPeriodo(f.de, f.ate); }
  const t = construirTabelas(f);
  if (!t[0].linhas.length) {
    const ok = await confirmar({ titulo: 'Sem registos', texto: 'Não há registos no período e filtros selecionados. Pretende gerar o ficheiro mesmo assim?', ok: 'Gerar' });
    if (!ok) return;
  }
  try {
    toast('A gerar o ficheiro…');
    const blob = fmt === 'csv' ? gerarCSV(f, t) : fmt === 'xlsx' ? await gerarXLSX(f, t) : await gerarPDF(f, t);
    await entregar(blob, nomeFicheiro(f, fmt));
  } catch (e) {
    console.error(e);
    toast('Não foi possível gerar o ficheiro');
  }
}

/* ---------- Cópia de segurança ---------- */
async function exportarCopia() {
  descarregarObsPendentes();
  if (Sync.ativo) {
    toast('A obter o histórico completo do registo partilhado…');
    Sync.buscados.clear();
    await Sync.garantirPeriodo('2000-01-01', somaDias(hojeIso(), 365));
  }
  const dias = [...dados.values()].sort((a, b) => a.data.localeCompare(b.data))
    .map(r => ({ ...r, meta: meta.get(r.data) || { ts: {}, por: {} } }));
  const obj = { app: 'registo-altas-mi', formato: 2, versao: VERSAO, exportadoEm: new Date().toISOString(), dias };
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  await entregar(blob, `copia_registo_altas_${hojeIso()}.json`);
}

function sanear(r) {
  if (!r || typeof r.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.data) || lerDataTexto(r.data) !== r.data) return null;
  const out = novoRec(r.data);
  out.atualizado = typeof r.atualizado === 'string' ? r.atualizado : new Date().toISOString();
  const ok = v => Number.isInteger(v) && v >= 0 && v <= 999;
  for (const p of PROPS_ENF) for (const id of ORDEM_ENF) { const v = r[p]?.[id]; if (ok(v)) out[p][id] = v; }
  for (const p of PROPS_AREA) for (const a of AREAS) { const v = r[p]?.[a.id]; if (ok(v)) out[p][a.id] = v; }
  for (const a of AREAS) { const v = limparObs(r.obs?.[a.id]); if (v !== null) out.obs[a.id] = v; }
  return registoVazio(out) ? null : out;
}

/*
 * Importação por fusão: cada campo da cópia só substitui o atual se for mais recente
 * (carimbos originais da cópia; nas cópias antigas, a data de atualização do dia).
 * Campos ausentes da cópia nunca são apagados. Com o registo partilhado ativo, só os
 * administradores podem importar e as alterações seguem para todos os utilizadores.
 */
async function importarCopia(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); }
  catch { toast('O ficheiro não é uma cópia válida'); return; }
  if (!obj || obj.app !== 'registo-altas-mi' || !Array.isArray(obj.dias)) { toast('O ficheiro não é uma cópia desta app'); return; }
  if (Sync.user && !Sync.ativo) { toast('Sem acesso ao registo partilhado: termine a sessão para importar localmente'); return; }
  if (Sync.ativo && !Sync.admin) { toast('Com o registo partilhado, só os administradores podem importar cópias'); return; }
  if (Sync.ativo) { toast('A comparar com o registo partilhado…'); Sync.buscados.clear(); await Sync.garantirPeriodo('2000-01-01', somaDias(hojeIso(), 365)); }
  const alteracoes = []; // { data, c, v, ts }
  let ignorados = 0;
  for (const bruto of obj.dias) {
    const r = sanear(bruto);
    if (!r) continue;
    const mc = bruto.meta && typeof bruto.meta === 'object' ? bruto.meta : null;
    const tsDia = tsNum(r.atualizado);
    for (const c of TODOS_CAMPOS) {
      const v = valorCampo(r, c);
      const tsC = mc && mc.ts && mc.ts[c] !== undefined ? tsNum(mc.ts[c]) : (v !== null ? tsDia : 0);
      if (!tsC || tsC <= 0 || tsC > Date.now() + 5 * 60000) continue;
      if (v === null && !(mc && mc.ts && mc.ts[c] !== undefined)) continue; // sem informação: não apaga
      const tsAtual = Math.max(tsNum(meta.get(r.data)?.ts?.[c]), Sync.remoto.get(r.data)?.[c]?.ts || 0);
      if (tsC > tsAtual && valorCampo(dados.get(r.data), c) !== v) alteracoes.push({ data: r.data, c, v, ts: tsC });
      else ignorados++;
    }
  }
  if (!alteracoes.length) { toast('A cópia não contém valores mais recentes do que os atuais'); return; }
  const dias = new Set(alteracoes.map(a => a.data)).size;
  const ok = await confirmar({
    titulo: 'Importar cópia de segurança',
    texto: `A cópia tem ${pl(alteracoes.length, 'valor mais recente', 'valores mais recentes')} do que os atuais, em ${pl(dias, 'dia', 'dias')}; ${pl(ignorados, 'valor mais antigo ou igual será ignorado', 'valores mais antigos ou iguais serão ignorados')}. Nenhum valor atual é apagado por não constar da cópia.${Sync.ativo ? ' Atenção: as alterações aplicam-se ao registo partilhado, para todos os utilizadores.' : ''}`,
    ok: 'Importar',
  });
  if (!ok) return;
  const porDia = new Map();
  alteracoes.forEach(a => { if (!porDia.has(a.data)) porDia.set(a.data, []); porDia.get(a.data).push(a); });
  const por = Sync.ativo ? Sync.email : '';
  for (const [data, lista] of porDia) {
    const rec = novoRec(data, dados.get(data));
    const m = obterMeta(data);
    lista.forEach(a => { definirValorCampo(rec, a.c, a.v); m.ts[a.c] = a.ts; m.por[a.c] = por; verTs(a.ts); });
    rec.atualizado = new Date(Math.max(...Object.values(m.ts).map(tsNum))).toISOString();
    guardarMeta(data, m); gravarLocal(rec);
    lista.forEach(a => {
      if (Sync.ativo) marcarPendente(data, a.c, a.v, a.ts, por);
      Sync.agendar(data, a.c, a.v, a.ts, true);
    });
  }
  Sync.enviarAgora();
  toast(`${pl(alteracoes.length, 'valor importado', 'valores importados')}`);
  render();
}

/* ---------- Sincronização partilhada (Firebase / Firestore) ----------
 * Registo único do Serviço, partilhado pelas contas Google autorizadas.
 * servicos/mi/dias/{AAAA-MM-DD} = { data, alt: [campos da última escrita], campos: { enf_3B: { v, ts, por }, … } }
 * servicos/mi/historico/{id}    = { data, campo, v, ts, por }  (registo de alterações, só acrescento)
 * servicos/mi/config/acesso     = { admins: [e-mails], emails: [e-mails] }
 * Cada campo é independente e prevalece a edição mais recente («ts», milissegundos).
 * «ts» provém de um relógio lógico híbrido: max(hora local, maior carimbo já visto + 1), o que
 * tolera relógios atrasados; as regras do servidor recusam carimbos mais de 5 minutos no futuro
 * e exigem que cada campo só avance no tempo, pelo que o servidor é o árbitro final.
 * Um valor apagado é guardado como v = null, para que o apagamento também se propague.
 */
const SERVICO = 'mi';
const CAMPO_RE = /^(enf|ret|fda|man|mret|mfda|obs)_([A-Z0-9]+)$/;
const campoValido = c => { const m = CAMPO_RE.exec(c); return !!m && (PROPS_ENF.includes(m[1]) ? !!ENF[m[2]] : !!AREA_POR_ID[m[2]]); };
const ehObs = c => c.startsWith('obs_');
// Valor de um campo recebido do servidor ou de uma cópia (inválido → null).
const valorValido = (c, v) => ehObs(c) ? limparObs(v) : (Number.isInteger(v) && v >= 0 && v <= 999 ? v : null);
const JANELA_DIAS = 60;           // dias recentes mantidos em escuta contínua
const ATRASO_ENVIO = 800;          // ms de pausa antes de enviar (agrupa teclas)
const MAX_CAMPOS_ENVIO = 6;        // campos por escrita; tem de coincidir com MAX_CAMPOS em scripts/gerar-regras.mjs
const tsNum = x => typeof x === 'number' ? x : (Date.parse(x) || 0);

let ultimoTsVisto = 0;
function relogio() { const t = Math.max(Date.now(), ultimoTsVisto + 1); ultimoTsVisto = t; return t; }
function verTs(t) { if (t > ultimoTsVisto && t <= Date.now() + 10 * 60000) ultimoTsVisto = t; }

function rotuloCampo(c) {
  const [, tipo, id] = CAMPO_RE.exec(c);
  if (tipo === 'obs') return `Obs. ${AREA_POR_ID[id].nome}`;
  const ind = INDICADORES.find(i => i.enf === tipo || i.man === tipo);
  const onde = PROPS_ENF.includes(tipo) ? ENF[id].nome : `Total ${AREA_POR_ID[id].nome}`;
  return `${onde} (${ind.nome})`;
}

/* ---------- Notificações de alterações feitas por outros utilizadores ---------- */
const Notificacoes = {
  recentes: [], // alterações recebidas nesta sessão (mais recentes primeiro)
  get app() { return localStorage.getItem('notifApp') !== '0'; },
  get sistema() { return localStorage.getItem('notifSistema') === '1' && 'Notification' in window && Notification.permission === 'granted'; },
  suportaSistema() { return 'Notification' in window && 'serviceWorker' in navigator; },
  tipo(a) { return a.anterior === null || a.anterior === undefined ? 'acrescentou' : a.v === null ? 'removeu' : 'alterou'; },
  descrever(a) {
    const t = this.tipo(a);
    return t === 'acrescentou' ? `${rotuloCampo(a.c)}: ${fmtNum(a.v)}`
      : t === 'removeu' ? `${rotuloCampo(a.c)}: ${fmtNum(a.anterior)} removido`
      : `${rotuloCampo(a.c)}: ${fmtNum(a.anterior)} → ${fmtNum(a.v)}`;
  },
  resumo(lista) {
    const autores = [...new Set(lista.map(a => a.por))];
    const dias = [...new Set(lista.map(a => a.data))].sort();
    const quem = autores.length === 1 ? nomeDe(autores[0]) : `${autores.length} utilizadores`;
    const onde = dias.length === 1 ? `o dia ${fmtCurta(dias[0])}` : `${dias.length} dias`;
    return { titulo: `${quem} atualizou ${onde}`, corpo: lista.slice(0, 4).map(a => this.descrever(a)).join('\n') + (lista.length > 4 ? `\n(e mais ${lista.length - 4})` : ''), dias };
  },
  registar(lista) {
    const momento = Date.now();
    lista.forEach(a => this.recentes.unshift({ ...a, recebido: momento }));
    this.recentes.length = Math.min(this.recentes.length, 50);
    const r = this.resumo(lista);
    if (document.visibilityState === 'visible') {
      if (this.app && !lista.avisoProprio) toast(`${r.titulo}: ${r.corpo.split('\n')[0]}${lista.length > 1 ? ` (+${lista.length - 1})` : ''}`, 5000);
    } else if (this.sistema) {
      this.mostrarSistema(r);
    }
    if (estado.tab === 'definicoes') renderRemoto();
  },
  async mostrarSistema(r) {
    const opcoes = { body: r.corpo, tag: `altas-${r.dias[0]}`, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', data: { dia: r.dias[0] } };
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.showNotification(r.titulo, opcoes);
      else new Notification(r.titulo, opcoes);
    } catch (e) { console.warn('Notificação não mostrada', e); }
  },
  async ativarSistema(ligar) {
    if (!ligar) { localStorage.setItem('notifSistema', '0'); render(); return; }
    if (!this.suportaSistema()) { toast('Este navegador não permite notificações do sistema'); render(); return; }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission().catch(() => 'denied');
    if (perm === 'granted') { localStorage.setItem('notifSistema', '1'); toast('Notificações do sistema ativadas'); }
    else { localStorage.setItem('notifSistema', '0'); toast('O navegador recusou as notificações. Pode autorizá-las nas definições do navegador para este endereço.', 6000); }
    render();
  },
};

function blocoNotificacoes() {
  if (!Sync.disponivel) return '';
  const n = Notificacoes;
  const plat = plataforma();
  const negadas = 'Notification' in window && Notification.permission === 'denied';
  const notaIos = plat.so === 'ios' && !instalada() ? '<p class="info">No iPhone e no iPad, as notificações do sistema só estão disponíveis com a aplicação instalada no ecrã principal (iOS 16.4 ou posterior).</p>' : '';
  const lista = n.recentes.slice(0, 15).map(a => `<li><span class="notif-quando">${new Date(a.recebido).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</span> <b>${esc(nomeDe(a.por))}</b> ${n.tipo(a)} ${esc(fmtCurta(a.data))} · ${esc(n.descrever(a))}</li>`).join('');
  return `<h2 class="tit-seccao">Notificações</h2>
    <section class="cartao">
      <label class="interruptor"><input type="checkbox" data-notif="app" ${n.app ? 'checked' : ''}><span class="pista"></span><span>Avisar na aplicação quando outro utilizador acrescenta, altera ou remove valores</span></label>
      ${n.suportaSistema() ? `<label class="interruptor" style="margin-top:10px"><input type="checkbox" data-notif="sistema" ${n.sistema ? 'checked' : ''}><span class="pista"></span><span>Notificações do sistema com a aplicação em segundo plano</span></label>` : ''}
      <p class="info">Os avisos surgem enquanto a aplicação estiver aberta (incluindo noutra janela ou separador, com as notificações do sistema ativas). Com a aplicação fechada não há avisos; as alterações aparecem ao reabri-la.${negadas ? ' <b>O navegador bloqueou as notificações deste endereço</b>: autorize-as nas definições do navegador.' : ''}</p>
      ${notaIos}
      <details class="notif-lista"><summary>Alterações recebidas nesta sessão (${n.recentes.length})</summary>
        ${lista ? `<ul>${lista}</ul>` : '<p class="info">Ainda não chegaram alterações de outros utilizadores desde que abriu a aplicação.</p>'}
      </details>
    </section>`;
}

const Sync = {
  disponivel: false,
  pronto: false,
  fb: null, auth: null, db: null,
  user: null,
  acesso: 'desconhecido', // desconhecido | sem-config | sem-acesso | autorizado
  config: null,
  avisoRecusa: '',
  estado: 'desligado', // desligado | a-ligar | sincronizado | pendente | sem-rede | erro
  erro: '',
  cancelarDias: null,
  cancelarConfig: null,
  primeiraSincronizacao: true,
  ultimaSinc: null,
  remoto: new Map(),       // data -> campos conhecidos no servidor
  buscados: new Map(),     // mês antigo -> carimbo ms de obtenção (TTL 5 min)
  filaEnvio: new Map(),    // data -> { campo: {v, ts, por} }
  temporizadorEnvio: null,
  tentativas: new Map(),   // data -> n.º de reconciliações após recusa
  falhasDia: new Set(),    // dias com recusa persistente (p. ex. relógio adiantado)
  enviosEmCurso: 0,
  _envioAtual: null,
  _reenviar: false,

  chaveSincTotal() { return `sincTotal:${this.email}`; },

  get email() { return (this.user?.email || '').toLowerCase(); },
  get nomes() { const n = this.config?.nomes; return n && typeof n === 'object' ? n : {}; },
  // Nome a apresentar do utilizador com sessão iniciada: o definido no registo partilhado,
  // senão o nome da conta Google, senão o e-mail.
  get nomeProprio() { return limparNome(this.nomes[this.email]) || limparNome(this.user?.displayName || '') || this.email; },
  get admin() { return this.acesso === 'autorizado' && !!this.config?.admins?.includes(this.email); },
  get ativo() { return !!this.user && this.acesso === 'autorizado'; },
  get corte() { return somaDias(hojeIso(), -JANELA_DIAS); },

  async iniciar() {
    if (!window.FIREBASE_CONFIG) return;
    this.disponivel = true;
    atualizarIndicadorNuvem();
    try {
      await carregarScript('lib/firebase-bundle.js');
      const F = this.fb = window.FB;
      const appFb = F.initializeApp(window.FIREBASE_CONFIG);
      if (window.FIREBASE_APPCHECK_SITE_KEY) {
        F.initializeAppCheck(appFb, { provider: new F.ReCaptchaV3Provider(window.FIREBASE_APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
      }
      this.auth = F.getAuth(appFb);
      this.auth.languageCode = 'pt-PT';
      this.db = F.initializeFirestore(appFb, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
      const q = new URLSearchParams(location.search);
      if (location.hostname === 'localhost' && q.has('emulador')) {
        F.connectAuthEmulator(this.auth, 'http://localhost:9099', { disableWarnings: true });
        F.connectFirestoreEmulator(this.db, 'localhost', 8080);
        // Apenas para testes automáticos com o emulador local.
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
  refDia(data) { return this.fb.doc(this.db, 'servicos', SERVICO, 'dias', data); },
  colDias() { return this.fb.collection(this.db, 'servicos', SERVICO, 'dias'); },

  verificarAcesso() {
    this.acesso = 'desconhecido';
    this.estado = 'a-ligar';
    this.cancelarConfig = this.fb.onSnapshot(this.refConfig(), { includeMetadataChanges: true }, snap => {
      if (snap.metadata.hasPendingWrites) return; // aguarda confirmação do servidor
      if (!snap.exists()) {
        if (snap.metadata.fromCache) return;
        this.config = null; this.acesso = 'sem-config'; this.pararDias();
      } else {
        this.config = snap.data();
        const lista = [...(this.config.admins || []), ...(this.config.emails || [])].map(x => String(x).toLowerCase());
        if (lista.includes(this.email)) {
          if (this.acesso !== 'autorizado') { this.acesso = 'autorizado'; this.ligarDias(); }
        } else { this.acesso = 'sem-acesso'; this.pararDias(); }
      }
      this.erro = this.avisoRecusa || '';
      this.atualizarUI();
    }, e => {
      if (e.code === 'permission-denied') { this.acesso = 'sem-acesso'; this.config = null; this.pararDias(); this.erro = ''; this.estado = 'desligado'; this.atualizarUI(); }
      else this.falha(e);
    });
  },

  async tornarAdmin() {
    try {
      await this.fb.setDoc(this.refConfig(), { admins: [this.email], emails: [] });
      toast('Ficou como administrador do acesso');
    } catch (e) { this.falha(e); }
  },

  async alterarLista(lista, email, adicionar, nome = null) {
    email = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('E-mail inválido'); return; }
    const atual = (this.config?.[lista] || []).map(x => String(x).toLowerCase());
    if (adicionar && atual.includes(email)) { toast('Esse e-mail já consta da lista'); return; }
    if (!adicionar && lista === 'admins' && atual.filter(x => x !== email).length === 0) { toast('Tem de existir pelo menos um administrador'); return; }
    const F = this.fb;
    const corpo = { [lista]: adicionar ? F.arrayUnion(email) : F.arrayRemove(email) };
    nome = limparNome(nome);
    if (adicionar && nome) corpo.nomes = { [email]: nome };
    // Ao retirar o acesso por completo (de ambas as listas), apaga também o nome.
    const outra = lista === 'admins' ? 'emails' : 'admins';
    if (!adicionar && !(this.config?.[outra] || []).map(x => String(x).toLowerCase()).includes(email) && this.nomes[email]) corpo.nomes = { [email]: F.deleteField() };
    try {
      await F.setDoc(this.refConfig(), corpo, { merge: true });
      toast(adicionar ? 'Acesso concedido' : 'Acesso retirado');
    } catch (e) { this.falha(e); }
  },

  // Define (ou retira, com nome vazio) o nome de um utilizador. Os administradores podem alterar
  // qualquer nome; os restantes utilizadores apenas o próprio (garantido pelas regras).
  async definirNome(email, nome) {
    const F = this.fb;
    nome = limparNome(nome);
    try {
      await F.setDoc(this.refConfig(), { nomes: { [email]: nome ?? F.deleteField() } }, { merge: true });
      toast(nome ? 'Nome guardado' : 'Nome removido');
    } catch (e) { this.falha(e); }
  },

  async ligarDias() {
    const F = this.fb;
    this.pararDias();
    this.estado = 'a-ligar';
    this.primeiraSincronizacao = true;
    // Migração suave da chave antiga global para a chave por utilizador (evita reler tudo em utilizadores v1.8.1).
    const chaveTotal = this.chaveSincTotal();
    if (localStorage.getItem('sincTotal') === '1' && !localStorage.getItem(chaveTotal)) {
      localStorage.setItem(chaveTotal, '1');
    }
    // Primeira ligação desta conta neste dispositivo: obtém todo o histórico uma única vez.
    if (localStorage.getItem(chaveTotal) !== '1') {
      try {
        const snap = await F.getDocs(this.colDias());
        if (!snap.metadata.fromCache) {
          let mudou = false;
          snap.forEach(d => { if (this.aplicarRemoto(d.data(), d.id, null, true)) mudou = true; });
          localStorage.setItem(chaveTotal, '1');
          if (mudou) renderRemoto();
        }
      } catch (e) { console.warn('Histórico completo não obtido', e); }
    }
    const q = F.query(this.colDias(), F.where('data', '>=', this.corte));
    this.cancelarDias = F.onSnapshot(q, { includeMetadataChanges: true }, snap => {
      let mudou = false;
      // Alterações de outros utilizadores recebidas em direto (não na carga inicial nem da cache).
      const alteracoes = !this.primeiraSincronizacao && !snap.metadata.fromCache ? [] : null;
      const confirmado = !snap.metadata.hasPendingWrites && !snap.metadata.fromCache;
      snap.docChanges().forEach(ch => {
        if (ch.type === 'removed') return; // eliminações estão vedadas pelas regras
        if (this.aplicarRemoto(ch.doc.data(), ch.doc.id, alteracoes, confirmado)) mudou = true;
      });
      if (alteracoes && alteracoes.length) Notificacoes.registar(alteracoes);
      if (this.primeiraSincronizacao && !snap.metadata.fromCache) {
        this.primeiraSincronizacao = false;
        this.reconciliarTudo();
      }
      this.estado = !navigator.onLine ? 'sem-rede' : (snap.metadata.hasPendingWrites || this.filaEnvio.size || this.enviosEmCurso > 0 || pendentesLocais.size > 0) ? 'pendente' : snap.metadata.fromCache ? 'sem-rede' : 'sincronizado';
      if (this.estado === 'sincronizado') this.ultimaSinc = new Date();
      if (this.avisoRecusa) { this.estado = 'erro'; this.erro = this.avisoRecusa; }
      else if (this.estado !== 'erro') this.erro = '';
      if (mudou) renderRemoto(); else atualizarIndicadorNuvem();
    }, e => {
      this.cancelarDias = null;
      if (e.code === 'permission-denied' && this.acesso === 'autorizado') setTimeout(() => { if (this.acesso === 'autorizado' && !this.cancelarDias) this.ligarDias(); }, 3000);
      this.falha(e);
    });
  },

  // Obtém do servidor dias anteriores à janela de escuta (meses antigos consultados ou exportados).
  async garantirPeriodo(de, ate) {
    if (!this.ativo) return false;
    const corte = this.corte;
    if (de >= corte) return false;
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
    if (!meses.length) return false;
    const F = this.fb;
    try {
      const snap = await F.getDocs(F.query(this.colDias(), F.where('data', '>=', `${meses[0]}-01`), F.where('data', '<=', `${meses[meses.length - 1]}-31`)));
      let mudou = false;
      const confirmado = !snap.metadata.fromCache;
      snap.forEach(d => { if (this.aplicarRemoto(d.data(), d.id, null, confirmado)) mudou = true; });
      if (!snap.metadata.fromCache) {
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
    this.acesso = 'desconhecido'; this.config = null; this.estado = 'desligado'; this.erro = ''; this.avisoRecusa = '';
    this.remoto.clear(); this.buscados.clear(); this.tentativas.clear(); this.falhasDia.clear();
  },

  // Aplica um dia vindo do servidor, campo a campo (prevalece o carimbo mais recente).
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

  // Campos locais mais recentes do que o servidor. «semAutor» = feitos sem sessão autorizada.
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
    const propriosMap = new Map(); // chave -> { data, c, ts, v }
    const jaConfirmados = [];
    // 1. Alterações explicitamente marcadas como pendentes no armazenamento local (inclui >60 dias).
    for (const p of pendentesLocais.values()) {
      const rc = this.remoto.get(p.data) || {};
      if (rc[p.c] && rc[p.c].ts >= p.ts) { jaConfirmados.push(p); continue; }
      if (!p.por || p.por === this.email) propriosMap.set(p.chave, p);
    }
    if (jaConfirmados.length) limparPendentes(jaConfirmados);
    // 2. Campos na janela ativa (>= corte), onde this.remoto está garantidamente completo:
    //    protege edições feitas sem rede na v1.8.1 antes da atualização para a v1.9.0.
    const datasJanela = [...meta.keys()].filter(d => d >= corte);
    const { proprios, semAutor } = this.pendentes(datasJanela);
    proprios.forEach(p => {
      const ch = chavePendente(p.data, p.c);
      if (!propriosMap.has(ch)) {
        propriosMap.set(ch, p);
        marcarPendente(p.data, p.c, p.v, p.ts, this.email);
      }
    });
    // Também inclui alterações sem autor vindas de pendentesLocais (se houver).
    const semAutorMap = new Map(semAutor.map(p => [chavePendente(p.data, p.c), p]));
    for (const p of pendentesLocais.values()) {
      if (!p.por && !semAutorMap.has(p.chave)) semAutorMap.set(p.chave, p);
    }
    const listaSemAutor = [...semAutorMap.values()];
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
        render();
      }
    }
    this.enviarAgora();
  },

  // Agenda o envio de um campo; as teclas sucessivas são agrupadas e só o último valor segue.
  agendar(data, c, v, ts, imediato = false) {
    if (!this.ativo) return;
    if (!this.filaEnvio.has(data)) this.filaEnvio.set(data, {});
    this.filaEnvio.get(data)[c] = { v, ts, por: this.email };
    clearTimeout(this.temporizadorEnvio);
    if (!imediato) this.temporizadorEnvio = setTimeout(() => this.enviarAgora(), ATRASO_ENVIO);
    this.estado = navigator.onLine ? 'pendente' : 'sem-rede';
    atualizarIndicadorNuvem();
  },

  // Envia os lotes de forma sequencial por dia (evita colisões e contadores corrompidos).
  enviarAgora() {
    clearTimeout(this.temporizadorEnvio);
    if (!this.ativo) return Promise.resolve();
    if (this._envioAtual) {
      if (this.filaEnvio.size) this._reenviar = true;
      return this._envioAtual;
    }
    if (!this.filaEnvio.size) return Promise.resolve();
    this._envioAtual = (async () => {
      const F = this.fb;
      do {
        this._reenviar = false;
        const fila = [...this.filaEnvio.entries()];
        this.filaEnvio.clear();
        for (const [data, todos] of fila) {
          const entradas = Object.entries(todos);
          let diaOk = true;
          for (let i = 0; i < entradas.length; i += MAX_CAMPOS_ENVIO) {
            if (!this.ativo) { diaOk = false; break; }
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
              this.recusado(data, parte, e);
              break; // mantém os lotes seguintes pendentes até reconciliar este dia
            } finally {
              this.enviosEmCurso--;
            }
          }
          if (diaOk) {
            this.tentativas.delete(data);
            this.falhasDia.delete(data);
            if (this.avisoRecusa && !this.tentativas.size && !this.falhasDia.size && !pendentesLocais.size) {
              this.avisoRecusa = ''; this.erro = '';
            }
          }
        }
      } while (this._reenviar || this.filaEnvio.size);
      if (this.ativo) {
        if (this.avisoRecusa) { this.estado = 'erro'; this.erro = this.avisoRecusa; }
        else if (!navigator.onLine) this.estado = 'sem-rede';
        else if (pendentesLocais.size) this.estado = 'pendente';
        else { this.estado = 'sincronizado'; this.ultimaSinc = new Date(); }
        this.atualizarUI();
      }
    })().finally(() => { this._envioAtual = null; });
    return this._envioAtual;
  },

  // Uma escrita recusada (p. ex. alguém gravou entretanto um valor mais recente): reconcilia o dia.
  recusado(data, parte, e) {
    console.warn('Escrita recusada', data, e);
    const n = (this.tentativas.get(data) || 0) + 1;
    this.tentativas.set(data, n);
    if (e.code !== 'permission-denied') { this.falha(e); return; }
    if (n > 2) {
      // Aviso persistente (até um envio ser aceite ou reposto): a causa mais provável é o relógio adiantado.
      this.falhasDia.add(data);
      this.avisoRecusa = 'Algumas alterações deste dispositivo foram recusadas pelo servidor e não estão partilhadas. Confirme que a data e a hora do dispositivo estão certas (acerto automático) e volte a editar os valores ou reponha os valores do servidor em Definições.';
      this.erro = this.avisoRecusa; this.estado = 'erro';
      toast(this.erro, 8000); this.atualizarUI(); return;
    }
    setTimeout(async () => {
      if (!this.ativo) return;
      try {
        const F = this.fb;
        const snap = await F.getDocs(F.query(this.colDias(), F.where('data', '==', data)));
        const confirmado = !snap.metadata.fromCache;
        snap.forEach(d => { if (this.aplicarRemoto(d.data(), d.id, null, confirmado)) renderRemoto(); });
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

  // Reverte os dias com falha persistente para os valores atuais do servidor (desbloqueia relógio adiantado).
  async reporServidor() {
    if (!this.ativo) return;
    const dias = new Set([...this.falhasDia, ...[...pendentesLocais.values()].map(p => p.data)]);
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
        for (const p of [...pendentesLocais.values()].filter(x => x.data === data)) {
          if (rc[p.c]) {
            definirValorCampo(rec, p.c, rc[p.c].v);
            m.ts[p.c] = rc[p.c].ts; m.por[p.c] = rc[p.c].por;
          } else {
            definirValorCampo(rec, p.c, null);
            delete m.ts[p.c]; delete m.por[p.c];
          }
          pendentesLocais.delete(p.chave);
          if (BD.db) BD.apagar(p.chave, 'pendentes').catch(erroGravacao);
        }
        guardarMeta(data, m);
        gravarLocal(rec);
        this.tentativas.delete(data);
        this.falhasDia.delete(data);
      }
      this.avisoRecusa = ''; this.erro = '';
      this.estado = navigator.onLine ? 'sincronizado' : 'sem-rede';
      toast('Valores repostos a partir do registo partilhado');
      render();
    } catch (e) { this.falha(e); }
  },

  sincronizarAgora() {
    if (!this.ativo) return;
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
    // Na app instalada em iPhone/iPad, a janela de início de sessão abre num navegador interno;
    // se falhar, a alternativa é usar a app diretamente no Safari.
    const iosInstalada = plataforma().so === 'ios' && instalada();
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
    descarregarObsPendentes();
    if (this.ativo) {
      await Promise.race([this.enviarAgora(), new Promise(r => setTimeout(r, 4000))]);
    }
    this.desligar();
    await this.fb.signOut(this.auth);
    if (limpar) {
      try { await this.fb.terminate(this.db); await this.fb.clearIndexedDbPersistence(this.db); } catch (e) { console.warn(e); }
      await BD.limpar(); await BD.limpar('meta'); await BD.limpar('pendentes');
      dados.clear(); meta.clear(); pendentesLocais.clear();
      localStorage.removeItem('sincTotal');
      if (emailAntigo) localStorage.removeItem(`sincTotal:${emailAntigo}`);
      canal?.postMessage({ tipo: 'limpar' });
      toast('Sessão terminada e dados deste dispositivo apagados');
      setTimeout(() => location.reload(), 800);
    }
  },

  atualizarUI() { if (estado.tab === 'definicoes') renderRemoto(); else { atualizarIndicadorNuvem(); if (estado.tab === 'registo') atualizarResumo(); } },

  falha(e) {
    console.error(e);
    const msgs = {
      'auth/network-request-failed': 'Sem ligação à rede.',
      'auth/unauthorized-domain': 'Este endereço não está autorizado no projeto Firebase (Authentication → Definições → Domínios autorizados).',
      'auth/operation-not-allowed': 'O início de sessão com Google não está ativado no projeto Firebase.',
      'auth/too-many-requests': 'Demasiadas tentativas. Tente mais tarde.',
      'permission-denied': 'Acesso recusado pelas regras de segurança do Firestore.',
    };
    this.erro = msgs[e && e.code] || `Erro de sincronização${e && e.code ? ` (${e.code})` : ''}.`;
    if (e && e.code === 'permission-denied') this.estado = 'erro';
    toast(this.erro);
    this.atualizarUI();
  },
};
// Garante o envio ao sair da app ou ao mudar de separador.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { descarregarObsPendentes(); Sync.enviarAgora(); } });
window.addEventListener('pagehide', () => { descarregarObsPendentes(); Sync.enviarAgora(); });

/* Metadados por campo (carimbo da última edição, em ms, e autor), guardados localmente. */
const meta = new Map(); // data -> { ts: {campo: ms}, por: {campo: e-mail} }
function obterMeta(data) {
  const m = meta.get(data);
  return m ? { ts: { ...m.ts }, por: { ...m.por } } : { ts: {}, por: {} };
}
function guardarMeta(data, m) {
  meta.set(data, m);
  if (BD.db) BD.gravar({ data, ts: m.ts, por: m.por }, 'meta').then(() => canal?.postMessage({ tipo: 'dia', data })).catch(erroGravacao);
}
function valorCampo(rec, c) {
  const [, tipo, id] = CAMPO_RE.exec(c);
  const v = rec?.[tipo]?.[id];
  if (tipo === 'obs') return typeof v === 'string' && v.trim() ? v : null;
  return ehInteiro(v) ? v : null;
}
function definirValorCampo(rec, c, v) {
  const [, tipo, id] = CAMPO_RE.exec(c);
  rec[tipo] ||= {};
  if (v === null) delete rec[tipo][id]; else rec[tipo][id] = v;
}
function gravarLocal(rec) {
  if (registoVazio(rec)) {
    dados.delete(rec.data);
    if (BD.db) BD.apagar(rec.data).then(() => canal?.postMessage({ tipo: 'dia', data: rec.data })).catch(erroGravacao);
  } else {
    dados.set(rec.data, rec);
    if (BD.db) BD.gravar(rec).then(() => canal?.postMessage({ tipo: 'dia', data: rec.data })).catch(erroGravacao);
  }
}
// Registos anteriores à versão 1.2: cria metadados a partir da data de atualização do dia.
function migrarMeta() {
  for (const rec of dados.values()) {
    if (meta.has(rec.data)) continue;
    const ts = tsNum(rec.atualizado) || Date.now();
    const m = { ts: {}, por: {} };
    TODOS_CAMPOS.forEach(c => { if (valorCampo(rec, c) !== null) m.ts[c] = ts; });
    guardarMeta(rec.data, m);
  }
}

/* Vários separadores abertos no mesmo dispositivo: propaga as alterações locais. */
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('registo-altas-mi') : null;
if (canal) canal.onmessage = async ev => {
  if (ev.data && ev.data.tipo === 'limpar') {
    dados.clear(); meta.clear(); pendentesLocais.clear();
    renderRemoto();
    return;
  }
  const data = ev.data && ev.data.data;
  if (!data || !BD.db) return;
  const [rec, m] = await Promise.all([BD._tx('readonly', st => st.get(data)), BD._tx('readonly', st => st.get(data), 'meta')]);
  if (rec) dados.set(data, rec); else dados.delete(data);
  if (m) meta.set(data, { ts: m.ts || {}, por: m.por || {} });
  renderRemoto();
};

// Ao regressar à app, volta a verificar o acesso de uma conta que não o tinha.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Sync.user && Sync.acesso === 'sem-acesso') { Sync.desligarConfig(); Sync.verificarAcesso(); }
});
window.addEventListener('offline', () => { if (Sync.ativo) { Sync.estado = 'sem-rede'; atualizarIndicadorNuvem(); } });
window.addEventListener('online', () => { if (Sync.ativo && Sync.estado === 'sem-rede') { Sync.estado = 'pendente'; atualizarIndicadorNuvem(); } });

const ROTULOS_SYNC = {
  'desligado': ['Sem sessão iniciada', 'off'],
  'a-ligar': ['A ligar…', 'pend'],
  'sincronizado': ['Sincronizado', 'ok'],
  'pendente': ['A enviar alterações…', 'pend'],
  'sem-rede': ['Sem rede · as alterações serão enviadas quando houver ligação', 'off'],
  'erro': ['Erro de sincronização', 'erro'],
  'sem-acesso': ['Conta sem acesso', 'erro'],
};
function chaveEstadoSync() {
  if (!Sync.user) return 'desligado';
  if (Sync.acesso === 'sem-acesso' || Sync.acesso === 'sem-config') return 'sem-acesso';
  return Sync.estado;
}

// Nome do utilizador com sessão iniciada, no cabeçalho (à esquerda do botão claro/escuro).
function atualizarNomeCabecalho() {
  const el = document.getElementById('nomeUtilizador');
  if (!el) return;
  const nome = Sync.user ? Sync.nomeProprio : '';
  el.hidden = !nome;
  el.textContent = nome;
  el.title = Sync.user ? `Sessão iniciada: ${nome}${nome !== Sync.email ? ` (${Sync.email})` : ''}` : '';
}

function atualizarIndicadorNuvem() {
  atualizarNomeCabecalho();
  const b = document.getElementById('btnNuvem');
  if (!b) return;
  b.hidden = !Sync.disponivel;
  if (!Sync.disponivel) return;
  const [rot, cls] = ROTULOS_SYNC[chaveEstadoSync()];
  b.className = `btn-nuvem ${cls}`;
  b.title = rot;
  b.setAttribute('aria-label', `Sincronização: ${rot}`);
  const el = document.getElementById('estadoSync');
  if (el) { el.textContent = rot; el.parentElement.className = `estado-sync ${cls}`; }
}

// Nome a apresentar para um e-mail (autoria de alterações, listas): o nome definido, senão o e-mail.
function nomeDe(email) {
  const e = String(email || '').toLowerCase();
  return limparNome(Sync.nomes[e]) || e;
}

function listaEmails(lista, rotulo) {
  const itens = Sync.config?.[lista] || [];
  return `<div class="lista-acesso">
    <h3>${rotulo}</h3>
    ${itens.length ? `<ul>${itens.map(e => {
      const nome = limparNome(Sync.nomes[String(e).toLowerCase()]);
      return `<li><span class="ua"><span class="ua-nome ${nome ? '' : 'sem'}">${nome ? esc(nome) : 'Sem nome'}</span><span class="ua-email">${esc(e)}</span></span>
        <span class="ua-acoes"><button class="link" data-editar-nome="${esc(e)}" aria-label="Alterar o nome de ${esc(e)}">Nome</button>${lista === 'admins' && itens.length === 1 ? '' : `<button class="link perigo-link" data-remover="${lista}" data-email="${esc(e)}" aria-label="Retirar ${esc(e)}">Retirar</button>`}</span></li>`;
    }).join('')}</ul>` : '<p class="info">Nenhum.</p>'}
    <form class="linha-add" data-form="add-${lista}" autocomplete="off">
      <input type="text" name="nome" maxlength="${MAX_NOME}" placeholder="Nome (p. ex. Dr. Luís Pinheiro)" aria-label="Nome do utilizador a adicionar">
      <input type="email" name="email" placeholder="nome@gmail.com" required aria-label="E-mail a adicionar">
      <button class="btn sec pequeno" type="submit">Adicionar</button>
    </form></div>`;
}

async function editarNome(email) {
  email = String(email).toLowerCase();
  const proprio = email === Sync.email;
  const atual = limparNome(Sync.nomes[email]) || '';
  const ok = await confirmar({
    titulo: proprio ? 'O meu nome' : 'Nome do utilizador',
    texto: `${proprio ? 'Nome apresentado no cabeçalho e na autoria das suas alterações' : `Nome de ${email}, apresentado no cabeçalho e na autoria das alterações`}. Deixe vazio para usar ${proprio ? 'o nome da conta Google' : 'o e-mail'}.`,
    html: `<label class="campo" style="margin:4px 0 16px">Nome<input type="text" id="nomeNovo" maxlength="${MAX_NOME}" value="${esc(atual)}" autocomplete="name"></label>`,
    ok: 'Guardar',
  });
  if (!ok) return;
  const novo = limparNome(confirmar.campos.nomeNovo || '');
  if ((novo || '') === atual) return;
  Sync.definirNome(email, novo);
}

function blocoSincronizacao() {
  if (!Sync.disponivel) return '';
  const [rot, cls] = ROTULOS_SYNC[chaveEstadoSync()];
  const erro = Sync.erro ? `<div class="aviso">${esc(Sync.erro)}</div>` : '';
  const quem = Sync.user ? `<p class="info" style="margin-top:0">Sessão iniciada como <b>${esc(Sync.nomeProprio || 'utilizador')}</b>${Sync.nomeProprio !== Sync.email ? ` (${esc(Sync.email)})` : ''}.${Sync.acesso === 'autorizado' ? ` <button class="link" data-editar-nome="${esc(Sync.email)}">Alterar o meu nome</button>` : ''}</p>` : '';
  const sair = '<div class="botoes-linha"><button class="btn sec" data-acao="sync-sair">Terminar sessão</button></div>';
  let corpo;
  if (!Sync.pronto) corpo = '<p class="info">A preparar a sincronização…</p>';
  else if (!Sync.user) {
    corpo = `<p class="info" style="margin-top:0">Inicie sessão com uma conta Google autorizada para partilhar o registo do Serviço com os restantes utilizadores e aceder-lhe a partir de qualquer dispositivo. Sem sessão, os dados ficam apenas neste dispositivo.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-google">Entrar com Google</button></div>`;
  } else if (Sync.acesso === 'desconhecido') {
    corpo = `${quem}<p class="info">A verificar o acesso…</p>${erro}`;
  } else if (Sync.acesso === 'sem-config') {
    corpo = `${quem}<p class="info">O acesso partilhado ainda não foi configurado. Se é o responsável pelo registo, torne-se administrador: poderá depois autorizar as contas Google dos restantes utilizadores.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-admin">Tornar-me administrador</button></div>${sair}`;
  } else if (Sync.acesso === 'sem-acesso') {
    corpo = `${quem}<div class="aviso">Esta conta não está autorizada a aceder ao registo partilhado. Peça ao administrador que adicione o e-mail ${esc(Sync.email)}.</div>
      <div class="botoes-linha"><button class="btn" data-acao="sync-verificar">Verificar novamente</button></div>${sair}`;
  } else {
    const nPend = pendentesLocais.size;
    const botoesDiag = (nPend || Sync.falhasDia.size)
      ? `<div class="botoes-linha">${nPend ? `<button class="btn sec pequeno" data-acao="sync-agora">Sincronizar agora (${nPend})</button>` : ''}${Sync.falhasDia.size ? '<button class="btn perigo pequeno" data-acao="sync-repor-servidor">Repor valores do servidor</button>' : ''}</div>`
      : '';
    const notaPend = nPend ? `<p class="info">${pl(nPend, 'alteração pendente', 'alterações pendentes')} de envio neste dispositivo.</p>` : '';
    corpo = `${quem}<p class="info">O registo é partilhado pelas contas autorizadas. Em cada enfermaria e em cada total de área prevalece a edição mais recente.</p>
      <p class="estado-sync ${cls}"><i></i><span id="estadoSync">${rot}</span>${Sync.ultimaSinc ? ` <small>· ${Sync.ultimaSinc.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</small>` : ''}</p>
      ${notaPend}${erro}${botoesDiag}${sair}`;
    if (Sync.admin) {
      corpo += `<div class="admin-acesso"><h3 class="tit" style="margin-top:14px">Gestão de acessos</h3>
        <p class="info" style="margin-top:0">Apenas as contas destas listas podem ver e preencher o registo. Os administradores podem também gerir as listas e os nomes. Cada utilizador pode alterar o próprio nome.</p>
        ${listaEmails('emails', 'Utilizadores autorizados')}
        ${listaEmails('admins', 'Administradores')}</div>`;
    }
  }
  return `<h2 class="tit-seccao" id="seccaoSync">Conta e sincronização</h2><section class="cartao">${corpo}</section>`;
}

/* ---------- Renderização ---------- */
const app = document.getElementById('app');
let renderPendente = false;
// Identificador estável de um campo, para lhe devolver o foco depois de renderizar.
function chaveFoco(el) {
  if (!el || el === document.body) return null;
  for (const at of ['data-campo', 'data-exp']) if (el.hasAttribute(at)) return `${el.tagName.toLowerCase()}[${at}="${el.getAttribute(at)}"]`;
  return el.id ? `#${CSS.escape(el.id)}` : null;
}
function render(manterScroll = true) {
  renderPendente = false;
  const y = window.scrollY;
  const ativo = document.activeElement;
  const foco = ativo && app.contains(ativo) ? chaveFoco(ativo) : null;
  const sel = foco && ativo.matches('input[type="text"],input:not([type])') ? [ativo.selectionStart, ativo.selectionEnd] : null;
  const valorEmCurso = foco && ativo.matches('input:not([type="checkbox"]):not([data-campo])') ? ativo.value : null;
  document.querySelectorAll('.nav [data-tab]').forEach(b => {
    const ativo = b.dataset.tab === estado.tab;
    b.classList.toggle('ativo', ativo);
    if (ativo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  app.innerHTML = (estado.tab === 'registo' ? vistaRegisto() : estado.tab === 'totais' ? vistaTotais() : estado.tab === 'definicoes' ? vistaDefinicoes() : vistaExportar())
    + `<footer class="copyright">${COPYRIGHT}</footer>`;
  // Botões de alternância (filtros e opções): estado anunciado aos leitores de ecrã.
  app.querySelectorAll('.chip, .segmentado button').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('ativo')));
  if (estado.tab === 'registo') atualizarResumo();
  atualizarIndicadorNuvem();
  window.scrollTo(0, manterScroll ? y : 0);
  atualizarDataFixa();
  if (foco) {
    const el = app.querySelector(foco);
    if (el) {
      if (valorEmCurso !== null) el.value = valorEmCurso;
      el.focus({ preventScroll: true });
      if (sel) try { el.setSelectionRange(...sel); } catch { /* tipo sem seleção */ }
    }
  }
}
// Atualiza no local os campos do dia visível (sem reconstruir a página nem tirar o foco).
function atualizarCamposNoLocal() {
  const rec = dados.get(estado.data);
  app.querySelectorAll('input[data-campo]').forEach(inp => {
    if (inp === document.activeElement) return;
    const [tipo, id] = inp.dataset.campo.split(':');
    inp.value = valorCampo(rec, `${tipo}_${id}`) ?? '';
  });
  atualizarResumo();
}
// Atualizações vindas de outro dispositivo: adia a renderização enquanto se escreve num campo.
function renderRemoto() {
  if (document.activeElement && document.activeElement.matches('input')) {
    renderPendente = true;
    if (estado.tab === 'registo') atualizarCamposNoLocal();
    return;
  }
  if (document.getElementById('modal').open) { renderPendente = true; return; }
  render();
}
document.addEventListener('focusout', () => { setTimeout(() => { if (renderPendente && !(document.activeElement && document.activeElement.matches('input'))) render(); }, 50); });

/* ---------- Eventos ---------- */
document.addEventListener('click', async e => {
  const nm = e.target.closest('[data-editar-nome]');
  if (nm) { editarNome(nm.dataset.editarNome); return; }
  const rem = e.target.closest('[data-remover]');
  if (rem) {
    if (await confirmar({ titulo: 'Retirar acesso', texto: `A conta ${rem.dataset.email} deixa de poder aceder ao registo partilhado.`, ok: 'Retirar', perigo: true }))
      Sync.alterarLista(rem.dataset.remover, rem.dataset.email, false);
    return;
  }
  const des = e.target.closest('[data-desenrolar]');
  if (des) {
    const id = des.dataset.desenrolar;
    const sec = des.closest('.area');
    const abrir = !estado.areasAbertas.has(id);
    abrir ? estado.areasAbertas.add(id) : estado.areasAbertas.delete(id);
    sec.classList.toggle('aberta', abrir);
    sec.querySelector('.area-corpo').hidden = !abrir;
    des.querySelector('[aria-expanded]').setAttribute('aria-expanded', abrir);
    return;
  }
  const el = e.target.closest('[data-paleta-opcao],[data-tema-opcao],[data-toggle-ind],[data-tab],[data-acao],[data-dia],[data-passo],[data-seg],[data-atalho],[data-toggle-area],[data-toggle-enf],[data-exportar],[data-acao-exp]');
  if (!el || el.closest('#modal')) return;

  if (el.dataset.tab) { estado.tab = el.dataset.tab; render(false); return; }
  if (el.dataset.dia) {
    irPara(el.dataset.dia);
    if (el.tagName === 'TR' || el.tagName === 'LI') { estado.vistaTotais = 'dia'; render(false); }
    return;
  }
  if (el.dataset.passo) {
    if (!(await podeEditar())) return;
    const inp = el.parentElement.querySelector('input');
    const atual = inp.value === '' ? null : parseInt(inp.value, 10);
    const passo = +el.dataset.passo;
    const novo = atual === null ? (passo > 0 ? 1 : 0) : Math.min(999, Math.max(0, atual + passo));
    inp.value = novo;
    definirCampo(el.dataset.campo, String(novo));
    if (navigator.vibrate) navigator.vibrate(8);
    return;
  }
  if (el.dataset.seg) {
    estado.vistaTotais = el.dataset.seg; render();
    if (el.dataset.seg === 'mes') garantirMes(estado.mesCal);
    if (el.dataset.seg === 'semana') garantirSemana(estado.data);
    return;
  }
  if (el.dataset.atalho) { const [, de, ate] = atalhosPeriodo()[+el.dataset.atalho]; estado.exp.de = de; estado.exp.ate = ate; render(); return; }
  if (el.dataset.toggleArea) {
    const a = AREA_POR_ID[el.dataset.toggleArea];
    const f = estado.exp;
    if (f.areas.has(a.id)) { f.areas.delete(a.id); a.enf.forEach(([id]) => f.enf.delete(id)); }
    else { f.areas.add(a.id); a.enf.forEach(([id]) => f.enf.add(id)); }
    render(); return;
  }
  if (el.dataset.paletaOpcao) { definirPaleta(el.dataset.paletaOpcao); return; }
  if (el.dataset.temaOpcao) { definirTema(el.dataset.temaOpcao); return; }
  if (el.dataset.toggleInd) { const k = el.dataset.toggleInd; estado.exp.ind.has(k) ? estado.exp.ind.delete(k) : estado.exp.ind.add(k); render(); return; }
  if (el.dataset.toggleEnf) { const f = estado.exp; const id = el.dataset.toggleEnf; f.enf.has(id) ? f.enf.delete(id) : f.enf.add(id); render(); return; }
  if (el.dataset.exportar) { exportar(el.dataset.exportar); return; }
  if (el.dataset.acaoExp) { estado.exp.acao = el.dataset.acaoExp; render(); return; }

  switch (el.dataset.acao) {
    case 'dia-ant': irPara(somaDias(estado.data, -1)); break;
    case 'sem-ant': case 'sem-seg':
      irPara(somaDias(estado.data, el.dataset.acao === 'sem-ant' ? -7 : 7));
      garantirSemana(estado.data); break;
    case 'dia-seg': irPara(somaDias(estado.data, 1)); break;
    case 'hoje': irPara(hojeIso()); break;
    case 'toggle-cal': estado.calAberto = !estado.calAberto; render(); break;
    case 'mes-ant': case 'mes-seg': {
      const d = new Date(estado.mesCal.ano, estado.mesCal.mes + (el.dataset.acao === 'mes-ant' ? -1 : 1), 1);
      estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
      render(); garantirMes(estado.mesCal); break;
    }
    case 'desenrolar-todas':
      if (estado.areasAbertas.size === AREAS.length) estado.areasAbertas.clear(); else AREAS.forEach(a => estado.areasAbertas.add(a.id));
      render(); break;
    case 'sem-altas': {
      if (!(await podeEditar())) break;
      const rec = dados.get(estado.data);
      const temValores = rec && PROPS.some(p => Object.values(rec[p] || {}).some(v => v !== null && v !== undefined));
      if (temValores && !(await confirmar({ titulo: 'Dia sem altas', texto: `Já existem valores ou totais manuais registados em ${fmtLonga(estado.data)}. Pretende substituí-los por 0 em todas as enfermarias e nos três indicadores (Altas, Altas retidas, Fora de área)? Os totais manuais das áreas são removidos.${Sync.ativo ? ' A alteração aplica-se ao registo partilhado, para todos os utilizadores.' : ''}`, ok: 'Substituir' }))) break;
      editar(estado.data, r => { PROPS_ENF.forEach(p => { r[p] = {}; ORDEM_ENF.forEach(id => { r[p][id] = 0; }); }); PROPS_AREA.forEach(p => { r[p] = {}; }); });
      estado.manualAberto.clear();
      render(); break;
    }
    case 'limpar-dia': {
      descarregarObsPendentes();
      if (!dados.has(estado.data)) { toast('Este dia não tem registo'); break; }
      if (await confirmar({ titulo: 'Apagar registo do dia', texto: `Serão apagados todos os valores de ${fmtLonga(estado.data)}.${Sync.ativo ? ' O registo partilhado é alterado para todos os utilizadores; os valores anteriores ficam no histórico de alterações.' : ''}`, ok: 'Apagar', perigo: true })) {
        editar(estado.data, r => { PROPS_REC.forEach(p => { r[p] = {}; }); });
        estado.manualAberto.clear();
        render();
      }
      break;
    }
    case 'historico-dia': {
      let itens;
      try { itens = await Sync.historico(estado.data); }
      catch (e) { toast('Não foi possível obter o histórico (sem rede?)'); break; }
      const hora = ts => new Date(ts).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const corpo = itens.length
        ? `<table class="hist"><thead><tr><th>Quando</th><th>Campo</th><th>Valor</th><th>Por</th></tr></thead><tbody>${itens.slice(0, 200).map(h => `<tr><td>${esc(hora(h.ts))}</td><td>${esc(rotuloCampo(h.campo))}</td><td class="n">${h.v === null ? 'apagado' : esc(String(h.v))}</td><td>${esc(h.por ? (limparNome(Sync.nomes[String(h.por).toLowerCase()]) || String(h.por).split('@')[0]) : '')}</td></tr>`).join('')}</tbody></table>${itens.length > 200 ? '<p>Mostram-se as 200 alterações mais recentes.</p>' : ''}`
        : '<p>Não há alterações registadas no histórico para este dia (o histórico existe desde a versão 1.5.0).</p>';
      await confirmar({ titulo: `Histórico de ${fmtLonga(estado.data)}`, html: corpo, soFechar: true });
      break;
    }
    case 'areas-todas': AREAS.forEach(a => estado.exp.areas.add(a.id)); ORDEM_ENF.forEach(id => estado.exp.enf.add(id)); render(); break;
    case 'enf-todas': AREAS.filter(a => estado.exp.areas.has(a.id)).forEach(a => a.enf.forEach(([id]) => estado.exp.enf.add(id))); render(); break;
    case 'enf-nenhuma': estado.exp.enf.clear(); render(); break;
    case 'backup-exp': exportarCopia(); break;
    case 'instalar': instalar(); break;
    case 'sync-google': Sync.entrarGoogle(); break;
    case 'sync-agora': Sync.sincronizarAgora(); break;
    case 'sync-repor-servidor':
      if (await confirmar({ titulo: 'Repor valores do servidor', texto: 'Os valores deste dispositivo que foram recusados pelo servidor serão substituídos pelos valores atuais do registo partilhado.', ok: 'Repor', perigo: true })) {
        await Sync.reporServidor();
      }
      break;
    case 'sync-sair':
      if (await confirmar({ titulo: 'Terminar sessão', texto: 'Os registos deixam de ser sincronizados até voltar a iniciar sessão.', html: '<label class="interruptor" style="margin:4px 0 16px"><input type="checkbox" id="limparAoSair"><span class="pista"></span><span>Apagar também os dados guardados neste dispositivo (recomendado em computadores partilhados)</span></label>', ok: 'Terminar sessão' })) {
        Sync.sair(confirmar.campos.limparAoSair === true);
      }
      break;
    case 'sync-admin': Sync.tornarAdmin(); break;
    case 'sync-verificar': Sync.desligarConfig(); Sync.verificarAcesso(); Sync.atualizarUI(); break;
    case 'apagar-tudo': {
      if (await confirmar({ titulo: 'Apagar todos os dados', texto: `Serão eliminados definitivamente ${dados.size} dias de registos deste dispositivo. Recomenda-se exportar antes uma cópia de segurança.`, ok: 'Apagar tudo', perigo: true })) {
        await BD.limpar(); await BD.limpar('meta'); await BD.limpar('pendentes');
        dados.clear(); meta.clear(); pendentesLocais.clear();
        canal?.postMessage({ tipo: 'limpar' });
        toast('Todos os dados foram apagados'); render();
      }
      break;
    }
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (!el.matches('input[data-campo]')) return;
  const [tipo, id] = el.dataset.campo.split(':');
  if (tipo !== 'obs' && el.validity && el.validity.badInput) return;
  if (tipo !== 'obs' && el.value !== '') {
    const n = parseInt(el.value, 10);
    if (!isNaN(n) && n > 999) el.value = '999';
  }
  if (estado.data > hoje && !estado.futuroOk.has(estado.data)) {
    const tentado = el.value;
    el.value = valorCampo(dados.get(estado.data), `${tipo}_${id}`) ?? '';
    podeEditar().then(ok => { if (ok) { el.value = tentado; definirCampo(el.dataset.campo, tentado); el.focus(); } });
    return;
  }
  definirCampo(el.dataset.campo, el.value);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches('input[data-campo]')) {
    // normaliza a apresentação (p. ex. valores negativos ou decimais; espaços nas observações)
    const [tipo, id] = el.dataset.campo.split(':');
    if (tipo === 'obs') {
      if (descarregarObs(id)) toast('Guardado');
      else {
        const antes = valorCampo(dados.get(estado.data), `obs_${id}`);
        const v = limparObs(el.value);
        if (v !== antes) { editarObsFinal(estado.data, id, v); toast('Guardado'); }
      }
      atualizarResumo();
    }
    el.value = valorCampo(dados.get(estado.data), `${tipo}_${id}`) ?? '';
    Sync.enviarAgora(); // o campo foi concluído: envia já, sem esperar pelo atraso de agrupamento
  } else if (el.matches('[data-manual-toggle]')) {
    const id = el.dataset.manualToggle;
    const linha = document.querySelector(`[data-manual-linha="${id}"]`);
    if (el.checked) {
      estado.manualAberto.add(id);
      linha.hidden = false;
      linha.querySelector('input').focus();
    } else {
      estado.manualAberto.delete(id);
      linha.hidden = true;
      linha.querySelectorAll('input').forEach(i => { i.value = ''; });
      if (temManual(dados.get(estado.data), AREA_POR_ID[id])) {
        editar(estado.data, r => { PROPS_AREA.forEach(p => { delete r[p][id]; }); });
        atualizarResumo();
      }
    }
  } else if (el.matches('[data-exp="de"],[data-exp="ate"]')) {
    if (el.value) { estado.exp[el.dataset.exp] = el.value; render(); }
  } else if (el.matches('[data-exp="vazios"]')) {
    estado.exp.vazios = el.checked; render();
  } else if (el.matches('[data-exp="excluirIncompletos"]')) {
    estado.exp.excluirIncompletos = el.checked; render();
  } else if (el.matches('[data-notif="app"]')) {
    localStorage.setItem('notifApp', el.checked ? '1' : '0');
  } else if (el.matches('[data-notif="sistema"]')) {
    Notificacoes.ativarSistema(el.checked);
  } else if (el.matches('[data-ficheiro="backup"]')) {
    const file = el.files[0]; el.value = '';
    if (file) importarCopia(file);
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('input[data-campo]')) {
    e.preventDefault();
    const todos = [...document.querySelectorAll('input[data-campo]')].filter(i => i.offsetParent !== null);
    const i = todos.indexOf(e.target);
    if (todos[i + 1]) todos[i + 1].focus(); else e.target.blur();
  } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-dia], li[data-dia]')) {
    e.preventDefault();
    irPara(e.target.dataset.dia);
    estado.vistaTotais = 'dia';
    render(false);
  }
});

document.addEventListener('submit', e => {
  const add = /^add-(emails|admins)$/.exec(e.target.dataset.form || '');
  if (add) {
    e.preventDefault();
    const fd = new FormData(e.target);
    Sync.alterarLista(add[1], String(fd.get('email') || ''), true, String(fd.get('nome') || ''));
    return;
  }
  if (e.target.dataset.form === 'data-manual') {
    e.preventDefault();
    const inp = document.getElementById('dataTexto');
    const d = lerDataTexto(inp.value);
    if (!d) { toast('Data inválida. Use o formato dd/mm/aaaa'); inp.focus(); return; }
    inp.blur();
    irPara(d);
  }
});

/* ---------- Tema claro / escuro ---------- */
const SVG_SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const SVG_LUA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
const mqEscuro = matchMedia('(prefers-color-scheme: dark)');
function preferenciaTema() { return localStorage.getItem('tema') || 'auto'; }
function preferenciaPaleta() { return localStorage.getItem('paleta') || 'petroleo'; }
function definirPaleta(p) { localStorage.setItem('paleta', p); aplicarTema(); if (estado.tab === 'definicoes') render(); }
function aplicarTema() {
  const t = preferenciaTema();
  const escuro = t === 'escuro' || (t === 'auto' && mqEscuro.matches);
  const cinzento = preferenciaPaleta() === 'cinzento';
  document.documentElement.setAttribute('data-tema', escuro ? 'escuro' : 'claro');
  document.documentElement.setAttribute('data-paleta', cinzento ? 'cinzento' : 'petroleo');
  document.querySelector('meta[name="theme-color"]').setAttribute('content', cinzento ? (escuro ? '#26282b' : '#2f343b') : (escuro ? '#0b2a31' : '#0b4f5c'));
  const b = document.getElementById('btnTema');
  b.innerHTML = escuro ? SVG_SOL : SVG_LUA;
  b.title = escuro ? 'Mudar para tema claro' : 'Mudar para tema escuro';
}
function definirTema(t) { localStorage.setItem('tema', t); aplicarTema(); if (estado.tab === 'definicoes') render(); }
mqEscuro.addEventListener('change', aplicarTema);
document.getElementById('btnTema').addEventListener('click', () => {
  definirTema(document.documentElement.getAttribute('data-tema') === 'escuro' ? 'claro' : 'escuro');
});
aplicarTema();

/* ---------- Instalação (PWA) em Windows, macOS, Android e iOS ---------- */
let pedidoInstalacao = null;
const instalada = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true;
function plataforma() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const nav = /Edg|EdgiOS|EdgA/.test(ua) ? 'edge' : /CriOS|Chrome|Chromium/.test(ua) ? 'chrome' : /FxiOS|Firefox/.test(ua) ? 'firefox' : /Safari/.test(ua) ? 'safari' : 'outro';
  const so = ios ? 'ios' : /Android/.test(ua) ? 'android' : /Macintosh|Mac OS X/.test(ua) ? 'macos' : /Windows/.test(ua) ? 'windows' : 'outro';
  return { so, nav };
}
// Passos de instalação adequados ao sistema e ao navegador em uso.
function passosInstalacao() {
  const { so, nav } = plataforma();
  const T = t => `<span class="tecla">${t}</span>`;
  if (so === 'ios') return {
    titulo: 'iPhone / iPad',
    passos: nav === 'safari' || nav === 'outro'
      ? [`Toque em ${T('Partilhar')} (o quadrado com a seta, na barra do Safari).`, `Escolha ${T('Adicionar ao ecrã principal')} e confirme em ${T('Adicionar')}.`, 'Abra a app a partir do ícone «Altas MI».']
      : [`Toque em ${T('Partilhar')} (na barra de endereço ou no menu ⋯ do navegador).`, `Escolha ${T('Adicionar ao ecrã principal')}. Se a opção não aparecer, abra este endereço no Safari.`, 'Abra a app a partir do ícone «Altas MI».'],
  };
  if (so === 'android') return {
    titulo: 'Android',
    passos: nav === 'firefox'
      ? [`No menu ${T('⋮')}, escolha ${T('Instalar')} ou ${T('Adicionar ao ecrã principal')}.`]
      : [`Toque em ${T('Instalar')} no cabeçalho da app ou, no menu ${T('⋮')} do Chrome, em ${T('Instalar aplicação')} / ${T('Adicionar ao ecrã principal')}.`, 'Abra a app a partir do ícone «Altas MI».'],
  };
  if (so === 'macos' && nav === 'safari') return {
    titulo: 'Mac (Safari)',
    passos: [`No menu ${T('Ficheiro')}, escolha ${T('Adicionar à Dock…')} (macOS Sonoma 14 ou posterior).`, 'A app passa a abrir a partir da Dock e do Launchpad, numa janela própria.'],
  };
  if (nav === 'firefox') return {
    titulo: so === 'macos' ? 'Mac (Firefox)' : 'Computador (Firefox)',
    passos: ['O Firefox para computador pode não permitir instalar aplicações web.', `Abra este endereço no ${so === 'macos' ? 'Safari, Chrome ou Edge' : 'Chrome ou Edge'} e siga as instruções que aí surgem. Pode também usar a app no Firefox, sem a instalar.`],
  };
  return {
    titulo: so === 'macos' ? 'Mac (Chrome / Edge)' : so === 'windows' ? 'Windows (Chrome / Edge)' : 'Computador',
    passos: [`Clique em ${T('Instalar')} no cabeçalho da app ou no ícone de instalação à direita da barra de endereço.`, `Em alternativa, no menu do navegador: ${nav === 'edge' ? `${T('Aplicações')} → ${T('Instalar este site como uma aplicação')}` : `${T('Transmitir, guardar e partilhar')} → ${T('Instalar página como app')}`}.`, `A app abre numa janela própria e fica disponível no menu ${so === 'macos' ? 'Aplicações / Launchpad' : 'Iniciar'}.`],
  };
}
function blocoInstalar() {
  if (instalada()) return '';
  const p = passosInstalacao();
  return `<h2 class="tit-seccao">Instalar a aplicação</h2>
    <section class="cartao instalar">
      <p class="info" style="margin-top:0">Instalada, a app abre a partir de um ícone próprio, numa janela sem barras do navegador, e funciona sem rede. Disponível em Windows, macOS, Android, iPhone e iPad.</p>
      <h3 class="inst-tit">${esc(p.titulo)}</h3>
      <ol class="inst-passos">${p.passos.map(x => `<li>${x}</li>`).join('')}</ol>
      ${pedidoInstalacao ? '<button class="btn" data-acao="instalar">Instalar agora</button>' : ''}
    </section>`;
}
async function instalar() {
  if (pedidoInstalacao) {
    pedidoInstalacao.prompt();
    await pedidoInstalacao.userChoice;
    pedidoInstalacao = null;
    atualizarBotaoInstalar();
    return;
  }
  const p = passosInstalacao();
  await confirmar({ titulo: `Instalar a aplicação · ${p.titulo}`, html: `<ol class="inst-passos">${p.passos.map(x => `<li>${x}</li>`).join('')}</ol>`, soFechar: true });
}
// O botão «Instalar» do cabeçalho aparece em todas as plataformas enquanto a app não estiver instalada
// (nos navegadores sem instalação direta, mostra as instruções).
function atualizarBotaoInstalar() {
  const { so, nav } = plataforma();
  const semInstalacao = nav === 'firefox' && so !== 'android';
  document.getElementById('btnInstalar').hidden = instalada() || (semInstalacao && !pedidoInstalacao);
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  pedidoInstalacao = e;
  atualizarBotaoInstalar();
  if (estado.tab === 'definicoes') renderRemoto();
});
window.addEventListener('appinstalled', () => { pedidoInstalacao = null; atualizarBotaoInstalar(); toast('Aplicação instalada'); });
document.getElementById('btnNuvem').addEventListener('click', () => {
  estado.tab = 'definicoes'; render(false);
  const el = document.getElementById('seccaoSync');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.getElementById('btnInstalar').addEventListener('click', instalar);
atualizarBotaoInstalar();

/* ---------- Arranque ---------- */
(async function iniciar() {
  try {
    await BD.abrir();
    (await BD.todos()).forEach(r => dados.set(r.data, r));
    (await BD.todos('meta')).forEach(r => {
      const ts = {};
      Object.entries(r.ts || {}).forEach(([c, t]) => { ts[c] = tsNum(t); verTs(ts[c]); });
      meta.set(r.data, { ts, por: r.por || {} });
    });
    (await BD.todos('pendentes')).forEach(p => { if (p && p.chave) pendentesLocais.set(p.chave, p); });
    migrarMeta();
  } catch (e) {
    console.error(e);
    app.innerHTML = '<section class="cartao vazio"><p>Não foi possível abrir o armazenamento local deste navegador.</p></section>';
    return;
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const diaPedido = new URLSearchParams(location.search).get('dia');
  const uiSalva = (() => { try { const raw = sessionStorage.getItem('registo-altas-ui'); sessionStorage.removeItem('registo-altas-ui'); return raw ? JSON.parse(raw) : null; } catch { return null; } })();
  if (diaPedido && lerDataTexto(diaPedido) === diaPedido) {
    estado.data = diaPedido; estado.mesCal = { ano: deIso(diaPedido).getFullYear(), mes: deIso(diaPedido).getMonth() };
    history.replaceState(null, '', location.pathname);
  } else if (uiSalva && typeof uiSalva === 'object') {
    if (['registo', 'totais', 'exportar', 'definicoes'].includes(uiSalva.tab)) estado.tab = uiSalva.tab;
    if (typeof uiSalva.data === 'string' && lerDataTexto(uiSalva.data) === uiSalva.data) estado.data = uiSalva.data;
    if (['dia', 'semana', 'mes'].includes(uiSalva.vistaTotais)) estado.vistaTotais = uiSalva.vistaTotais;
    if (uiSalva.mesCal && Number.isInteger(uiSalva.mesCal.ano) && Number.isInteger(uiSalva.mesCal.mes)) estado.mesCal = uiSalva.mesCal;
    if (typeof uiSalva.calAberto === 'boolean') estado.calAberto = uiSalva.calAberto;
    if (Array.isArray(uiSalva.areasAbertas)) uiSalva.areasAbertas.forEach(id => { if (AREA_POR_ID[id]) estado.areasAbertas.add(id); });
  }
  render(false);
  Sync.iniciar();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // Quando uma nova versão fica ativa, recarrega a página uma vez para a aplicar.
    const tinhaControlador = !!navigator.serviceWorker.controller;
    let recarregado = false;
    // Só recarrega num momento seguro: sem diálogo aberto, sem campo em edição e sem envios pendentes.
    const seguro = () => !document.getElementById('modal').open
      && !(document.activeElement && document.activeElement.matches('input'))
      && !Sync.filaEnvio.size
      && Sync.enviosEmCurso === 0
      && !obsPendentes.size;
    const guardarUi = () => {
      try {
        sessionStorage.setItem('registo-altas-ui', JSON.stringify({
          tab: estado.tab, data: estado.data, vistaTotais: estado.vistaTotais,
          mesCal: estado.mesCal, calAberto: estado.calAberto, areasAbertas: [...estado.areasAbertas],
        }));
      } catch { /* ignora */ }
    };
    const recarregar = () => {
      if (recarregado) return;
      if (!seguro()) { setTimeout(recarregar, 2000); return; }
      recarregado = true;
      guardarUi();
      toast('Nova versão instalada');
      setTimeout(() => location.reload(), 600);
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!tinhaControlador || recarregado) return;
      if (seguro()) recarregar();
      else { toast('Nova versão disponível: será aplicada quando terminar a edição', 5000); setTimeout(recarregar, 2000); }
    });
    // Toque numa notificação: abre o dia alterado.
    navigator.serviceWorker.addEventListener('message', e => {
      const dia = e.data && e.data.tipo === 'abrir-dia' && lerDataTexto(e.data.dia) === e.data.dia ? e.data.dia : null;
      if (dia) abrirDiaNotificado(dia);
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then(reg => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      })
      .catch(err => console.warn('Service worker não registado', err));
  }
})();
