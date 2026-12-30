import {
  AREAS, ENF, INDICADORES, enfermariasEmVigor, estiloCorArea,
  areasDoDia, areasDoPeriodo, enfermariasDoPeriodo,
} from '../estrutura.js';
import {
  MESES, pad, fmtCurta, fmtLonga, diaAbrev, nomeMes, ultimoDiaMes,
  somaDias, rotuloSemana,
} from '../datas.js';
import {
  esc, fmtNum, fmtMedia, pl, valorEnf, totalArea, manualArea,
  somaArea, totalServico, divergeArea, divergeReal, origemArea, obsArea,
  enfRegistadas, estadoRegisto, semContagens, estatisticasPeriodo,
  comparacaoPeriodo, diasComparaveis, mediasSemanaFds, semAcentos, fmtRacio,
  diasHomologos, diasParaMedia, altasPorCama,
} from '../calculos.js';
import { dados } from '../bd.js';
import { estado, getHoje } from '../estado.js';
import { Sync } from '../sync.js';
import { SVG, blocoData, blocoCalendario } from './registo.js';

export function grelhaInd(itens, max) {
  return `<div class="grelha-ind">
    <div class="gi-cab"><span></span><span></span><span>Altas</span><span>Retidas</span><span>Fora de área</span></div>
    ${itens.map(it => `<div class="gi-linha" style="--cor:${it.cor}">
      <span class="gi-nome">${it.ponto ? '<i class="ponto"></i>' : ''}${esc(it.nome)}</span>
      <div class="barra"><i style="width:${it.alt && max ? Math.max(3, Math.round(it.alt / max * 100)) : 0}%"></i></div>
      <b>${fmtNum(it.alt)}</b><span>${fmtNum(it.ret)}</span><span>${fmtNum(it.fda)}</span></div>`).join('')}
  </div>`;
}

const itemEnf = (rec, id, ponto = false, cor = null) => ({
  nome: ENF[id]?.nome || id,
  cor: cor || ENF[id]?.area?.cor || '#0b4f5c',
  ponto,
  alt: valorEnf(rec, id),
  ret: valorEnf(rec, id, 'ret'),
  fda: valorEnf(rec, id, 'fda'),
});

// Gráfico de barras leve em SVG (zero dependências externas, acessível e compatível com tema claro/escuro).
export function graficoSvg(pontos, titulo = 'Evolução das altas', soCompletos = false) {
  if (!pontos.length) return '';
  const vals = pontos.map(p => p.v ?? 0);
  const max = Math.max(1, ...vals);
  const comValor = pontos.filter(p => p.v !== null && p.v !== undefined && !(soCompletos && p.parcial));
  const media = comValor.length ? comValor.reduce((a, p) => a + p.v, 0) / comValor.length : null;
  const W = 540, H = 136, pL = 28, pR = 8, pT = 14, pB = 22;
  const gW = W - pL - pR, gH = H - pT - pB;
  const step = gW / pontos.length;
  const bW = Math.max(3, Math.min(28, step * 0.68));
  const y = v => pT + gH - (v / max) * gH;
  const barras = pontos.map((p, i) => {
    const cx = pL + i * step + step / 2;
    const val = p.v;
    const bh = val !== null && val !== undefined ? Math.max(2, (val / max) * gH) : 0; // o zero fica com um traço na base
    const by = pT + gH - bh;
    const rot = p.rotulo || '';
    const mostraRot = pontos.length <= 12 || i === 0 || i === pontos.length - 1 || i % 5 === 0;
    return `${val !== null && val !== undefined ? `<rect class="graf-barra${val === 0 ? ' zero' : ''}${p.parcial ? ' parcial' : ''}" x="${(cx - bW / 2).toFixed(1)}" y="${by.toFixed(1)}" width="${bW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2"><title>${esc(p.tip || rot)}: ${val}</title></rect>` : ''}
      ${mostraRot ? `<text class="graf-lbl" x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(rot)}</text>` : ''}`;
  }).join('');
  const linhaMedia = media !== null
    ? `<line class="graf-media" x1="${pL}" y1="${y(media).toFixed(1)}" x2="${W - pR}" y2="${y(media).toFixed(1)}"/>`
    : '';
  return `<figure class="graf-wrap" aria-label="${esc(titulo)}">
    <svg class="grafico-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">
      <line class="graf-eixo" x1="${pL}" y1="${pT + gH}" x2="${W - pR}" y2="${pT + gH}"/>
      <text class="graf-lbl" x="${pL - 4}" y="${pT + 4}" text-anchor="end">${max}</text>
      <text class="graf-lbl" x="${pL - 4}" y="${pT + gH}" text-anchor="end">0</text>
      ${linhaMedia}${barras}
    </svg>
    ${media !== null ? `<figcaption>Linha tracejada: média (${fmtMedia(media)}/${soCompletos ? 'dia completo' : 'ponto com valor'}).${pontos.some(p => p.v === 0) ? ' Traço na base: 0 altas.' : ''}</figcaption>` : ''}
  </figure>`;
}

function blocoComparacao(comp, rotulo) {
  if (!comp) return '';
  const delta = Math.round(comp.delta * 10) / 10;
  const sinal = delta > 0 ? '+' : '';
  const pctTxt = comp.pct !== null ? ` (${comp.pct > 0 ? '+' : ''}${comp.pct}%)` : '';
  const dif = delta === 0 ? 'Média diária sem variação' : `${sinal}${fmtMedia(delta)} altas/dia${pctTxt}`;
  return `<div class="comparacao">${dif} face ${rotulo} (${fmtMedia(comp.mediaAnterior)}/dia)</div>`;
}

// Comparação com o mesmo período do ano anterior. Sem registos nesse período, di-lo, se os dados estiverem confirmados.
function blocoHomologo(dias, dHom, nomePeriodo) {
  const cmp = diasComparaveis(dias, dHom, getHoje(), dados);
  if (!cmp.atual.length) return '';
  const anterior = cmp.parcial ? diasHomologos(cmp.atual) : dHom;
  const stats = ds => estatisticasPeriodo(diasParaMedia(ds, dados, estado.soCompletos), dados);
  const ant = stats(anterior);
  if (!ant.nAlt) {
    return Sync.periodoPorConfirmar(dHom[0], dHom[dHom.length - 1]) ? ''
      : `<div class="sub" data-homologo>Sem ${estado.soCompletos ? 'dias completos' : 'registos'} em ${cmp.parcial ? 'igual período de ' : ''}${nomePeriodo} para comparar.</div>`;
  }
  const comp = comparacaoPeriodo(stats(cmp.atual), ant);
  return comp ? `<div data-homologo>${blocoComparacao(comp, `a ${cmp.parcial ? 'igual período de ' : ''}${nomePeriodo}`)}</div>` : '';
}

const opcaoCompletos = () => `<label class="interruptor opcao-completos"><input type="checkbox" id="soCompletos" ${estado.soCompletos ? 'checked' : ''}><span class="pista"></span><span>Médias só com dias completos</span></label>`;
const textoMedia = (media, nFora) => `média de ${media} altas por dia ${estado.soCompletos ? 'completo' : 'com registo'}${estado.soCompletos && nFora ? ` (${pl(nFora, 'dia incompleto excluído', 'dias incompletos excluídos')})` : ''}`;

function blocoCamas(dias, ids, titulo) {
  const linhas = altasPorCama(dias, dados, ids).filter(l => l.dias);
  const com = linhas.filter(l => l.camas), sem = linhas.filter(l => !l.camas);
  if (!com.length) {
    return Sync.admin || !Sync.disponivel ? `<h2 class="tit-seccao">Altas por cama ${titulo}</h2><section class="cartao"><p class="info" data-sem-lotacao>Para ver as altas por cama, indique a lotação de cada enfermaria em Definições → Estrutura do Serviço.</p></section>` : '';
  }
  const nome = l => esc(ENF[l.id]?.nome || l.id);
  return `<h2 class="tit-seccao">Altas por cama ${titulo}</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab tab-camas">
      <thead><tr><th scope="col">Enfermaria</th><th scope="col">Camas</th><th scope="col">Dias</th><th scope="col">Altas</th><th scope="col">Altas por cama</th></tr></thead>
      <tbody>${com.sort((a, b) => b.racio - a.racio).map(l => `<tr data-camas="${esc(l.id)}"><td>${nome(l)}</td><td>${l.camas}</td><td>${l.dias}</td><td>${l.altas}</td><td class="tot">${fmtRacio(l.racio)}</td></tr>`).join('')}</tbody>
    </table></div><p class="info">Altas registadas na enfermaria ÷ lotação atual. «Dias» são os dias com altas registadas na enfermaria: só são comparáveis enfermarias com um número de dias semelhante.${sem.length ? ` Sem lotação indicada: ${sem.map(nome).join(', ')}.` : ''}</p></section>`;
}

function blocoUteisFds(dias) {
  const m = mediasSemanaFds(diasParaMedia(dias, dados, estado.soCompletos), dados);
  if (!m.uteis.dias && !m.fds.dias) return '';
  return `<section class="cartao grelha-uteis">
    <div><span class="gu-rot">Dias úteis (exceto feriados)</span><b class="gu-val">${fmtMedia(m.uteis.media)}</b><small>${pl(m.uteis.dias, 'dia', 'dias')} · ${pl(m.uteis.soma, 'alta', 'altas')}</small></div>
    <div><span class="gu-rot">Fins de semana e feriados</span><b class="gu-val">${fmtMedia(m.fds.media)}</b><small>${pl(m.fds.dias, 'dia', 'dias')} · ${pl(m.fds.soma, 'alta', 'altas')}</small></div>
  </section>`;
}

const itemObs = (data, area, txt) => `<li><button type="button" class="obs-botao" data-dia="${data}"><span class="obs-quando">${fmtCurta(data)}</span> <b class="obs-area" style="${estiloCorArea(area)}">${esc(area.nome)}</b> · ${esc(txt)}</button></li>`;

export function blocoPesquisaObs() {
  const q = semAcentos(estado.obsBusca).trim();
  const areaF = estado.obsAreaFiltro || '';
  const todas = [];
  for (const [s, rec] of dados.entries()) {
    for (const a of AREAS) {
      if (areaF && a.id !== areaF) continue;
      const txt = obsArea(rec, a);
      if (!txt) continue;
      if (q && !semAcentos(txt).includes(q) && !fmtCurta(s).includes(q) && !semAcentos(a.nome).includes(q)) continue;
      todas.push({ data: s, area: a, txt });
    }
  }
  todas.sort((x, y) => y.data.localeCompare(x.data));
  const visiveis = todas.slice(0, 30);
  return `<h2 class="tit-seccao">Pesquisar observações</h2>
    <section class="cartao obs-pesquisa">
      <div class="obs-pesquisa-bar">
        <input type="search" id="obsBusca" value="${esc(estado.obsBusca || '')}" placeholder="Procurar texto ou data (ex.: obras, UCIMI)…" aria-label="Pesquisar observações">
        <select id="obsAreaFiltro" aria-label="Filtrar por área">
          <option value="">Todas as áreas</option>
          ${AREAS.map(a => `<option value="${esc(a.id)}" ${areaF === a.id ? 'selected' : ''}>${esc(a.nome)}${a.ativa === false ? ' (arq.)' : ''}</option>`).join('')}
        </select>
      </div>
      <div id="obsResultados" class="obs-resultados">
        ${visiveis.length
          ? `<ul class="lista-obs">${visiveis.map(o => itemObs(o.data, o.area, o.txt)).join('')}</ul>${todas.length > 30 ? `<p class="info">A mostrar as 30 mais recentes de ${todas.length}.</p>` : ''}`
          : '<p class="info" style="margin:8px 0 0">Sem observações correspondentes.</p>'}
      </div>
    </section>`;
}

function vistaTotaisDia() {
  const rec = dados.get(estado.data);
  if (semContagens(rec) && !AREAS.some(a => obsArea(rec, a))) {
    return `<section class="cartao vazio"><div class="grande">📋</div><p>Não existe registo para ${fmtLonga(estado.data)}.</p>
      <button class="btn" data-tab="registo">Registar este dia</button></section>`;
  }
  const areasVis = areasDoDia(rec, estado.data);
  const ts = totalServico(rec);
  const heroi = `<section class="cartao heroi">
    <div class="rot">Total de altas do Serviço</div>
    <div class="n">${fmtNum(ts)}</div>
    <div class="ind-heroi"><span>Altas retidas <b>${fmtNum(totalServico(rec, AREAS, 'ret'))}</b></span><span>Fora de área <b>${fmtNum(totalServico(rec, AREAS, 'fda'))}</b></span></div>
    <div class="sub">${estadoRegisto(rec).txt} · ${enfRegistadas(rec)} de ${enfermariasEmVigor(rec, estado.data).length} enfermarias registadas</div>
    <div class="chips-areas">${areasVis.map(a => `<span>${esc(a.nome)}: ${fmtNum(totalArea(rec, a))}</span>`).join('')}</div>
  </section>`;
  const idsDia = areasVis.flatMap(a => enfermariasDoPeriodo(a, [estado.data], dados).map(([id]) => id));
  const maxEnf = Math.max(1, ...idsDia.map(id => valorEnf(rec, id) ?? 0));
  const areas = areasVis.map(a => {
    const div = INDICADORES.filter(i => divergeArea(rec, a, i.k));
    const real = div.some(i => divergeReal(rec, a, i.k));
    const nota = div.length ? `<p class="info">${div.map(i => `${i.nome}: ${origemArea(rec, a, i.k)}; soma das enfermarias ${somaArea(rec, a, i.k)}, total manual ${manualArea(rec, a, i.k)}`).join(' · ')}</p>` : '';
    const enfs = enfermariasDoPeriodo(a, [estado.data], dados);
    return `<section class="cartao area-tot" style="${estiloCorArea(a)}">
      <div class="area-tot-cab"><h3>${esc(a.nome)}${a.ativa === false ? ' <small class="badge-arq">arq.</small>' : ''}</h3><span class="n">${fmtNum(totalArea(rec, a))}</span></div>
      <span class="selo ${real ? 'aviso-selo' : ''}">${origemArea(rec, a)}</span>
      <div class="area-mini" style="margin-bottom:4px"><span>Retidas <b>${fmtNum(totalArea(rec, a, 'ret'))}</b></span><span>Fora de área <b>${fmtNum(totalArea(rec, a, 'fda'))}</b></span></div>
      ${grelhaInd(enfs.map(([id]) => itemEnf(rec, id)), maxEnf)}${nota}
      ${obsArea(rec, a) ? `<p class="obs-tot"><b>Obs.:</b> ${esc(obsArea(rec, a))}</p>` : ''}
    </section>`;
  }).join('');
  const porEnf = areasVis.flatMap(a => enfermariasDoPeriodo(a, [estado.data], dados).map(([id]) => itemEnf(rec, id, true, a.cor))).sort((x, y) => (y.alt ?? -1) - (x.alt ?? -1));
  return `${heroi}
    <h2 class="tit-seccao">Por área, com discriminação por enfermaria</h2>
    <div class="grelha-areas">${areas}</div>
    <h2 class="tit-seccao">Por enfermaria</h2>
    <section class="cartao">${grelhaInd(porEnf, maxEnf)}</section>`;
}

function vistaTotaisPeriodo(dias, cabecalho, txt, diasAnterior = null, homologo = null) {
  const linhas = [];
  // s: soma de todos os dias; ms e n: soma e número de dias que contam para a média.
  const acc = () => ({ s: 0, ms: 0, n: 0 });
  const junta = (o, v, conta) => { if (v !== null) { o.s += v; if (conta) { o.ms += v; o.n++; } } };
  const areasVis = areasDoPeriodo(dias, dados);
  const enfsPeriodo = [...new Set(areasVis.flatMap(a => enfermariasDoPeriodo(a, dias, dados).map(([id]) => id)))];
  const somaA = Object.fromEntries(INDICADORES.map(i => [i.k, Object.fromEntries(areasVis.map(a => [a.id, acc()]))]));
  const somaE = Object.fromEntries(INDICADORES.map(i => [i.k, Object.fromEntries(enfsPeriodo.map(id => [id, acc()]))]));
  const somaT = Object.fromEntries(INDICADORES.map(i => [i.k, acc()]));
  const pontosGraf = [];
  let nDias = 0, nInc = 0, nObs = 0;
  for (const s of dias) {
    const rec = dados.get(s);
    const obsDia = areasVis.filter(a => obsArea(rec, a));
    nObs += obsDia.length;
    const er = estadoRegisto(rec);
    pontosGraf.push({
      rotulo: txt.rotGraf ? txt.rotGraf(s) : s.slice(8),
      tip: fmtCurta(s),
      v: er.cls === 'vazio' ? null : totalServico(rec, AREAS, 'alt'),
      parcial: er.cls === 'parcial',
    });
    if (er.cls === 'vazio') continue;
    nDias++;
    if (!er.completo) nInc++;
    const conta = er.completo || !estado.soCompletos;
    const t = {};
    INDICADORES.forEach(i => {
      t[i.k] = totalServico(rec, AREAS, i.k); junta(somaT[i.k], t[i.k], conta);
      areasVis.forEach(a => junta(somaA[i.k][a.id], totalArea(rec, a, i.k), conta));
      enfsPeriodo.forEach(id => junta(somaE[i.k][id], valorEnf(rec, id, i.k), conta));
    });
    linhas.push(`<tr data-dia="${s}"><td><button type="button" class="linha-botao" aria-label="Abrir ${fmtLonga(s)}">${txt.rotDia(s)} <small style="color:var(--suave)">${diaAbrev(s)}</small></button>${obsDia.length ? ` <span class="marca-obs" title="Com observações" aria-label="Com observações">✎</span>` : ''}${er.completo ? '' : ` <span class="marca-inc" title="${er.txt}" aria-label="${er.txt}">◐</span>`}</td>${areasVis.map(a => `<td class="${manualArea(rec, a) !== null ? 'man' : ''}">${fmtNum(totalArea(rec, a))}</td>`).join('')}<td class="tot">${fmtNum(t.alt)}</td><td class="sep">${fmtNum(t.ret)}</td><td>${fmtNum(t.fda)}</td></tr>`);
  }
  const cab = cabecalho(`${pl(nDias, 'dia de registo', 'dias de registo')}${nInc ? ` (${nInc} ${nInc === 1 ? 'incompleto' : 'incompletos'})` : ''}`);
  const obs = dias.flatMap(s => areasVis.filter(a => obsArea(dados.get(s), a)).map(a => itemObs(s, a, obsArea(dados.get(s), a))));
  const blocoObs = obs.length ? `<h2 class="tit-seccao">Observações ${txt.doPeriodo}</h2><section class="cartao"><ul class="lista-obs">${obs.join('')}</ul></section>` : '';
  if (!nDias) return `${cab}<section class="cartao vazio"><div class="grande">🗓️</div><p>Sem registos ${txt.nestePeriodo}.</p></section>${blocoObs}`;
  const media = o => o.n ? fmtMedia(o.ms / o.n) : '—';
  const maxE = Math.max(1, ...Object.values(somaE.alt).map(o => o.s));
  const maxA = Math.max(1, ...Object.values(somaA.alt).map(o => o.s));
  const cmp = diasAnterior ? diasComparaveis(dias, diasAnterior, getHoje(), dados) : null;
  const comp = cmp ? comparacaoPeriodo(...[cmp.atual, cmp.anterior].map(ds => estatisticasPeriodo(diasParaMedia(ds, dados, estado.soCompletos), dados))) : null;
  return `${cab}
    <section class="cartao heroi"><div class="rot">Total de altas do Serviço ${txt.noPeriodo}</div><div class="n">${somaT.alt.s}</div>
      <div class="ind-heroi"><span>Altas retidas <b>${somaT.ret.s}</b></span><span>Fora de área <b>${somaT.fda.s}</b></span></div>
      <div class="sub">${textoMedia(media(somaT.alt), nInc)}</div>
      ${blocoComparacao(comp, cmp?.parcial ? txt.rotAnteriorParcial : txt.rotAnterior)}
      ${homologo ? blocoHomologo(dias, homologo.dias, homologo.nome) : ''}
      <div class="chips-areas">${areasVis.map(a => `<span>${esc(a.nome)}: ${somaA.alt[a.id].s}</span>`).join('')}</div></section>
    ${opcaoCompletos()}
    ${blocoUteisFds(dias)}
    <h2 class="tit-seccao">Evolução diária</h2>
    <section class="cartao">${graficoSvg(pontosGraf, `Altas ${txt.noPeriodo}`, estado.soCompletos)}</section>
    <h2 class="tit-seccao">Totais diários</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab">
      <thead><tr><th scope="col">Dia</th>${areasVis.map(a => `<th scope="col" title="${esc(a.nome)}">${esc(a.id)}</th>`).join('')}<th scope="col">Altas</th><th scope="col" class="sep">Retidas</th><th scope="col">Fora de área</th></tr></thead>
      <tbody>${linhas.join('')}</tbody>
      <tfoot><tr><td>Total</td>${areasVis.map(a => `<td>${somaA.alt[a.id].s}</td>`).join('')}<td>${somaT.alt.s}</td><td class="sep">${somaT.ret.s}</td><td>${somaT.fda.s}</td></tr>
      <tr><td>Média/dia</td>${areasVis.map(a => `<td>${media(somaA.alt[a.id])}</td>`).join('')}<td>${media(somaT.alt)}</td><td class="sep">${media(somaT.ret)}</td><td>${media(somaT.fda)}</td></tr></tfoot>
    </table></div><p class="info">Colunas das áreas (${areasVis.map(a => esc(a.id)).join(', ')}): altas por área; * total da área introduzido manualmente; ◐ registo incompleto (nem todas as áreas têm total completo). Média/dia: soma da coluna ÷ número de dias${estado.soCompletos ? ' completos' : ''} com valor nessa coluna. ${nObs ? ' ✎ dia com observações.' : ''} Toque ou clique num dia para o abrir.</p></section>
    <h2 class="tit-seccao">Por área ${txt.noPeriodo}</h2>
    <section class="cartao">${grelhaInd(areasVis.map(a => ({ nome: a.nome, cor: a.cor, ponto: true, alt: somaA.alt[a.id].s, ret: somaA.ret[a.id].s, fda: somaA.fda[a.id].s })), maxA)}
      <p class="info">Soma dos totais diários de cada área (incluindo totais introduzidos manualmente).</p></section>
    <h2 class="tit-seccao">Por enfermaria ${txt.noPeriodo}</h2>
    <section class="cartao">${grelhaInd(enfsPeriodo.map(id => ({ nome: ENF[id]?.nome || id, cor: ENF[id]?.area?.cor || '#0b4f5c', ponto: true, alt: somaE.alt[id].s, ret: somaE.ret[id].s, fda: somaE.fda[id].s })), maxE)}
      <p class="info">Soma dos valores registados por enfermaria (não inclui totais de área introduzidos apenas manualmente).</p></section>
    ${blocoCamas(dias, enfsPeriodo, txt.noPeriodo)}${blocoObs}`;
}

function vistaTotaisMes() {
  const { ano, mes } = estado.mesCal;
  const dias = Array.from({ length: ultimoDiaMes(ano, mes) }, (_, i) => `${ano}-${pad(mes + 1)}-${pad(i + 1)}`);
  const dAnt = new Date(ano, mes - 1, 1);
  const diasAnt = Array.from({ length: ultimoDiaMes(dAnt.getFullYear(), dAnt.getMonth()) }, (_, i) => `${dAnt.getFullYear()}-${pad(dAnt.getMonth() + 1)}-${pad(i + 1)}`);
  return vistaTotaisPeriodo(dias, sub => `<div class="cal-cab cartao" style="margin-bottom:12px">
      <button class="icone" data-acao="mes-ant" aria-label="Mês anterior">${SVG.esq}</button>
      <h2>${nomeMes(ano, mes)}<small>${sub}</small></h2>
      <button class="icone" data-acao="mes-seg" aria-label="Mês seguinte">${SVG.dir}</button></div>`,
  { rotDia: s => s.slice(8), rotGraf: s => s.slice(8), noPeriodo: 'no mês', nestePeriodo: 'neste mês', doPeriodo: 'do mês', rotAnterior: 'ao mês anterior', rotAnteriorParcial: 'a igual período do mês anterior' }, diasAnt, { dias: diasHomologos(dias), nome: nomeMes(ano - 1, mes) });
}

function vistaTotaisSemana() {
  const sem = rotuloSemana(estado.data);
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(sem.de, i));
  const diasAnt = Array.from({ length: 7 }, (_, i) => somaDias(sem.de, i - 7));
  return vistaTotaisPeriodo(dias, sub => `<div class="cal-cab cartao" style="margin-bottom:12px">
      <button class="icone" data-acao="sem-ant" aria-label="Semana anterior">${SVG.esq}</button>
      <h2>${sem.titulo}<small>${sem.intervalo} · ${sub}</small></h2>
      <button class="icone" data-acao="sem-seg" aria-label="Semana seguinte">${SVG.dir}</button></div>`,
  { rotDia: s => `${s.slice(8)}/${s.slice(5, 7)}`, rotGraf: s => diaAbrev(s), noPeriodo: 'na semana', nestePeriodo: 'nesta semana', doPeriodo: 'da semana', rotAnterior: 'à semana anterior', rotAnteriorParcial: 'a igual período da semana anterior' }, diasAnt);
}

function vistaTotaisAno() {
  const ano = estado.mesCal.ano;
  const diasAno = [];
  for (let m = 0; m < 12; m++) {
    const n = ultimoDiaMes(ano, m);
    for (let d = 1; d <= n; d++) diasAno.push(`${ano}-${pad(m + 1)}-${pad(d)}`);
  }
  const areasVis = areasDoPeriodo(diasAno, dados);
  const linhasMes = [];
  const pontosMes = [];
  let totAlt = 0, totRet = 0, totFda = 0, nDias = 0;
  const somaA = Object.fromEntries(areasVis.map(a => [a.id, 0]));
  for (let m = 0; m < 12; m++) {
    const n = ultimoDiaMes(ano, m);
    const diasMes = Array.from({ length: n }, (_, i) => `${ano}-${pad(m + 1)}-${pad(i + 1)}`);
    const st = estatisticasPeriodo(diasMes, dados);
    pontosMes.push({ rotulo: MESES[m].slice(0, 3), tip: `${MESES[m]} de ${ano}`, v: st.nAlt ? st.totalAlt : null });
    if (!st.nAlt && !st.nRet && !st.nFda) continue;
    nDias += st.nAlt; totAlt += st.totalAlt; totRet += st.totalRet; totFda += st.totalFda;
    const porA = Object.fromEntries(areasVis.map(a => [a.id, 0]));
    for (const s of diasMes) {
      const r = dados.get(s);
      if (semContagens(r)) continue;
      areasVis.forEach(a => { const t = totalArea(r, a); if (t !== null) { porA[a.id] += t; somaA[a.id] += t; } });
    }
    linhasMes.push(`<tr data-mes="${ano}-${pad(m + 1)}"><td><button type="button" class="linha-botao" aria-label="Abrir ${MESES[m]} de ${ano}">${MESES[m].slice(0, 3)}. <small style="color:var(--suave)">(${st.nAlt}d)</small></button></td>${areasVis.map(a => `<td>${porA[a.id]}</td>`).join('')}<td class="tot">${st.totalAlt}</td><td class="sep">${st.totalRet}</td><td>${st.totalFda}</td></tr>`);
  }
  const diasComRegisto = diasAno.filter(d => !semContagens(dados.get(d)));
  const nInc = diasComRegisto.length - diasParaMedia(diasComRegisto, dados, true).length;
  const stMedia = estatisticasPeriodo(diasParaMedia(diasAno, dados, estado.soCompletos), dados);
  const cab = `<div class="cal-cab cartao" style="margin-bottom:12px">
    <button class="icone" data-acao="ano-ant" aria-label="Ano anterior">${SVG.esq}</button>
    <h2>Ano de ${ano}<small>${pl(nDias, 'dia de registo', 'dias de registo')}</small></h2>
    <button class="icone" data-acao="ano-seg" aria-label="Ano seguinte">${SVG.dir}</button></div>`;
  if (!nDias) return `${cab}<section class="cartao vazio"><div class="grande">📆</div><p>Sem registos em ${ano}.</p></section>`;
  const enfsPeriodo = [...new Set(areasVis.flatMap(a => enfermariasDoPeriodo(a, diasAno, dados).map(([id]) => id)))];
  const somaE = Object.fromEntries(INDICADORES.map(i => [i.k, Object.fromEntries(enfsPeriodo.map(id => [id, 0]))]));
  for (const s of diasAno) {
    const rec = dados.get(s);
    if (semContagens(rec)) continue;
    INDICADORES.forEach(i => enfsPeriodo.forEach(id => { const v = valorEnf(rec, id, i.k); if (v !== null) somaE[i.k][id] += v; }));
  }
  const maxE = Math.max(1, ...Object.values(somaE.alt));
  return `${cab}
    <section class="cartao heroi"><div class="rot">Total de altas do Serviço em ${ano}</div><div class="n">${totAlt}</div>
      <div class="ind-heroi"><span>Altas retidas <b>${totRet}</b></span><span>Fora de área <b>${totFda}</b></span></div>
      <div class="sub">${textoMedia(fmtMedia(stMedia.nAlt ? stMedia.totalAlt / stMedia.nAlt : null), nInc)}</div>
      ${blocoHomologo(diasAno, diasHomologos(diasAno), String(ano - 1))}
      <div class="chips-areas">${areasVis.map(a => `<span>${esc(a.nome)}: ${somaA[a.id]}</span>`).join('')}</div></section>
    ${opcaoCompletos()}
    ${blocoUteisFds(diasAno)}
    <h2 class="tit-seccao">Evolução mensal</h2>
    <section class="cartao">${graficoSvg(pontosMes, `Altas mensais em ${ano}`)}</section>
    <h2 class="tit-seccao">Totais mensais</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab">
      <thead><tr><th scope="col">Mês</th>${areasVis.map(a => `<th scope="col" title="${esc(a.nome)}">${esc(a.id)}</th>`).join('')}<th scope="col">Altas</th><th scope="col" class="sep">Retidas</th><th scope="col">Fora de área</th></tr></thead>
      <tbody>${linhasMes.join('')}</tbody>
      <tfoot><tr><td>Total</td>${areasVis.map(a => `<td>${somaA[a.id]}</td>`).join('')}<td>${totAlt}</td><td class="sep">${totRet}</td><td>${totFda}</td></tr></tfoot>
    </table></div><p class="info">Toque ou clique num mês para abrir o respetivo resumo mensal.</p></section>
    <h2 class="tit-seccao">Por enfermaria em ${ano}</h2>
    <section class="cartao">${grelhaInd(enfsPeriodo.map(id => ({ nome: ENF[id]?.nome || id, cor: ENF[id]?.area?.cor || '#0b4f5c', ponto: true, alt: somaE.alt[id], ret: somaE.ret[id], fda: somaE.fda[id] })), maxE)}</section>
    ${blocoCamas(diasAno, enfsPeriodo, `em ${ano}`)}`;
}

export function vistaTotais() {
  const seg = `<div class="segmentado" role="group" aria-label="Período dos totais">
    <button data-seg="dia" class="${estado.vistaTotais === 'dia' ? 'ativo' : ''}">Dia</button>
    <button data-seg="semana" class="${estado.vistaTotais === 'semana' ? 'ativo' : ''}">Semana</button>
    <button data-seg="mes" class="${estado.vistaTotais === 'mes' ? 'ativo' : ''}">Mês</button>
    <button data-seg="ano" class="${estado.vistaTotais === 'ano' ? 'ativo' : ''}">Ano</button></div>`;
  const corpo = estado.vistaTotais === 'ano' ? vistaTotaisAno()
    : estado.vistaTotais === 'mes' ? vistaTotaisMes()
    : estado.vistaTotais === 'semana' ? vistaTotaisSemana()
    : blocoData() + blocoCalendario() + vistaTotaisDia();
  return seg + corpo + blocoPesquisaObs();
}
