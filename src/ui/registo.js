import {
  AREAS, AREA_POR_ID, estiloCorArea, areasDoDia, areaEm, enfermariasEmVigor, estadoEstrutura,
  enfermariasDoDia, pareceDadosDoente, INDICADORES, MAX_OBS,
} from '../estrutura.js';
import {
  INICIAIS, pad, deIso, fmtCurta, fmtLonga, diaAbrev, nomeMes, ultimoDiaMes,
  rotuloRelativo, maiusc, feriado, ehFimSemana,
} from '../datas.js';
import {
  esc, fmtNum, pl, totalArea, totalServico, origemArea, divergeArea, divergeReal,
  enfComValor, manualArea, somaArea, temManual, obsArea, estadoRegisto,
  enfRegistadas, semContagens, textoArFa, ariaArFa, diasEmFalta, avisosPlausibilidade, JANELA_FALTAS,
} from '../calculos.js';
import { dados } from '../bd.js';
import { estado, getHoje, diaFechado } from '../estado.js';
import { Sync } from '../sync.js';

export const SVG = {
  esq: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  dir: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>',
};
const SVG_CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

export function blocoDataFixa() {
  const rel = rotuloRelativo(estado.data);
  return `<div class="data-fixa" id="dataFixa" aria-hidden="true" inert>
    <button class="icone" data-acao="dia-ant" aria-label="Dia anterior">${SVG.esq}</button>
    <div class="df-txt"><span class="df-longa">${maiusc(fmtLonga(estado.data))}</span><span class="df-curta">${maiusc(diaAbrev(estado.data))} ${fmtCurta(estado.data)}</span>${rel ? `<span class="df-rel"> · ${rel}</span>` : ''}</div>
    <button class="icone" data-acao="dia-seg" aria-label="Dia seguinte">${SVG.dir}</button>
  </div>`;
}

export function atualizarDataFixa() {
  const barra = document.getElementById('dataFixa');
  if (!barra) return;
  const app = document.getElementById('app');
  const caixa = app?.querySelector('.cartao.caixa-data');
  const topoEl = document.querySelector('.topo');
  const topo = topoEl ? topoEl.getBoundingClientRect().bottom : 64;
  document.documentElement.style.setProperty('--topo-fim', `${Math.max(0, Math.round(topo))}px`);
  const mostrar = !!caixa && caixa.getBoundingClientRect().bottom <= topo;
  if (mostrar === barra.classList.contains('visivel')) return;
  barra.classList.toggle('visivel', mostrar);
  barra.toggleAttribute('inert', !mostrar);
  barra.setAttribute('aria-hidden', String(!mostrar));
}

export function blocoData() {
  const rel = rotuloRelativo(estado.data);
  return `<section class="cartao caixa-data">
    <div class="data-nav">
      <button class="icone" data-acao="dia-ant" aria-label="Dia anterior">${SVG.esq}</button>
      <div class="data-txt"><div class="data-longa">${fmtLonga(estado.data)}</div><div class="data-sub">${[rel, feriado(estado.data) ? `Feriado: ${feriado(estado.data)}` : ''].filter(Boolean).join(' · ')}</div></div>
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

export function blocoCalendario() {
  if (!estado.calAberto) return '';
  const hoje = getHoje();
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
    const fer = feriado(s);
    const cls = ['cal-dia', er.cls !== 'vazio' ? 'com' : '', er.cls === 'parcial' ? 'parcial' : '', s === estado.data ? 'sel' : '', s === hoje ? 'hoje' : '', ehFimSemana(s) || fer ? 'fds' : ''].join(' ');
    const arfa = textoArFa(rec);
    cel += `<button class="${cls}" data-dia="${s}" ${fer ? `title="${fer}"` : ''} ${s === estado.data ? 'aria-current="date"' : ''} aria-label="${fmtLonga(s)}${fer ? ` (feriado: ${fer})` : ''}${t !== null ? `, ${pl(t, 'alta', 'altas')}` : ''}${arfa ? `, ${ariaArFa(rec)}` : ''}${er.cls === 'parcial' ? ', registo incompleto' : ''}"><span>${d}</span><small>${t !== null ? t : ''}</small><em class="cal-arfa">${arfa}</em></button>`;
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

// Dias por registar ou incompletos, com ligação direta a cada um.
function conteudoFaltas() {
  const lista = diasEmFalta(dados, getHoje(), estadoEstrutura.fechadosAte);
  if (!lista.length) return '';
  const semReg = lista.filter(x => x.cls === 'vazio').length, inc = lista.length - semReg;
  const partes = [semReg ? `${semReg} sem registo` : '', inc ? `${inc} ${inc === 1 ? 'incompleto' : 'incompletos'}` : ''].filter(Boolean).join(', ');
  return `<details class="cartao faltas" ${estado.faltasAbertas ? 'open' : ''}>
    <summary><b>${pl(lista.length, 'dia em falta', 'dias em falta')}</b> <small>${partes}</small></summary>
    <div class="chips">${lista.map(x => `<button type="button" class="chip-falta ${x.cls}" data-dia="${x.data}" aria-label="${fmtLonga(x.data)}: ${x.txt}">${diaAbrev(x.data)} ${fmtCurta(x.data).slice(0, 5)}${x.cls === 'parcial' ? ' ◐' : ''}</button>`).join('')}</div>
    <p class="info">Últimos ${JANELA_FALTAS} dias, até ontem, sem os períodos fechados. ◐ registo incompleto. Toque num dia para o abrir.</p>
  </details>`;
}

function stepper(campo, valor, rotulo, disabled = false) {
  const dis = disabled ? 'disabled' : '';
  return `<div class="stepper">
    <button type="button" data-passo="-1" data-campo="${campo}" aria-label="Diminuir ${esc(rotulo)}" ${dis}>−</button>
    <input type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="${campo}" value="${valor ?? ''}" placeholder="—" aria-label="${esc(rotulo)}" ${dis}>
    <button type="button" data-passo="1" data-campo="${campo}" aria-label="Aumentar ${esc(rotulo)}" ${dis}>+</button>
  </div>`;
}

function campoSimples(campo, valor, rotulo, disabled = false) {
  return `<input class="num" type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="${campo}" value="${valor ?? ''}" placeholder="—" aria-label="${esc(rotulo)}" ${disabled ? 'disabled' : ''}>`;
}

export function cartaoArea(a, rec, somenteLeitura = false) {
  const aberto = temManual(rec, a) || estado.manualAberto.has(a.id);
  const desenrolada = estado.areasAbertas.has(a.id);
  const listaEnf = enfermariasDoDia(a, rec, estado.data);
  const dis = somenteLeitura ? 'disabled' : '';
  const obsVal = obsArea(rec, a) ?? '';
  const linha = (rot, pEnf, pRet, pFda, id, rotAria, arq = false) => `<div class="linha3${arq ? ' linha-arq' : ''}">
      <span class="rot">${esc(rot)}${arq ? ' <small class="badge-arq">arq.</small>' : ''}</span>
      ${stepper(`${pEnf}:${id}`, rec?.[pEnf]?.[id], `Altas, ${rotAria}`, somenteLeitura)}
      ${campoSimples(`${pRet}:${id}`, rec?.[pRet]?.[id], `Altas retidas, ${rotAria}`, somenteLeitura)}
      ${campoSimples(`${pFda}:${id}`, rec?.[pFda]?.[id], `Fora de área, ${rotAria}`, somenteLeitura)}
    </div>`;
  return `<section class="cartao area ${desenrolada ? 'aberta' : ''}" style="${estiloCorArea(a)}">
    <header class="area-cab" data-desenrolar="${esc(a.id)}">
      <h2 class="area-h"><button type="button" class="area-botao" aria-expanded="${desenrolada}" aria-controls="corpo-${esc(a.id)}"><span class="area-nome">${esc(a.nome)}${a.ativa === false ? ' <small class="badge-arq">arquivada</small>' : ''}</span><span class="area-sub">${listaEnf.length ? listaEnf.map(e => esc(e[1])).join(' · ') : 'Sem enfermarias'}</span></button></h2>
      <div class="area-total"><span class="n" data-total-area="${esc(a.id)}">—</span><span class="origem" data-origem-area="${esc(a.id)}"></span></div>
      <span class="chev">${SVG_CHEV}</span>
    </header>
    <div class="area-mini">
      <span>Retidas <b data-tot-ret="${esc(a.id)}">—</b></span><span>Fora de área <b data-tot-fda="${esc(a.id)}">—</b></span>
      <span class="aviso-mini" data-aviso-mini="${esc(a.id)}" hidden>⚠ divergência</span>
      <span class="obs-mini" data-obs-mini="${esc(a.id)}" ${obsVal ? '' : 'hidden'} title="Tem observação">Obs.</span>
    </div>
    <div class="area-corpo" id="corpo-${esc(a.id)}" ${desenrolada ? '' : 'hidden'}>
      <div class="aviso" data-aviso-area="${esc(a.id)}" hidden></div>
      ${listaEnf.length ? `<div class="linha3 cab3"><button type="button" class="link ajuda-ind" data-acao="definicoes-ind">O que contar?</button><span>Altas</span><span>Retidas</span><span>Fora de área</span></div>
      ${listaEnf.map(([id, nome, meta]) => linha(nome, 'enf', 'ret', 'fda', id, nome, meta && meta.ativa === false)).join('')}` : '<p class="info" style="margin:6px 0">Sem enfermarias nesta área. O registo desta área só fica completo com o total manual.</p>'}
      <div class="obs-aviso" data-plaus="${esc(a.id)}" role="status" hidden></div>
      <div class="manual">
        <label class="interruptor"><input type="checkbox" data-manual-toggle="${esc(a.id)}" ${aberto ? 'checked' : ''} ${dis}><span class="pista"></span><span>Introduzir os totais da área manualmente</span></label>
        <div data-manual-linha="${esc(a.id)}" ${aberto ? '' : 'hidden'}>${linha(`Total ${a.id}`, 'man', 'mret', 'mfda', a.id, `total manual da ${a.nome}`)}</div>
      </div>
      <label class="obs-linha"><span>Obs.</span><input type="text" data-campo="obs:${esc(a.id)}" maxlength="${MAX_OBS}" value="${esc(obsVal)}" placeholder="Observações da área (opcional)" autocomplete="off" enterkeyhint="next" aria-label="Observações, ${esc(a.nome)}" ${dis}></label>
      <div class="obs-aviso" data-obs-aviso="${esc(a.id)}" ${pareceDadosDoente(obsVal) ? '' : 'hidden'}>⚠ Este texto contém uma sequência numérica longa (8–9 dígitos). Confirme que não inclui dados identificativos de doentes.</div>
      ${somenteLeitura ? '' : `<div class="area-rodape"><button type="button" class="link btn-area-zero" data-area-zero="${esc(a.id)}">Área sem altas (0)</button></div>`}
    </div>
  </section>`;
}

export function vistaRegisto() {
  const rec = dados.get(estado.data);
  const areasVis = areasDoDia(rec, estado.data);
  const fechado = diaFechado(estado.data);
  const leitor = Sync.leitor;
  const bloqueado = leitor || (fechado && Sync.ativo && !Sync.admin);
  const nLocais = leitor ? Sync.pendentesProprios().length : 0;
  const bannerFechado = leitor
    ? `<div class="aviso aviso-fechado" data-so-consulta>👁 Conta só de consulta: pode ver e exportar, mas não alterar o registo.${nLocais ? ` ⚠ Este dispositivo tem ${pl(nLocais, 'valor', 'valores')} que não ${nLocais === 1 ? 'está' : 'estão'} no registo partilhado: veja Definições → Conta e sincronização.` : ''}</div>`
    : fechado
    ? `<div class="aviso aviso-fechado">${bloqueado
      ? '🔒 Período fechado pelo administrador (apenas consulta).'
      : '🔒 Período fechado: como administrador, pode efetuar correções mediante confirmação.'}</div>`
    : '';
  const todasAbertas = areasVis.length > 0 && areasVis.every(a => estado.areasAbertas.has(a.id));
  return `${blocoDataFixa()}${blocoData()}${blocoCalendario()}${leitor ? '' : `<div id="diasFalta">${conteudoFaltas()}</div>`}${bannerFechado}
    <section class="cartao resumo-dia">
      <div><div class="rot">Altas do Serviço neste dia</div><div class="sub3" id="resumoInd"></div><div class="sub" id="resumoSub"></div></div>
      <div class="n" id="resumoTotal">—</div>
    </section>
    ${areasVis.map(a => cartaoArea(a, rec, bloqueado)).join('')}
    <div class="acoes-dia">
      <button class="btn sec" data-acao="desenrolar-todas">${todasAbertas ? 'Recolher todas as áreas' : 'Expandir todas as áreas'}</button>
      ${bloqueado ? '' : '<button class="btn sec" data-acao="sem-altas">Dia sem altas (todos os indicadores a 0)</button>'}
      ${Sync.ativo ? '<button class="btn sec" data-acao="historico-dia">Histórico de alterações do dia</button>' : ''}
      ${bloqueado ? '' : '<button class="btn perigo" data-acao="limpar-dia">Apagar registo do dia</button>'}
    </div>
    <p class="info" style="text-align:center">${bloqueado ? '' : 'Os valores são guardados automaticamente. '}Um campo vazio («—») significa «não registado»${bloqueado ? '' : '; para indicar zero, introduza 0'}. Toque ou clique no título de uma área para mostrar ou ocultar as enfermarias.</p>`;
}

export function atualizarResumo() {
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
      : `${i.nome}: total manual ${manualArea(rec, a, i.k)}; a soma das enfermarias está incompleta (${enfComValor(rec, a, i.k)}/${areaEm(a, estado.data).enf.length}).`).join(' ') + (div.length ? ' Prevalece o total manual.' : '');
    elA.classList.toggle('suave', !div.some(i => divergeReal(rec, a, i.k)));
    q(`[data-aviso-mini="${a.id}"]`).hidden = !INDICADORES.some(i => divergeReal(rec, a, i.k));
    const elPl = q(`[data-plaus="${a.id}"]`);
    if (elPl) {
      const pls = avisosPlausibilidade(rec, a, dados);
      elPl.hidden = !pls.length;
      elPl.textContent = pls.length ? `⚠ Confirme: ${pls.join(' ')}` : '';
    }
    const obsTxt = obsArea(rec, a);
    q(`[data-obs-mini="${a.id}"]`).hidden = !obsTxt;
    const elObsAv = q(`[data-obs-aviso="${a.id}"]`);
    if (elObsAv) elObsAv.hidden = !pareceDadosDoente(obsTxt);
  }
  const elFaltas = q('#diasFalta');
  if (elFaltas) { const h = conteudoFaltas(); if (elFaltas.dataset.html !== h) { elFaltas.innerHTML = h; elFaltas.dataset.html = h; } }
  const ts = totalServico(rec);
  const elTot = q('#resumoTotal');
  if (!elTot) return;
  elTot.textContent = fmtNum(ts);
  q('#resumoInd').textContent = !semContagens(rec) ? `Retidas: ${fmtNum(totalServico(rec, AREAS, 'ret'))} · Fora de área: ${fmtNum(totalServico(rec, AREAS, 'fda'))}` : '';
  const er = estadoRegisto(rec);
  const temObs = AREAS.some(a => obsArea(rec, a));
  q('#resumoSub').textContent = er.cls === 'vazio'
    ? (temObs ? 'Ainda sem registo (apenas observações)' : 'Ainda sem registo')
    : `${er.completo ? 'Registo completo' : `Registo incompleto: ${er.n} de ${er.N} áreas completas`} · ${enfRegistadas(rec)} de ${enfermariasEmVigor(rec, estado.data).length} enfermarias`;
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

export function areaTemValores(rec, area) {
  return !!rec && (
    enfermariasDoDia(area, rec).some(([id]) => ['enf', 'ret', 'fda'].some(p => rec[p]?.[id] !== undefined))
    || temManual(rec, area)
  );
}
export { AREA_POR_ID };
