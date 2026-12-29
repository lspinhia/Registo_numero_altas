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

export const AREAS_BASE = [
  { id: 'A', nome: 'Área A', cor: '#0e7490' },
  { id: 'B', nome: 'Área B', cor: '#4f46e5' },
  { id: 'C', nome: 'Área C', cor: '#c2410c' },
  { id: 'D', nome: 'Área D', cor: '#be185d' },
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

export const ENF_BASE_IDS = new Set(ENFERMARIAS_BASE.map(e => e.id));
export const AREAS = AREAS_BASE.map(a => ({ ...a, enf: [], todasEnf: [] }));
export const AREA_POR_ID = Object.fromEntries(AREAS.map(a => [a.id, a]));
export const ENF = {};
export const ORDEM_ENF = [];
export const ENF_OPCIONAIS = new Set();
export const ENF_LISTA = [];
export const TODOS_CAMPOS = [];
export const estadoEstrutura = { fechadosAte: null, personalizada: false };

export const corTextoArea = id => `var(--cor-${id})`;

export function sanearIdEnf(txt) {
  return String(txt || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

// Aviso suave não bloqueante: deteta sequências de 8–9 dígitos (semelhantes a n.º de utente SNS / processo).
export function pareceDadosDoente(txt) {
  return typeof txt === 'string' && /\b\d{8,9}\b/.test(txt);
}

function normalizarEnfermarias(lista) {
  const porId = new Map();
  if (Array.isArray(lista)) {
    lista.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const id = sanearIdEnf(raw.id);
      const area = AREA_POR_ID[raw.area] ? raw.area : null;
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
    if (!porId.has(base.id)) porId.set(base.id, { ...base, ordem: porId.size ? porId.size + idx : base.ordem });
  });
  return [...porId.values()].sort((a, b) => a.ordem - b.ordem).slice(0, MAX_ENF_TOTAL).map((e, i) => ({ ...e, ordem: i }));
}

export function aplicarEstrutura(cfg = null, persistir = false) {
  const temCfg = !!(cfg && typeof cfg === 'object');
  const lista = temCfg && Array.isArray(cfg.enfermarias) && cfg.enfermarias.length
    ? normalizarEnfermarias(cfg.enfermarias)
    : ENFERMARIAS_BASE.map(e => ({ ...e }));

  const fechadosAte = temCfg && typeof cfg.fechadosAte === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cfg.fechadosAte)
    ? cfg.fechadosAte
    : null;

  estadoEstrutura.fechadosAte = fechadosAte;
  estadoEstrutura.personalizada = !!(temCfg && Array.isArray(cfg.enfermarias) && cfg.enfermarias.length);

  // Atualiza todas as estruturas exportadas no próprio local para que todos os módulos vejam o mesmo estado.
  AREAS.forEach(a => { a.enf.length = 0; a.todasEnf.length = 0; });
  Object.keys(ENF).forEach(k => { delete ENF[k]; });
  ORDEM_ENF.length = 0;
  ENF_OPCIONAIS.clear();
  ENF_LISTA.length = 0;
  TODOS_CAMPOS.length = 0;

  for (const e of lista) {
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

export function payloadEstrutura(enfermarias = ENF_LISTA, fechadosAte = estadoEstrutura.fechadosAte) {
  const lista = normalizarEnfermarias(enfermarias);
  const enfIds = lista.filter(e => !ENF_BASE_IDS.has(e.id)).map(e => e.id);
  return { enfermarias: lista, enfIds, fechadosAte: fechadosAte || null };
}

export function temValorEnf(rec, id) {
  return !!rec && PROPS_ENF.some(p => Number.isInteger(rec[p]?.[id]) && rec[p][id] >= 0);
}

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
