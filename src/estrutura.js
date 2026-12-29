import { somaDias, fmtCurta, lerDataTexto } from './datas.js';

/* ---------- Estrutura do Serviço (configurável em servicos/mi/config/estrutura) ---------- */
export const INDICADORES = [
  { k: 'alt', nome: 'Altas', curto: 'Altas', enf: 'enf', man: 'man', def: 'Número de altas do dia.' },
  { k: 'ret', nome: 'Altas retidas', curto: 'Retidas', enf: 'ret', man: 'mret', def: 'Doentes que já poderiam estar fora do hospital, por alta ou por transferência para outra tipologia assistencial.' },
  { k: 'fda', nome: 'Fora de área', curto: 'Fora de área', enf: 'fda', man: 'mfda', def: 'Doentes com residência fora da área de influência do hospital.' },
];
export const IND = Object.fromEntries(INDICADORES.map(i => [i.k, i]));
export const PROPS_ENF = INDICADORES.map(i => i.enf);
export const PROPS_AREA = INDICADORES.map(i => i.man);
export const PROPS = [...PROPS_ENF, ...PROPS_AREA];
export const PROPS_REC = [...PROPS, 'obs'];
export const MAX_OBS = 200; // tem de coincidir com MAX_OBS em scripts/gerar-regras.mjs
export const MAX_NOME = 60; // tem de coincidir com MAX_NOME em scripts/gerar-regras.mjs
export const MAX_ENF_TOTAL = 40;
export const MAX_AREAS_TOTAL = 16;
export const MAX_VIGENCIAS = 20;
export const MAX_LOTACAO = 200;

export const CORES_AREA = [
  { cor: '#0e7490', escuro: '#38bdf8', nome: 'Azul petróleo' },
  { cor: '#4f46e5', escuro: '#a5b4fc', nome: 'Índigo' },
  { cor: '#c2410c', escuro: '#fb923c', nome: 'Laranja' },
  { cor: '#be185d', escuro: '#f472b6', nome: 'Rosa' },
  { cor: '#047857', escuro: '#34d399', nome: 'Verde esmeralda' },
  { cor: '#7c3aed', escuro: '#c4b5fd', nome: 'Violeta' },
  { cor: '#b45309', escuro: '#fbbf24', nome: 'Âmbar' },
  { cor: '#0369a1', escuro: '#60a5fa', nome: 'Azul' },
];

export const AREAS_BASE = [
  { id: 'A', nome: 'Área A', cor: '#0e7490', ativa: true, ordem: 0 },
  { id: 'B', nome: 'Área B', cor: '#4f46e5', ativa: true, ordem: 1 },
  { id: 'C', nome: 'Área C', cor: '#c2410c', ativa: true, ordem: 2 },
  { id: 'D', nome: 'Área D', cor: '#be185d', ativa: true, ordem: 3 },
];

export const ENFERMARIAS_BASE = [
  { id: '3B', nome: 'Med. 3-B', area: 'A', ativa: true, opcional: false, ordem: 0 },
  { id: '3C', nome: 'Med. 3-C', area: 'A', ativa: true, opcional: false, ordem: 1 },
  { id: '1A', nome: 'Med. 1-A', area: 'B', ativa: true, opcional: false, ordem: 2 },
  { id: '1B', nome: 'Med. 1-B', area: 'B', ativa: true, opcional: false, ordem: 3 },
  { id: '1C', nome: 'Med. 1-C', area: 'B', ativa: true, opcional: false, ordem: 4 },
  { id: '1D', nome: 'Med. 1-D', area: 'C', ativa: true, opcional: false, ordem: 5 },
  { id: '2A', nome: 'Med. 2-A', area: 'C', ativa: true, opcional: false, ordem: 6 },
  { id: '2C', nome: 'Med. 2-C', area: 'C', ativa: true, opcional: false, ordem: 7 },
  { id: 'UCIMI', nome: 'UCIMI', area: 'C', ativa: true, opcional: true, ordem: 8 },
  { id: '2B', nome: 'Med. 2-B', area: 'D', ativa: true, opcional: false, ordem: 9 },
  { id: '2D', nome: 'Med. 2-D', area: 'D', ativa: true, opcional: false, ordem: 10 },
  { id: '2F', nome: 'Med. 2-F', area: 'D', ativa: true, opcional: false, ordem: 11 },
];

export const AREA_BASE_IDS = new Set(AREAS_BASE.map(a => a.id));
export const ENF_BASE_IDS = new Set(ENFERMARIAS_BASE.map(e => e.id));
export const AREAS = [];
export const AREA_POR_ID = {};
export const ENF = {};
export const ORDEM_ENF = [];
export const ENF_OPCIONAIS = new Set();
export const ENF_LISTA = [];
export const TODOS_CAMPOS = [];
export const estadoEstrutura = { fechadosAte: null, personalizada: false };

export const corEscuraArea = cor => {
  const c = String(cor || '').toLowerCase();
  return CORES_AREA.find(x => x.cor.toLowerCase() === c)?.escuro || '#5cc4cf';
};

export const corTextoArea = id => {
  const a = AREA_POR_ID[id];
  return a ? a.cor : `var(--cor-${id})`;
};

export const estiloCorArea = a => `--cor:${a.cor};--cor-txt:${a.cor};--cor-txt-escuro:${a.corEscuro || corEscuraArea(a.cor)}`;

function sanearId(txt) {
  return String(txt || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

export const sanearIdEnf = sanearId;
export const sanearIdArea = sanearId;

// Aviso suave não bloqueante: deteta sequências de 8–9 dígitos (semelhantes a n.º de utente SNS / processo).
export function pareceDadosDoente(txt) {
  return typeof txt === 'string' && /\b\d{8,9}\b/.test(txt);
}

/* ---------- Vigência ----------
 * Os campos de cada enfermaria (area, ativa, opcional) e de cada área (ativa) descrevem a situação atual.
 * «hist» guarda as situações anteriores, por ordem: cada uma vigorou até ao dia «ate» (inclusive).
 * Sem «hist», a situação atual vale para todas as datas. O nome e a cor não têm vigência. */
const dataOk = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && lerDataTexto(d) === d;
const igual = (a, b) => (a.area ?? null) === (b.area ?? null) && a.ativa === b.ativa && !!a.opcional === !!b.opcional;
const situacao = x => ('area' in x ? { area: x.area, ativa: x.ativa !== false, opcional: x.opcional === true } : { ativa: x.ativa !== false });

function normalizarHist(raw, atual, areaPorId = null) {
  const porAte = new Map();
  (Array.isArray(raw) ? raw : []).forEach(h => {
    if (!h || !dataOk(h.ate)) return;
    porAte.set(h.ate, 'area' in atual
      ? { ate: h.ate, area: !h.area || (areaPorId && !areaPorId[h.area]) ? atual.area : h.area, ativa: h.ativa !== false, opcional: h.opcional === true }
      : { ate: h.ate, ativa: h.ativa !== false });
  });
  const lista = [...porAte.values()].sort((a, b) => a.ate.localeCompare(b.ate));
  // Situações consecutivas iguais fundem-se na mais tardia.
  return lista.filter((h, i) => !igual(h, i + 1 < lista.length ? lista[i + 1] : atual)).slice(-MAX_VIGENCIAS);
}

export function situacaoEm(item, data) {
  const h = data ? (item.hist || []).find(x => data <= x.ate) : null;
  return situacao(h || item);
}

const comHist = (item, hist) => { const { hist: _, ...resto } = item; return hist.length ? { ...resto, hist } : resto; };

// Aplica uma nova situação a partir de «de» (inclusive); sem «de», corrige todo o histórico.
export function aplicarVigencia(item, novo, de = null) {
  const res = { ...item, ...novo };
  if (!de) return comHist(res, []);
  const vespera = somaDias(de, -1);
  const hist = (item.hist || []).filter(h => h.ate < vespera);
  hist.push({ ate: vespera, ...situacaoEm(item, vespera) });
  return comHist(res, normalizarHist(hist, res));
}

// Primeiro dia em funcionamento (null = desde sempre).
export const inicioDe = item => (item.hist?.[0]?.ativa === false ? somaDias(item.hist[0].ate, 1) : null);
export function definirInicio(item, data = null) {
  let hist = (item.hist || []).slice();
  if (inicioDe(item)) hist.shift();
  if (data) {
    const vespera = somaDias(data, -1);
    const primeira = situacaoEm({ ...item, hist }, data);
    hist = [{ ate: vespera, ...primeira, ativa: false }, ...hist.filter(h => h.ate > vespera)];
  }
  return comHist(item, normalizarHist(hist, item));
}
// Todas as áreas a que a enfermaria pertence ou pertenceu.
export const areasDaEnf = e => new Set([e.area, ...(e.hist || []).map(h => h.area)]);

function normalizarAreas(lista) {
  const porId = new Map();
  if (Array.isArray(lista)) {
    lista.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const id = sanearIdArea(raw.id);
      const nome = typeof raw.nome === 'string' ? raw.nome.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 32) : '';
      if (!id || !nome) return;
      const cor = typeof raw.cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.cor)
        ? raw.cor.toLowerCase()
        : CORES_AREA[idx % CORES_AREA.length].cor;
      const area = { id, nome, cor, ativa: raw.ativa !== false, ordem: Number.isFinite(raw.ordem) ? raw.ordem : idx };
      porId.set(id, comHist(area, normalizarHist(raw.hist, area)));
    });
  }
  // Garante que nenhuma das 4 áreas originais desaparece do histórico (no máximo fica arquivada).
  AREAS_BASE.forEach((base, idx) => {
    if (!porId.has(base.id)) porId.set(base.id, { ...base, ordem: porId.size ? porId.size + idx : base.ordem });
  });
  const res = [...porId.values()].sort((a, b) => a.ordem - b.ordem).slice(0, MAX_AREAS_TOTAL).map((a, i) => ({ ...a, ordem: i }));
  if (res.length && !res.some(a => a.ativa)) res[0].ativa = true;
  return res;
}

function normalizarEnfermarias(lista, areaPorId) {
  const porId = new Map();
  const areaPadrao = Object.values(areaPorId).find(a => a.ativa !== false)?.id || Object.keys(areaPorId)[0] || 'A';
  if (Array.isArray(lista)) {
    lista.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const id = sanearIdEnf(raw.id);
      const area = areaPorId[raw.area] ? raw.area : areaPadrao;
      const nome = typeof raw.nome === 'string' ? raw.nome.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 32) : '';
      if (!id || !area || !nome) return;
      const enf = { id, nome, area, ativa: raw.ativa !== false, opcional: raw.opcional === true, ordem: Number.isFinite(raw.ordem) ? raw.ordem : idx };
      if (Number.isInteger(raw.lotacao) && raw.lotacao > 0 && raw.lotacao <= MAX_LOTACAO) enf.lotacao = raw.lotacao;
      porId.set(id, comHist(enf, normalizarHist(raw.hist, enf, areaPorId)));
    });
  }
  // Garante que nenhuma das 12 enfermarias originais desaparece do histórico (no máximo fica arquivada).
  ENFERMARIAS_BASE.forEach((base, idx) => {
    if (!porId.has(base.id)) {
      porId.set(base.id, {
        ...base,
        area: areaPorId[base.area] ? base.area : areaPadrao,
        ordem: porId.size ? porId.size + idx : base.ordem,
      });
    }
  });
  return [...porId.values()].sort((a, b) => a.ordem - b.ordem).slice(0, MAX_ENF_TOTAL).map((e, i) => ({ ...e, ordem: i }));
}

// Estrutura em vigor numa data: AREAS com «ativa», «enf» e «todasEnf» desse dia.
let limitesVigencia = null;
const cacheVigencia = new Map();
export function areasEm(data) {
  limitesVigencia ||= [...new Set([...AREAS, ...ENF_LISTA].flatMap(x => (x.hist || []).map(h => h.ate)))].sort();
  if (!data || !limitesVigencia.length) return AREAS;
  const n = limitesVigencia.filter(l => l < data).length;
  if (n === limitesVigencia.length) return AREAS;
  if (!cacheVigencia.has(n)) {
    const lista = AREAS.map(a => ({ ...a, ...situacaoEm({ ativa: a.ativa, hist: a.hist }, data), enf: [], todasEnf: [] }));
    const porId = Object.fromEntries(lista.map(a => [a.id, a]));
    ENF_LISTA.forEach(e => {
      const x = { ...e, ...situacaoEm(e, data) };
      const a = porId[x.area];
      if (!a) return;
      a.todasEnf.push(x);
      if (x.ativa) a.enf.push([x.id, x.nome]);
    });
    cacheVigencia.set(n, { lista, porId });
  }
  return cacheVigencia.get(n).lista;
}
export const areaEm = (area, data) => {
  const lista = areasEm(data);
  return lista === AREAS ? area : (lista.find(a => a.id === area.id) || area);
};

export function aplicarEstrutura(cfg = null, persistir = false) {
  const temCfg = !!(cfg && typeof cfg === 'object');
  const listaAreas = temCfg && Array.isArray(cfg.areas) && cfg.areas.length
    ? normalizarAreas(cfg.areas)
    : AREAS_BASE.map(a => ({ ...a }));

  // Atualiza AREAS e AREA_POR_ID no próprio local para preservar referências importadas.
  AREAS.length = 0;
  Object.keys(AREA_POR_ID).forEach(k => { delete AREA_POR_ID[k]; });
  for (const a of listaAreas) {
    const obj = { ...a, corEscuro: corEscuraArea(a.cor), enf: [], todasEnf: [] };
    AREAS.push(obj);
    AREA_POR_ID[obj.id] = obj;
  }

  const listaEnf = temCfg && Array.isArray(cfg.enfermarias) && cfg.enfermarias.length
    ? normalizarEnfermarias(cfg.enfermarias, AREA_POR_ID)
    : ENFERMARIAS_BASE.map(e => ({ ...e }));

  const fechadosAte = temCfg && typeof cfg.fechadosAte === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cfg.fechadosAte)
    ? cfg.fechadosAte
    : null;

  estadoEstrutura.fechadosAte = fechadosAte;
  estadoEstrutura.personalizada = !!(temCfg && (
    (Array.isArray(cfg.enfermarias) && cfg.enfermarias.length)
    || (Array.isArray(cfg.areas) && cfg.areas.length)
  ));

  Object.keys(ENF).forEach(k => { delete ENF[k]; });
  ORDEM_ENF.length = 0;
  limitesVigencia = null;
  cacheVigencia.clear();
  ENF_OPCIONAIS.clear();
  ENF_LISTA.length = 0;
  TODOS_CAMPOS.length = 0;

  for (const e of listaEnf) {
    const areaObj = AREA_POR_ID[e.area];
    if (!areaObj) continue;
    ENF_LISTA.push(e);
    ENF[e.id] = { id: e.id, nome: e.nome, area: areaObj, ativa: e.ativa, opcional: e.opcional, ordem: e.ordem };
    areaObj.todasEnf.push(e);
    if (e.ativa) areaObj.enf.push([e.id, e.nome]);
    if (e.opcional) ENF_OPCIONAIS.add(e.id);
    ORDEM_ENF.push(e.id);
  }
  TODOS_CAMPOS.push(
    ...PROPS_ENF.flatMap(p => ORDEM_ENF.map(id => `${p}_${id}`)),
    ...PROPS_AREA.flatMap(p => AREAS.map(a => `${p}_${a.id}`)),
    ...AREAS.map(a => `obs_${a.id}`),
  );

  if (persistir) {
    try {
      localStorage.setItem('estruturaLocal', JSON.stringify({
        areas: AREAS.map(({ id, nome, cor, ativa, ordem, hist }) => ({ id, nome, cor, ativa, ordem, ...(hist ? { hist } : {}) })),
        enfermarias: ENF_LISTA,
        fechadosAte: estadoEstrutura.fechadosAte,
      }));
    } catch { /* ignora */ }
  }
}

export function carregarEstruturaLocal() {
  try {
    const raw = localStorage.getItem('estruturaLocal');
    if (raw) { aplicarEstrutura(JSON.parse(raw), false); return; }
  } catch { /* ignora */ }
  aplicarEstrutura(null, false);
}

export function payloadEstrutura(enfermarias = ENF_LISTA, fechadosAte = estadoEstrutura.fechadosAte, areas = AREAS) {
  const listaAreas = normalizarAreas(areas);
  const mapaAreas = Object.fromEntries(listaAreas.map(a => [a.id, a]));
  const areaIds = listaAreas.filter(a => !AREA_BASE_IDS.has(a.id)).map(a => a.id);
  const listaEnf = normalizarEnfermarias(enfermarias, mapaAreas);
  const enfIds = listaEnf.filter(e => !ENF_BASE_IDS.has(e.id)).map(e => e.id);
  return { esquema: 2, areas: listaAreas, areaIds, enfermarias: listaEnf, enfIds, fechadosAte: fechadosAte || null };
}

// Impressão canónica das áreas e enfermarias (sem a data de fecho), para detetar alterações concorrentes.
export function assinaturaEstrutura(enfermarias, areas) {
  const p = payloadEstrutura(enfermarias || [], null, areas || []);
  return JSON.stringify([
    p.areas.map(a => [a.id, a.nome, a.cor, a.ativa, a.ordem, (a.hist || []).map(h => [h.ate, h.ativa])]),
    p.enfermarias.map(e => [e.id, e.nome, e.area, e.ativa, e.opcional, e.ordem, e.lotacao || 0, (e.hist || []).map(h => [h.ate, h.area, h.ativa, h.opcional])]),
  ]);
}

// Acrescenta à estrutura atual as áreas e enfermarias que só existem na cópia; o que já existe não é alterado.
export function fundirEstrutura(copia, areas = AREAS, enfermarias = ENF_LISTA) {
  const p = payloadEstrutura(copia?.enfermarias || [], null, copia?.areas || []);
  const novasAreas = p.areas.filter(a => !areas.some(x => x.id === a.id));
  const novasEnf = p.enfermarias.filter(e => !enfermarias.some(x => x.id === e.id));
  return {
    areas: [...areas.map(a => ({ ...a })), ...novasAreas.map((a, i) => ({ ...a, ordem: areas.length + i }))],
    enfermarias: [...enfermarias.map(e => ({ ...e })), ...novasEnf.map((e, i) => ({ ...e, ordem: enfermarias.length + i }))],
    novas: [...novasAreas, ...novasEnf].map(x => x.nome),
    cabe: areas.length + novasAreas.length <= MAX_AREAS_TOTAL && enfermarias.length + novasEnf.length <= MAX_ENF_TOTAL,
  };
}

const estadoTxt = x => (x.ativa ? 'ativa' : 'arquivada');
// Situações anteriores de uma área ou enfermaria, em texto.
export function textoVigencia(item, nomeArea = id => id) {
  const ini = inicioDe(item);
  const hist = (item.hist || []).slice(ini ? 1 : 0);
  return [
    ...(ini ? [`desde ${fmtCurta(ini)}`] : []),
    ...hist.map(h => `até ${fmtCurta(h.ate)}: ${[...('area' in h ? [nomeArea(h.area)] : []), estadoTxt(h), ...(h.opcional ? ['facultativa'] : [])].join(', ')}`),
  ].join(' · ');
}

// Diferenças entre duas estruturas, em frases curtas, para o histórico da administração.
export function descreverAlteracoes(antes, depois) {
  const p0 = payloadEstrutura(antes?.enfermarias || [], antes?.fechadosAte || null, antes?.areas || []);
  const p1 = payloadEstrutura(depois.enfermarias || [], depois.fechadosAte || null, depois.areas || []);
  const nomes = Object.fromEntries([...p0.areas, ...p1.areas].map(a => [a.id, a.nome]));
  const nomeArea = id => nomes[id] || id;
  const res = [];
  const comparar = (tipo, l0, l1) => {
    const m0 = new Map(l0.map(x => [x.id, x])), m1 = new Map(l1.map(x => [x.id, x]));
    l1.forEach(x => {
      const v = m0.get(x.id), rot = `${tipo} ${x.nome} (${x.id})`;
      const vig = textoVigencia(x, nomeArea);
      if (!v) { res.push(`${rot}: criada${x.area ? ` na ${nomeArea(x.area)}` : ''}${vig ? `, ${vig}` : ''}`); return; }
      const d = [];
      if (v.nome !== x.nome) d.push(`nome «${v.nome}» → «${x.nome}»`);
      if (v.cor !== x.cor) d.push('cor alterada');
      if (v.area !== x.area) d.push(`${nomeArea(v.area)} → ${nomeArea(x.area)}`);
      if (v.ativa !== x.ativa) d.push(x.ativa ? 'reativada' : 'arquivada');
      if (v.opcional !== x.opcional) d.push(x.opcional ? 'passa a facultativa' : 'passa a obrigatória');
      if ((v.lotacao || 0) !== (x.lotacao || 0)) d.push(`lotação ${v.lotacao || 'não indicada'} → ${x.lotacao || 'não indicada'}`);
      if (JSON.stringify(v.hist || []) !== JSON.stringify(x.hist || [])) d.push(`vigência: ${vig || 'desde sempre'}`);
      if (d.length) res.push(`${rot}: ${d.join('; ')}`);
    });
    l0.forEach(x => { if (!m1.has(x.id)) res.push(`${tipo} ${x.nome} (${x.id}): removida`); });
    const comuns = l => l.map(x => x.id).filter(id => m0.has(id) && m1.has(id)).join();
    if (comuns(l0) !== comuns(l1)) res.push(`Ordem das ${tipo === 'Área' ? 'áreas' : 'enfermarias'} alterada`);
  };
  comparar('Área', p0.areas, p1.areas);
  comparar('Enfermaria', p0.enfermarias, p1.enfermarias);
  if (p0.fechadosAte !== p1.fechadosAte) res.push(p1.fechadosAte ? `Período fechado até ${fmtCurta(p1.fechadosAte)}` : 'Período reaberto');
  return res;
}

export function temValorEnf(rec, id) {
  return !!rec && PROPS_ENF.some(p => Number.isInteger(rec[p]?.[id]) && rec[p][id] >= 0);
}

export function temValorArea(rec, area) {
  return !!rec && !!area && (
    PROPS_AREA.some(p => Number.isInteger(rec[p]?.[area.id]) && rec[p][area.id] >= 0)
    || (typeof rec.obs?.[area.id] === 'string' && !!rec.obs[area.id].trim())
    || (areaEm(area, rec.data).todasEnf || []).some(e => temValorEnf(rec, e.id))
  );
}

export const areasAtivas = () => AREAS.filter(a => a.ativa !== false);
// Áreas a mostrar num dia, tal como estavam em vigor nessa data.
export const areasDoDia = (rec, data = rec?.data) => areasEm(data).filter(a => a.ativa !== false || temValorArea(rec, a));
export const areasDoPeriodo = (datas, dadosMap) => AREAS.filter(a => (datas.length
  ? datas.some(d => areaEm(a, d).ativa !== false || temValorArea(dadosMap.get(d), a))
  : a.ativa !== false));

// Enfermarias a mostrar para uma área num dia: as ativas nessa data + arquivadas que tenham valores nesse dia.
export function enfermariasDoDia(area, rec, data = rec?.data) {
  return areaEm(area, data).todasEnf
    .filter(e => e.ativa || temValorEnf(rec, e.id))
    .map(e => [e.id, e.nome, e]);
}

// Enfermarias a mostrar/exportar num período: as que em algum dia pertenceram à área, ativas ou com valores.
export function enfermariasDoPeriodo(area, datas, dadosMap) {
  if (!datas.length) return area.todasEnf.filter(e => e.ativa).map(e => [e.id, e.nome, e]);
  const visiveis = new Set(datas.flatMap(d => enfermariasDoDia(area, dadosMap.get(d), d).map(([id]) => id)));
  return ENF_LISTA.filter(e => visiveis.has(e.id)).map(e => [e.id, e.nome, e]);
}

// Enfermarias contadas num dia: ativas em áreas ativas nessa data + arquivadas com valores.
export const enfermariasEmVigor = (rec, data = rec?.data) => areasDoDia(rec, data).flatMap(a => enfermariasDoDia(a, rec, data)
  .filter(([id]) => a.ativa !== false || temValorEnf(rec, id)));

// Inicializa com a estrutura predefinida (substituída pela cópia local / Firestore no arranque).
aplicarEstrutura(null, false);
