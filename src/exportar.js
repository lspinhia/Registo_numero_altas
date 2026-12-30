import { VERSAO } from './versao.js';
import {
  INDICADORES, IND, TODOS_CAMPOS, ORDEM_ENF, areasDoPeriodo, enfermariasDoPeriodo,
  ENF_LISTA, AREAS, PROPS_REC, estadoEstrutura, assinaturaEstrutura, aplicarEstrutura, payloadEstrutura, fundirEstrutura,
} from './estrutura.js';
import {
  lerDataTexto, fmtCurta, diaSemana, diaAbrev, somaDias, hojeIso, periodoValido,
} from './datas.js';
import {
  fmtNum, obsArea, estadoRegisto, valorEnfNaArea, manualArea, somaArea, totalArea, totalServico,
  sanear, valorCampo, definirValorCampo, novoRec, rotuloCampo, limparNome, campoValido, pl, lotacaoEnf, fmtRacio,
} from './calculos.js';
import {
  dados, meta, obterMeta, guardarMeta, gravarLocal, marcarPendente, verTs, tsNum,
} from './bd.js';
import { estado, toast, confirmar } from './estado.js';
import { Sync, carregarScript } from './sync.js';

let onDescarregarObs = () => {};
let onRender = () => {};
export function configurarExportar({ descarregarObsPendentes, render }) {
  onDescarregarObs = descarregarObsPendentes;
  onRender = render;
}

export const podePartilhar = (() => {
  try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] })); }
  catch { return false; }
})();

export function construirTabela(f, ind = 'alt') {
  const datasValidas = [];
  if (f.de <= f.ate && periodoValido(f)) {
    for (let d = f.de; d <= f.ate; d = somaDias(d, 1)) datasValidas.push(d);
  }
  const areasVis = areasDoPeriodo(datasValidas, dados);
  const areas = areasVis.filter(a => f.areas.has(a.id));
  const grupos = areas.map(a => ({
    area: a,
    enf: enfermariasDoPeriodo(a, datasValidas, dados).filter(([id]) => f.enf.has(id)),
  }));
  const todas = areas.length === areasVis.length;
  const rotTotal = todas ? 'Total do Serviço' : 'Total das áreas selecionadas';
  // Uma enfermaria que mudou de área durante o período tem uma coluna em cada uma.
  const vezes = new Map();
  grupos.forEach(g => g.enf.forEach(([id]) => vezes.set(id, (vezes.get(id) || 0) + 1)));
  const colunas = [];
  grupos.forEach(g => {
    g.enf.forEach(([id, nome]) => colunas.push({ rot: vezes.get(id) > 1 ? `${nome} (${g.area.nome})` : nome, tipo: 'enf', id, area: g.area }));
    colunas.push({ rot: `Total ${g.area.nome}`, tipo: 'area', id: g.area.id, area: g.area });
  });
  colunas.push({ rot: rotTotal, tipo: 'total' });
  const nomeInd = IND[ind].nome;

  const linhas = [];
  let nComRegisto = 0, nExcluidos = 0;
  for (const d of datasValidas) {
    const rec0 = dados.get(d);
    const er = estadoRegisto(rec0);
    const obs = areas.filter(a => obsArea(rec0, a)).map(a => `${a.nome}: ${obsArea(rec0, a)}`).join('; ');
    const rec = er.cls === 'vazio' && !obs ? null : rec0;
    if (er.cls !== 'vazio') nComRegisto++;
    if (!rec && !f.vazios) continue;
    if (er.cls === 'parcial' && f.excluirIncompletos) { nExcluidos++; continue; }
    const valores = colunas.map(c => {
      if (!rec || er.cls === 'vazio') return null;
      if (c.tipo === 'enf') return valorEnfNaArea(rec, c.id, c.area, ind);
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

export const rotEstado = l => l.estado.cls === 'vazio' ? 'Sem registo' : l.estado.txt;
export function construirTabelas(f) {
  return INDICADORES.filter(i => f.ind.has(i.k)).map(i => construirTabela(f, i.k));
}

export function descricaoFiltros(f, t) {
  const areas = t.areas.map(a => a.nome).join(', ') || '—';
  const enf = [...new Map(t.grupos.flatMap(g => g.enf.map(e => [e[0], e[1]]))).values()];
  const enfTxt = enf.length === ORDEM_ENF.length ? 'todas' : (enf.join(', ') || 'nenhuma (apenas totais de área)');
  const ind = INDICADORES.filter(i => f.ind.has(i.k)).map(i => i.nome).join(', ');
  return { periodo: `${fmtCurta(f.de)} a ${fmtCurta(f.ate)}`, areas, enf: enfTxt, ind };
}

// Exportação feita sem confirmação do registo partilhado (sem rede): o aviso acompanha o ficheiro.
export const AVISO_POR_CONFIRMAR = 'Ficheiro gerado sem ligação ao registo partilhado: podem faltar dias ou alterações de outros utilizadores.';
async function aceitarPorConfirmar() {
  return confirmar({
    titulo: 'Dados por confirmar',
    texto: 'Não foi possível confirmar todos os dias deste período com o registo partilhado. O ficheiro terá apenas o que existe neste dispositivo e levará um aviso: podem faltar dias ou alterações de outros utilizadores. Pretende gerá-lo mesmo assim?',
    ok: 'Gerar com aviso',
  });
}

export const nomeFicheiro = (f, ext) => `altas_medicina_interna_${f.de}_a_${f.ate}.${ext}`;

// Altas por cama no resumo: só com o indicador Altas e alguma enfermaria exportada com lotação.
export const resumoComCamas = ts => ts.some(t => t.ind === 'alt') && ts[0].colunas.some(c => c.tipo === 'enf' && lotacaoEnf(c.id));
export function linhasResumo(ts) {
  const base = ts[0];
  const tAlt = ts.find(t => t.ind === 'alt');
  const comCamas = resumoComCamas(ts);
  return base.colunas.map((c, i) => ({
    rot: c.tipo === 'enf' ? [c.area.nome, c.rot] : c.tipo === 'area' ? [c.area.nome, 'Total da área'] : [base.rotTotal, ''],
    totais: ts.map(t => t.somas[i]),
    dias: base.linhas.filter((l, j) => ts.some(t => t.linhas[j].valores[i] !== null)).length,
    mediaAlt: tAlt ? tAlt.medias[i] : null,
    camas: comCamas && c.tipo === 'enf' ? lotacaoEnf(c.id) : null,
    porCama: comCamas && c.tipo === 'enf' && lotacaoEnf(c.id) && tAlt.somas[i] !== null ? tAlt.somas[i] / lotacaoEnf(c.id) : null,
    tipo: c.tipo, cor: c.area?.cor,
  }));
}

export const cabResumo = ts => ['Área', 'Enfermaria / total', ...ts.map(t => `Total — ${t.nomeInd}`), 'Dias com registo', ...(ts.some(t => t.ind === 'alt') ? ['Média diária de altas'] : []), ...(resumoComCamas(ts) ? ['Lotação (camas)', 'Altas por cama'] : [])];
export const notasCombinadas = (ts, j) => ts.map(t => t.linhas[j].notas).filter(Boolean).join('; ');

const csvEsc = v => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/* ---------- Exportação: CSV ---------- */
export function gerarCSV(f, ts) {
  const sep = ';';
  const num = v => v === null || v === undefined ? '' : String(v);
  const dec = v => v === null || v === undefined ? '' : v.toFixed(1).replace('.', ',');
  const base = ts[0];
  const varios = ts.length > 1;
  const inter = fn => base.colunas.flatMap((_, i) => ts.map(t => fn(t, i)));
  const temNotas = ts.some(t => t.temNotas);
  const cab = ['Data', 'Dia da semana', 'Estado do registo', ...inter((t, i) => varios ? `${base.colunas[i].rot} — ${t.nomeInd}` : base.colunas[i].rot)];
  if (temNotas) cab.push('Notas');
  if (base.temObs) cab.push('Observações');
  const L = [cab.map(csvEsc).join(sep)];
  base.linhas.forEach((l, j) => {
    const r = [fmtCurta(l.data), diaSemana(l.data), rotEstado(l), ...inter((t, i) => num(t.linhas[j].valores[i]))];
    if (temNotas) r.push(notasCombinadas(ts, j));
    if (base.temObs) r.push(l.obs);
    L.push(r.map(csvEsc).join(sep));
  });
  L.push(['Total do período', '', '', ...inter((t, i) => num(t.somas[i]))].map(csvEsc).join(sep));
  L.push(['Média diária (dias com valor)', '', '', ...inter((t, i) => dec(t.medias[i]))].map(csvEsc).join(sep));
  if (f.aviso) L.push(csvEsc(`Aviso: ${f.aviso}`));
  return new Blob(['\uFEFF' + L.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
}

export function gerarHistoricoCSV(data, itens) {
  const sep = ';';
  const L = [['Data', 'Hora da alteração', 'Campo', 'Valor', 'Autor'].map(csvEsc).join(sep)];
  itens.forEach(h => {
    const hora = new Date(h.ts).toLocaleString('pt-PT');
    const autor = h.por ? (limparNome(Sync.nomes[String(h.por).toLowerCase()]) || String(h.por)) : '';
    L.push([fmtCurta(data), hora, rotuloCampo(h.campo), h.v === null ? 'apagado' : h.v, autor].map(csvEsc).join(sep));
  });
  return new Blob(['\uFEFF' + L.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
}

/* ---------- Exportação: XLSX ---------- */
function serialExcel(d) {
  const [y, m, dd] = d.split('-').map(Number);
  return (Date.UTC(y, m - 1, dd) - Date.UTC(1899, 11, 30)) / 86400000;
}

function folhaDiaria(X, t) {
  const cab = ['Data', 'Dia da semana', 'Estado do registo', ...t.colunas.map(c => c.rot)];
  if (t.temNotas) cab.push('Notas');
  if (t.temObs) cab.push('Observações');
  const aoa = [cab];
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
    if (nLinhas > 0 && t.somas[i] !== null) ws[refT] = { t: 'n', v: t.somas[i], f: `SUM(${col}2:${col}${nLinhas + 1})` };
    else delete ws[refT];
    if (nLinhas > 0 && t.medias[i] !== null) ws[refM] = { t: 'n', v: t.medias[i], f: `AVERAGE(${col}2:${col}${nLinhas + 1})`, z: '0.0' };
    else delete ws[refM];
  }
  ws['!cols'] = [{ wch: 12 }, { wch: 15 }, { wch: 22 }, ...t.colunas.map(c => ({ wch: Math.max(9, c.rot.length + 2) })), ...(t.temNotas ? [{ wch: 60 }] : []), ...(t.temObs ? [{ wch: 60 }] : [])];
  ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, t.linhas.length), c: cab.length - 1 } }) };
  return ws;
}

export async function gerarXLSX(f, ts) {
  await carregarScript('lib/xlsx.full.min.js');
  const X = window.XLSX;
  const filt = descricaoFiltros(f, ts[0]);
  const wb = X.utils.book_new();
  wb.Props = { Title: 'Registo de Altas — Serviço de Medicina Interna', Author: 'Registo de Altas', CreatedDate: new Date() };
  ts.forEach(t => X.utils.book_append_sheet(wb, folhaDiaria(X, t), t.nomeInd));

  const cabR = cabResumo(ts);
  const comMedia = ts.some(t => t.ind === 'alt'), comCamas = resumoComCamas(ts);
  const res = [
    ['Registo de Altas — Serviço de Medicina Interna'],
    ...(f.aviso ? [['Aviso', f.aviso]] : []),
    ['Período', filt.periodo],
    ['Indicadores', filt.ind],
    ['Áreas', filt.areas],
    ['Enfermarias', filt.enf],
    ['Dias com registo no período', ts[0].nComRegisto],
    ...(ts[0].nExcluidos ? [['Dias com registo incompleto excluídos', ts[0].nExcluidos]] : []),
    ...ts.map(t => [`Definição — ${t.nomeInd}`, IND[t.ind].def]),
    ['Gerado em', new Date().toLocaleString('pt-PT')],
    [],
    cabR,
    ...linhasResumo(ts).map(r => [r.rot[0], r.rot[1], ...r.totais, r.dias, ...(comMedia ? [r.mediaAlt] : []), ...(comCamas ? [r.camas, r.porCama === null ? null : Math.round(r.porCama * 100) / 100] : [])]),
  ];
  const r0 = res.findIndex(l => l === cabR) + 1;
  const ws2 = X.utils.aoa_to_sheet(res);
  ws2['!cols'] = [{ wch: 30 }, { wch: 22 }, ...ts.map(() => ({ wch: 22 })), { wch: 16 }, { wch: 20 }, ...(comCamas ? [{ wch: 16 }, { wch: 16 }] : [])];
  const formatar = (c, z) => { for (let r = r0; r < res.length; r++) { const ref = X.utils.encode_cell({ r, c }); if (ws2[ref] && ws2[ref].t === 'n') ws2[ref].z = z; } };
  if (comMedia) formatar(ts.length + 3, '0.0');
  if (comCamas) formatar(cabR.length - 1, '0.00');
  X.utils.book_append_sheet(wb, ws2, 'Resumo');

  const buf = X.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ---------- Exportação: PDF ---------- */
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const clarear = (rgb, f) => rgb.map(c => Math.round(c + (255 - c) * f));
export function textoPdf(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/→/g, '->').replace(/←/g, '<-').replace(/↔/g, '<->')
    .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≠/g, '!=').replace(/≈/g, '~')
    .replace(/✓|✔/g, 'OK').replace(/⚠/g, '(!)').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/…/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF€‚ƒ„†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, '');
}

export async function gerarPDF(f, ts, copyright = '') {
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

  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  const cabLinhas = doc.splitTextToSize(textoPdf(`Período: ${filt.periodo}   ·   Áreas: ${filt.areas}`), W - 24);
  const hCab = 24 + (cabLinhas.length - 1) * 4.2;
  doc.setFillColor(...PRIM);
  doc.rect(0, 0, W, hCab, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text('Registo de Altas — Serviço de Medicina Interna', 12, 11);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  doc.text(cabLinhas, 12, 18, { lineHeightFactor: 1.25 });
  doc.setFontSize(8.5);
  let y = hCab + 6;
  if (f.aviso) {
    const l = doc.splitTextToSize(`Aviso: ${f.aviso}`, W - 24);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(180, 83, 9);
    doc.text(l, 12, y);
    doc.setFont('helvetica', 'normal');
    y += l.length * 4;
  }
  doc.setTextColor(40);
  const enfLinhas = doc.splitTextToSize(`Enfermarias: ${filt.enf}   ·   Indicadores: ${filt.ind}`, W - 24);
  doc.text(enfLinhas, 12, y);
  y += enfLinhas.length * 4;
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
      h1.push({ content: textoPdf(g.area.nome), colSpan: g.enf.length + 1, styles: { fillColor: hexRgb(g.area.cor), halign: 'center' } });
      g.enf.forEach(([, nome]) => h2.push({ content: textoPdf(nome.replace('Med. ', '')), styles: { fillColor: clarear(hexRgb(g.area.cor), .25) } }));
      h2.push({ content: 'Total', styles: { fillColor: clarear(hexRgb(g.area.cor), .1) } });
    });
    h1.push({ content: t.rotTotal === 'Total do Serviço' ? 'Total do Serviço' : 'Total', rowSpan: 2, styles: { fillColor: PRIM } });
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
      `${t.nomeInd}: ${IND[t.ind].def}`,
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

  if (base.temObs) {
    if (y > H - 40) { doc.addPage(); y = 16; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...PRIM);
    doc.text('Observações', 10, y);
    autoTable(doc, {
      startY: y + 3,
      head: [['Data', 'Dia', 'Área', 'Observação']],
      body: base.linhas.flatMap(l => base.areas.filter(a => obsArea(dados.get(l.data), a)).map(a => [fmtCurta(l.data), diaAbrev(l.data), textoPdf(a.nome), textoPdf(obsArea(dados.get(l.data), a))])),
      theme: 'striped',
      margin: { left: 10, right: 10, bottom: 14 },
      styles: { fontSize: 8.5, cellPadding: 1.4 },
      headStyles: { fillColor: PRIM },
      columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 11 }, 2: { cellWidth: 18 } },
    });
    y = doc.lastAutoTable.finalY + 8;
  }

  const resumo = linhasResumo(ts);
  const cabR = cabResumo(ts);
  const comMedia = ts.some(t => t.ind === 'alt'), comCamas = resumoComCamas(ts);
  if (y > H - 50) { doc.addPage(); y = 16; }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...PRIM);
  doc.text('Resumo do período', 10, y);
  const alinhar = {};
  for (let c = 2; c < cabR.length; c++) alinhar[c] = { halign: 'right' };
  autoTable(doc, {
    startY: y + 3,
    head: [cabR.map(h => h.replace('Total — ', ''))],
    body: resumo.map(r => [r.rot[0], r.rot[1], ...r.totais.map(fmtNum), String(r.dias), ...(comMedia ? [fmtM(r.mediaAlt)] : []), ...(comCamas ? [fmtNum(r.camas), fmtRacio(r.porCama)] : [])]),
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

  const nPag = doc.getNumberOfPages();
  const gerado = new Date().toLocaleString('pt-PT');
  for (let p = 1; p <= nPag; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120);
    doc.text(`Gerado em ${gerado} · Registo de Altas`, 10, H - 9);
    doc.text(`Página ${p} de ${nPag}`, W - 10, H - 9, { align: 'right' });
    if (copyright) doc.text(copyright, W / 2, H - 5, { align: 'center' });
  }
  return doc.output('blob');
}

export async function entregar(blob, nome) {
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

export async function exportar(fmt, copyright = '') {
  onDescarregarObs();
  let f = estado.exp;
  if (f.de > f.ate) { toast('A data inicial é posterior à data final'); return; }
  if (!f.areas.size) { toast('Selecione pelo menos uma área'); return; }
  if (!f.ind.size) { toast('Selecione pelo menos um indicador'); return; }
  if (!periodoValido(f)) { toast('O período não pode exceder cinco anos'); return; }
  if (Sync.ativo && f.de < Sync.corte) { toast('A obter do registo partilhado os dias mais antigos…'); await Sync.garantirPeriodo(f.de, f.ate); }
  if (Sync.periodoPorConfirmar(f.de, f.ate)) {
    if (!await aceitarPorConfirmar()) return;
    f = { ...f, aviso: AVISO_POR_CONFIRMAR };
  }
  const t = construirTabelas(f);
  if (!t[0].linhas.length) {
    const ok = await confirmar({ titulo: 'Sem registos', texto: 'Não há registos no período e filtros selecionados. Pretende gerar o ficheiro mesmo assim?', ok: 'Gerar' });
    if (!ok) return;
  }
  try {
    toast('A gerar o ficheiro…');
    const blob = fmt === 'csv' ? gerarCSV(f, t) : fmt === 'xlsx' ? await gerarXLSX(f, t) : await gerarPDF(f, t, copyright);
    await entregar(blob, nomeFicheiro(f, fmt));
  } catch (e) {
    console.error(e);
    toast('Não foi possível gerar o ficheiro');
  }
}

// Conteúdo da cópia de segurança, depois de obter o histórico completo. Com «aviso», pode estar incompleta.
export async function construirCopia() {
  onDescarregarObs();
  if (Sync.ativo) {
    Sync.buscados.clear();
    await Sync.garantirPeriodo('2000-01-01', somaDias(hojeIso(), 365));
  }
  const aviso = Sync.periodoPorConfirmar('2000-01-01', somaDias(hojeIso(), 365)) ? AVISO_POR_CONFIRMAR : '';
  const dias = [...dados.values()].sort((a, b) => a.data.localeCompare(b.data))
    .map(r => ({ ...r, meta: meta.get(r.data) || { ts: {}, por: {} } }));
  const { areas, enfermarias, fechadosAte } = payloadEstrutura();
  return { app: 'registo-altas-mi', formato: 3, versao: VERSAO, exportadoEm: new Date().toISOString(), ...(aviso ? { aviso } : {}), estrutura: { areas, enfermarias, fechadosAte }, dias };
}

export async function exportarCopia() {
  if (Sync.ativo) toast('A obter o histórico completo do registo partilhado…');
  const obj = await construirCopia();
  if (obj.aviso && !await aceitarPorConfirmar()) return;
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  await entregar(blob, `copia_registo_altas_${hojeIso()}.json`);
}

// Áreas e enfermarias da cópia que não existem aqui. Devolve false se o utilizador desistir da importação.
async function importarEstrutura(copia) {
  if (!copia || !Array.isArray(copia.areas) || !Array.isArray(copia.enfermarias)) return true;
  const inteira = !estadoEstrutura.personalizada;
  const f = fundirEstrutura(copia);
  const p = inteira ? payloadEstrutura(copia.enfermarias, lerDataTexto(copia.fechadosAte) || null, copia.areas) : { ...f, fechadosAte: estadoEstrutura.fechadosAte };
  const igualAtual = assinaturaEstrutura(p.enfermarias, p.areas) === assinaturaEstrutura(ENF_LISTA, AREAS);
  if (inteira ? igualAtual && !p.fechadosAte : !f.novas.length) return true;
  if (!f.cabe) { toast('A estrutura da cópia excede o número máximo de áreas ou enfermarias'); return false; }
  const ok = await confirmar({
    titulo: 'Estrutura da cópia de segurança',
    texto: `${inteira ? 'A cópia inclui a organização do Serviço (áreas, enfermarias, datas de vigência e fecho de período), que será reposta tal como estava.' : 'As áreas e enfermarias que já existem não são alteradas.'}${f.novas.length ? ` Serão acrescentadas: ${f.novas.join(', ')}.` : ''}${Sync.ativo ? ' A alteração aplica-se ao registo partilhado, para todos os utilizadores.' : ''} Se cancelar, nada é importado.`,
    ok: 'Continuar',
  });
  if (!ok) return false;
  if (!Sync.ativo) { aplicarEstrutura(p, true); return true; }
  if (!await Sync.guardarEstrutura(p.enfermarias, p.areas)) return false;
  return !inteira || !p.fechadosAte || p.fechadosAte === estadoEstrutura.fechadosAte || Sync.definirFechoPeriodo(p.fechadosAte);
}

// Campos com valor que a estrutura atual não reconhece (cópias antigas, sem estrutura).
function camposDesconhecidos(dias) {
  const ids = new Set();
  let n = 0;
  dias.forEach(r => PROPS_REC.forEach(p => Object.entries(r?.[p] || {}).forEach(([id, v]) => {
    if (v !== null && v !== undefined && !campoValido(`${p}_${id}`)) { n++; ids.add(id); }
  })));
  return { n, ids: [...ids] };
}

export async function importarCopia(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); }
  catch { toast('O ficheiro não é uma cópia válida'); return; }
  if (!obj || obj.app !== 'registo-altas-mi' || !Array.isArray(obj.dias)) { toast('O ficheiro não é uma cópia desta app'); return; }
  if (Sync.user && !Sync.ativo) { toast('Sem acesso ao registo partilhado: termine a sessão para importar localmente'); return; }
  if (Sync.ativo && !Sync.admin) { toast('Com o registo partilhado, só os administradores podem importar cópias'); return; }
  if (Sync.ativo) { toast('A comparar com o registo partilhado…'); Sync.buscados.clear(); await Sync.garantirPeriodo('2000-01-01', somaDias(hojeIso(), 365)); }
  if (!await importarEstrutura(obj.estrutura)) { onRender(); return; }
  const desc = camposDesconhecidos(obj.dias);
  const avisoDesc = desc.n ? ` ⚠ ${pl(desc.n, 'valor não será importado', 'valores não serão importados')}, por pertencer${desc.n === 1 ? '' : 'em'} a áreas ou enfermarias que não existem aqui: ${desc.ids.join(', ')}.` : '';
  const alteracoes = [];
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
      if (v === null && !(mc && mc.ts && mc.ts[c] !== undefined)) continue;
      const tsAtual = Math.max(tsNum(meta.get(r.data)?.ts?.[c]), Sync.remoto.get(r.data)?.[c]?.ts || 0);
      if (tsC > tsAtual && valorCampo(dados.get(r.data), c) !== v) alteracoes.push({ data: r.data, c, v, ts: tsC });
      else ignorados++;
    }
  }
  if (!alteracoes.length) { toast(`A cópia não contém valores mais recentes do que os atuais.${avisoDesc}`, avisoDesc ? 9000 : undefined); onRender(); return; }
  const dias = new Set(alteracoes.map(a => a.data)).size;
  const ok = await confirmar({
    titulo: 'Importar cópia de segurança',
    texto: `A cópia tem ${pl(alteracoes.length, 'valor mais recente', 'valores mais recentes')} do que os atuais, em ${pl(dias, 'dia', 'dias')}; ${pl(ignorados, 'valor mais antigo ou igual será ignorado', 'valores mais antigos ou iguais serão ignorados')}. Nenhum valor atual é apagado por não constar da cópia.${avisoDesc}${Sync.ativo ? ' Atenção: as alterações aplicam-se ao registo partilhado, para todos os utilizadores.' : ''}`,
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
  onRender();
}
