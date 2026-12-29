/* ---------- Estrutura do Serviço (configurável em servicos/mi/config/estrutura) ---------- */
export const INDICADORES = [
  { k: 'alt', nome: 'Altas', curto: 'Altas', enf: 'enf', man: 'man' },
  { k: 'ret', nome: 'Altas retidas', curto: 'Retidas', enf: 'ret', man: 'mret' },
  { k: 'fda', nome: 'Fora de área', curto: 'Fora de área', enf: 'fda', man: 'mfda' },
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
      porId.set(id, {
        id,
        nome,
        cor,
        ativa: raw.ativa !== false,
        ordem: Number.isFinite(raw.ordem) ? raw.ordem : idx,
      });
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
      porId.set(id, {
        id,
        nome,
        area,
        ativa: raw.ativa !== false,
        opcional: raw.opcional === true,
        ordem: Number.isFinite(raw.ordem) ? raw.ordem : idx,
      });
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
        areas: AREAS.map(({ id, nome, cor, ativa, ordem }) => ({ id, nome, cor, ativa, ordem })),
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
  return { areas: listaAreas, areaIds, enfermarias: listaEnf, enfIds, fechadosAte: fechadosAte || null };
}

// Impressão canónica das áreas e enfermarias (sem a data de fecho), para detetar alterações concorrentes.
export function assinaturaEstrutura(enfermarias, areas) {
  const p = payloadEstrutura(enfermarias || [], null, areas || []);
  return JSON.stringify([
    p.areas.map(a => [a.id, a.nome, a.cor, a.ativa, a.ordem]),
    p.enfermarias.map(e => [e.id, e.nome, e.area, e.ativa, e.opcional, e.ordem]),
  ]);
}

export function temValorEnf(rec, id) {
  return !!rec && PROPS_ENF.some(p => Number.isInteger(rec[p]?.[id]) && rec[p][id] >= 0);
}

export function temValorArea(rec, area) {
  return !!rec && !!area && (
    PROPS_AREA.some(p => Number.isInteger(rec[p]?.[area.id]) && rec[p][area.id] >= 0)
    || (typeof rec.obs?.[area.id] === 'string' && !!rec.obs[area.id].trim())
    || (area.todasEnf || []).some(e => temValorEnf(rec, e.id))
  );
}

export const areasAtivas = () => AREAS.filter(a => a.ativa !== false);
export const areasDoDia = rec => AREAS.filter(a => a.ativa !== false || temValorArea(rec, a));
export const areasDoPeriodo = (datas, dadosMap) => AREAS.filter(a => a.ativa !== false || datas.some(d => temValorArea(dadosMap.get(d), a)));

// Enfermarias a mostrar para uma área num dia: todas as ativas + arquivadas que tenham valores nesse dia.
export function enfermariasDoDia(area, rec) {
  return area.todasEnf
    .filter(e => e.ativa || temValorEnf(rec, e.id))
    .map(e => [e.id, e.nome, e]);
}

// Enfermarias a mostrar/exportar num período: ativas + arquivadas com valores em qualquer dia do período.
export function enfermariasDoPeriodo(area, datas, dadosMap) {
  return area.todasEnf
    .filter(e => e.ativa || datas.some(d => temValorEnf(dadosMap.get(d), e.id)))
    .map(e => [e.id, e.nome, e]);
}

// Inicializa com a estrutura predefinida (substituída pela cópia local / Firestore no arranque).
aplicarEstrutura(null, false);
