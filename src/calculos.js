import { lerDataTexto, ehFimSemana, feriado, somaDias, pad, ultimoDiaMes } from './datas.js';
import {
  AREAS, AREA_POR_ID, ENF, ENF_LISTA, ORDEM_ENF, areasEm, areaEm, enfermariasDoDia,
  INDICADORES, IND, PROPS_ENF, PROPS_AREA, PROPS, PROPS_REC, MAX_OBS, MAX_NOME,
} from './estrutura.js';

/* ---------- Utilitários ---------- */
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtNum = v => (v === null || v === undefined) ? '—' : String(v);
export const fmtMedia = v => (v === null || v === undefined) ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// Texto para pesquisa: sem acentos nem distinção de maiúsculas («reuniao» encontra «Reunião»).
export const semAcentos = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const fmtRacio = v => (v === null || v === undefined) ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const ehInteiro = v => Number.isInteger(v) && v >= 0;
// Concordância em número: pl(1, 'dia', 'dias') → «1 dia»; pl(3, …) → «3 dias».
export const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export const CAMPO_RE = /^(enf|ret|fda|man|mret|mfda|obs)_([A-Z0-9]+)$/;
export const ehObs = c => c.startsWith('obs_');
export const campoValido = c => {
  const m = CAMPO_RE.exec(c);
  return !!m && (PROPS_ENF.includes(m[1]) ? !!ENF[m[2]] : !!AREA_POR_ID[m[2]]);
};
export const valorValido = (c, v) => ehObs(c) ? limparObs(v) : (Number.isInteger(v) && v >= 0 && v <= 999 ? v : null);

export function rotuloCampo(c) {
  const m = CAMPO_RE.exec(c);
  if (!m) return c;
  const [, tipo, id] = m;
  if (tipo === 'obs') return `Obs. ${AREA_POR_ID[id]?.nome || id}`;
  const ind = INDICADORES.find(i => i.enf === tipo || i.man === tipo);
  const onde = PROPS_ENF.includes(tipo) ? (ENF[id]?.nome || id) : `Total ${AREA_POR_ID[id]?.nome || id}`;
  return `${onde} (${ind?.nome || tipo})`;
}

export function novoRec(data, base) {
  const r = { data };
  PROPS_REC.forEach(p => { r[p] = { ...(base?.[p] || {}) }; });
  if (base?.atualizado) r.atualizado = base.atualizado;
  return r;
}
// Registo sem qualquer valor (nem contagens nem observações): não é guardado.
export function registoVazio(rec) {
  return !rec || PROPS_REC.every(p => !Object.keys(rec[p] || {}).length);
}
// Registo sem contagens (pode ter observações): conta como «sem registo» nos totais e no calendário.
export function semContagens(rec) {
  return !rec || PROPS.every(p => !Object.keys(rec[p] || {}).length);
}
// Observação: uma linha de texto livre, sem caracteres de controlo, com o máximo de MAX_OBS caracteres.
export function limparObs(t, aparar = true) {
  if (typeof t !== 'string') return null;
  let v = t.replace(/[\u0000-\u001f\u007f]+/g, ' ');
  if (aparar) v = v.trim();
  v = v.slice(0, MAX_OBS);
  return v.trim() ? v : null;
}
export function obsArea(rec, area) { const v = rec?.obs?.[area.id]; return typeof v === 'string' && v.trim() ? v : null; }
export function limparNome(t) {
  if (typeof t !== 'string') return null;
  const v = t.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NOME).trim();
  return v || null;
}
export function valorCampo(rec, c) {
  const m = CAMPO_RE.exec(c);
  if (!m) return null;
  const [, tipo, id] = m;
  const v = rec?.[tipo]?.[id];
  if (tipo === 'obs') return typeof v === 'string' && v.trim() ? v : null;
  return ehInteiro(v) ? v : null;
}
export function definirValorCampo(rec, c, v) {
  const m = CAMPO_RE.exec(c);
  if (!m) return;
  const [, tipo, id] = m;
  rec[tipo] ||= {};
  if (v === null) delete rec[tipo][id]; else rec[tipo][id] = v;
}

export function sanear(r) {
  if (!r || typeof r.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.data) || lerDataTexto(r.data) !== r.data) return null;
  const out = novoRec(r.data);
  out.atualizado = typeof r.atualizado === 'string' ? r.atualizado : new Date().toISOString();
  const ok = v => Number.isInteger(v) && v >= 0 && v <= 999;
  for (const p of PROPS_ENF) for (const id of ORDEM_ENF) { const v = r[p]?.[id]; if (ok(v)) out[p][id] = v; }
  for (const p of PROPS_AREA) for (const a of AREAS) { const v = r[p]?.[a.id]; if (ok(v)) out[p][a.id] = v; }
  for (const a of AREAS) { const v = limparObs(r.obs?.[a.id]); if (v !== null) out.obs[a.id] = v; }
  return registoVazio(out) ? null : out;
}

/* ---------- Cálculos (ind = 'alt' | 'ret' | 'fda') ---------- */
export function somaArea(rec, area, ind = 'alt') {
  if (!rec) return null;
  const p = IND[ind].enf;
  let s = 0, n = 0;
  for (const e of areaEm(area, rec.data).todasEnf) { const v = rec[p]?.[e.id]; if (ehInteiro(v)) { s += v; n++; } }
  return n ? s : null;
}
export function manualArea(rec, area, ind = 'alt') { const v = rec?.[IND[ind].man]?.[area.id]; return ehInteiro(v) ? v : null; }
export function totalArea(rec, area, ind = 'alt') { const m = manualArea(rec, area, ind); return m !== null ? m : somaArea(rec, area, ind); }
export function divergeArea(rec, area, ind = 'alt') {
  const m = manualArea(rec, area, ind), s = somaArea(rec, area, ind);
  return m !== null && s !== null && m !== s;
}
export function temManual(rec, area) { return INDICADORES.some(i => manualArea(rec, area, i.k) !== null); }
export function totalServico(rec, areas = AREAS, ind = 'alt') {
  let s = 0, n = 0;
  for (const a of areas) { const t = totalArea(rec, a, ind); if (t !== null) { s += t; n++; } }
  return n ? s : null;
}
export function valorEnf(rec, id, ind = 'alt') { const v = rec?.[IND[ind].enf]?.[id]; return ehInteiro(v) ? v : null; }
export function enfRegistadas(rec) { return rec ? ORDEM_ENF.filter(id => ehInteiro(rec.enf?.[id])).length : 0; }
// Valor da enfermaria nesta área: nulo nos dias em que pertencia a outra.
export function valorEnfNaArea(rec, id, area, ind = 'alt') {
  return rec && areaEm(area, rec.data).todasEnf.some(e => e.id === id) ? valorEnf(rec, id, ind) : null;
}
export function enfComValor(rec, area, ind = 'alt') { return areaEm(area, rec?.data).todasEnf.filter(e => valorEnf(rec, e.id, ind) !== null).length; }
export function enfAtivasComValor(rec, area, ind = 'alt') { return areaEm(area, rec?.data).enf.filter(([id]) => valorEnf(rec, id, ind) !== null).length; }

// Origem do total de uma área, por indicador. Distingue a divergência verdadeira (soma completa
// diferente do total manual) da soma incompleta (faltam enfermarias ativas, pelo que a diferença é esperada).
export function origemArea(rec, area, ind = 'alt') {
  const n = enfAtivasComValor(rec, area, ind), N = areaEm(area, rec?.data).enf.length;
  const nTotal = enfComValor(rec, area, ind);
  if (manualArea(rec, area, ind) !== null) {
    if (!divergeArea(rec, area, ind)) return 'total manual';
    return n === N ? 'total manual · diverge da soma' : `total manual · soma incompleta (${n}/${N})`;
  }
  if (nTotal) return n === N ? 'soma das enfermarias' : `soma parcial (${n}/${N})`;
  return 'sem registo';
}
// Divergência verdadeira: total manual diferente da soma quando todas as enfermarias ativas da área têm valor.
export function divergeReal(rec, area, ind = 'alt') {
  return divergeArea(rec, area, ind) && enfAtivasComValor(rec, area, ind) === areaEm(area, rec?.data).enf.length;
}

/* Completude do registo de um dia (indicador Altas), segundo a estrutura em vigor nessa data: uma área está completa quando está arquivada,
 * tem total manual de altas, ou tem preenchidas todas as enfermarias obrigatórias. Sem nenhuma enfermaria em vigor, só o total manual a completa. */
export function areaCompleta(rec, area) {
  const a = areaEm(area, rec?.data);
  if (a.ativa === false) return true;
  if (manualArea(rec, a) !== null) return true;
  const emVigor = a.todasEnf.filter(e => e.ativa !== false);
  if (!emVigor.length) return false;
  return emVigor.filter(e => !e.opcional).every(e => valorEnf(rec, e.id) !== null);
}
export function estadoRegisto(rec) {
  if (semContagens(rec)) return { cls: 'vazio', completo: false, n: 0, N: 0, txt: 'Sem registo' };
  const ativas = areasEm(rec.data).filter(a => a.ativa !== false);
  const n = ativas.filter(a => areaCompleta(rec, a)).length;
  return n === ativas.length
    ? { cls: 'completo', completo: true, n, N: ativas.length, txt: 'Completo' }
    : { cls: 'parcial', completo: false, n, N: ativas.length, txt: `Incompleto (${n}/${ativas.length} áreas)` };
}

// Linha «x/x» (altas retidas/fora de área) do quadrado do calendário; vazia quando nenhum está preenchido.
export function textoArFa(rec) {
  const ar = totalServico(rec, AREAS, 'ret'), fa = totalServico(rec, AREAS, 'fda');
  return ar === null && fa === null ? '' : `${fmtNum(ar)}/${fmtNum(fa)}`;
}
export function ariaArFa(rec) {
  return `altas retidas: ${fmtNum(totalServico(rec, AREAS, 'ret'))}, fora de área: ${fmtNum(totalServico(rec, AREAS, 'fda'))}`;
}

/* ---------- Estatísticas avançadas (v2.0) ---------- */
export function estatisticasPeriodo(dias, dadosMap) {
  let totalAlt = 0, nAlt = 0, totalRet = 0, nRet = 0, totalFda = 0, nFda = 0;
  for (const s of dias) {
    const rec = dadosMap.get(s);
    if (semContagens(rec)) continue;
    const alt = totalServico(rec, AREAS, 'alt');
    const ret = totalServico(rec, AREAS, 'ret');
    const fda = totalServico(rec, AREAS, 'fda');
    if (alt !== null) { totalAlt += alt; nAlt++; }
    if (ret !== null) { totalRet += ret; nRet++; }
    if (fda !== null) { totalFda += fda; nFda++; }
  }
  return { totalAlt, nAlt, totalRet, nRet, totalFda, nFda };
}

// Compara médias por dia com registo, para não confrontar períodos com número de dias diferente.
export function comparacaoPeriodo(atual, anterior) {
  if (!anterior || !anterior.nAlt) return null;
  if (!atual.nAlt) return null;
  const media = atual.totalAlt / atual.nAlt;
  const mediaAnterior = anterior.totalAlt / anterior.nAlt;
  const delta = media - mediaAnterior;
  const pct = mediaAnterior > 0 ? Math.round((delta / mediaAnterior) * 100) : null;
  return { media, mediaAnterior, delta, pct };
}

// Dias a comparar com o período anterior. Num período em curso, só contam os dias já decorridos
// (o de hoje apenas se o registo estiver completo) e o mesmo número de dias do período anterior.
export function diasComparaveis(dias, diasAnterior, hoje, dadosMap) {
  if (!dias.length || dias[dias.length - 1] < hoje) return { atual: dias, anterior: diasAnterior, parcial: false };
  const atual = dias.filter(d => d < hoje || (d === hoje && estadoRegisto(dadosMap.get(d)).completo));
  return { atual, anterior: diasAnterior.slice(0, atual.length), parcial: atual.length < dias.length };
}

// Período homólogo: do mesmo mês e dia do ano anterior ao último dia correspondente. O fim de fevereiro
// corresponde sempre ao fim de fevereiro (28 ou 29).
export function diasHomologos(dias) {
  if (!dias.length) return [];
  const passar = (s, fim) => {
    const [a, m, d] = s.split('-').map(Number);
    const ult = ultimoDiaMes(a - 1, m - 1);
    const dia = fim && d === ultimoDiaMes(a, m - 1) ? ult : Math.min(d, ult);
    return `${a - 1}-${pad(m)}-${pad(dia)}`;
  };
  const ate = passar(dias[dias.length - 1], true);
  const res = [];
  for (let d = passar(dias[0], false); d <= ate; d = somaDias(d, 1)) res.push(d);
  return res;
}

// Dias a usar nas médias: todos ou, por opção, só os de registo completo.
export const diasParaMedia = (dias, dadosMap, soCompletos) => (soCompletos ? dias.filter(d => estadoRegisto(dadosMap.get(d)).completo) : dias);

// Altas por cama no período, por enfermaria com lotação indicada: soma das altas registadas ÷ lotação atual.
export const lotacaoEnf = id => ENF_LISTA.find(e => e.id === id)?.lotacao || null;
export function altasPorCama(dias, dadosMap, ids) {
  return ids.map(id => {
    const camas = lotacaoEnf(id);
    let altas = 0, n = 0;
    for (const s of dias) { const v = valorEnf(dadosMap.get(s), id); if (v !== null) { altas += v; n++; } }
    return { id, camas, altas, dias: n, racio: camas && n ? altas / camas : null };
  });
}

// Dias úteis face a fins de semana e feriados (nacionais e municipal de Lisboa).
export function mediasSemanaFds(dias, dadosMap) {
  let uSoma = 0, uDias = 0, fSoma = 0, fDias = 0;
  for (const s of dias) {
    const rec = dadosMap.get(s);
    if (semContagens(rec)) continue;
    const alt = totalServico(rec, AREAS, 'alt');
    if (alt === null) continue;
    if (ehFimSemana(s) || feriado(s)) { fSoma += alt; fDias++; }
    else { uSoma += alt; uDias++; }
  }
  return {
    uteis: { soma: uSoma, dias: uDias, media: uDias ? uSoma / uDias : null },
    fds: { soma: fSoma, dias: fDias, media: fDias ? fSoma / fDias : null },
  };
}

/* ---------- Dias em falta e plausibilidade (v2.3) ---------- */
export const JANELA_FALTAS = 60;
// Dias sem registo ou incompletos, do mais recente para o mais antigo: até ontem, nos últimos 60 dias,
// a partir do primeiro dia registado e sem contar os dias de períodos fechados.
export function diasEmFalta(dadosMap, hoje, fechadosAte = null) {
  let inicio = null;
  for (const [d, r] of dadosMap) if (!semContagens(r) && (!inicio || d < inicio)) inicio = d;
  if (!inicio) return [];
  let de = somaDias(hoje, -JANELA_FALTAS);
  if (inicio > de) de = inicio;
  if (fechadosAte && fechadosAte >= de) de = somaDias(fechadosAte, 1);
  const res = [];
  for (let d = somaDias(hoje, -1); d >= de; d = somaDias(d, -1)) {
    const er = estadoRegisto(dadosMap.get(d));
    if (!er.completo) res.push({ data: d, cls: er.cls, txt: er.txt });
  }
  return res;
}

export const MIN_DIAS_HABITUAL = 10;
// Valores que convém confirmar numa área: acima da lotação da enfermaria, ou muito acima do habitual nela
// (mais do que todos os valores dos 60 dias anteriores e do que a média mais três desvios-padrão). Não bloqueiam nada.
export function avisosPlausibilidade(rec, area, dadosMap) {
  if (!rec) return [];
  const avisos = [];
  for (const [id, nome, e] of enfermariasDoDia(area, rec)) {
    for (const i of INDICADORES) {
      const v = valorEnf(rec, id, i.k);
      if (v === null || v === 0) continue;
      if (e.lotacao && v > e.lotacao) { avisos.push(`${nome}, ${i.nome.toLowerCase()}: ${v} excede a lotação (${e.lotacao}).`); continue; }
      const ant = [];
      for (let k = 1; k <= 60; k++) { const x = valorEnf(dadosMap.get(somaDias(rec.data, -k)), id, i.k); if (x !== null) ant.push(x); }
      if (ant.length < MIN_DIAS_HABITUAL) continue;
      const media = ant.reduce((s, x) => s + x, 0) / ant.length;
      const dp = Math.sqrt(ant.reduce((s, x) => s + (x - media) ** 2, 0) / ant.length);
      const max = Math.max(...ant);
      if (v > max && v > media + 3 * Math.max(dp, 1)) avisos.push(`${nome}, ${i.nome.toLowerCase()}: ${v} está muito acima do habitual (média ${fmtMedia(media)}, máximo ${max} nos 60 dias anteriores).`);
    }
  }
  return avisos;
}
