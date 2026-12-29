import { INDICADORES, estiloCorArea, temValorArea, areasDoPeriodo, enfermariasDoPeriodo } from '../estrutura.js';
import { deIso, iso, pad, somaDias, inicioSemana, periodoValido } from '../datas.js';
import { esc, pl } from '../calculos.js';
import { dados } from '../bd.js';
import { estado, getHoje } from '../estado.js';
import { Sync } from '../sync.js';
import { construirTabelas, podePartilhar } from '../exportar.js';

let onRenderRemoto = () => {};
export function configurarVistaExportar(fn) { onRenderRemoto = fn; }

export function atalhosPeriodo() {
  const hoje = getHoje();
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

export function vistaExportar() {
  const f = estado.exp;
  const at = atalhosPeriodo();
  const datasValidas = [];
  if (f.de <= f.ate && periodoValido(f)) {
    for (let d = f.de; d <= f.ate; d = somaDias(d, 1)) datasValidas.push(d);
  }
  const areasVis = areasDoPeriodo(datasValidas, dados);
  const areasSel = areasVis.filter(a => f.areas.has(a.id));
  const areasFora = areasVis.filter(a => !f.areas.has(a.id) && datasValidas.some(d => temValorArea(dados.get(d), a)));
  if (Sync.ativo && f.de <= f.ate && periodoValido(f) && f.de < Sync.corte) {
    Sync.garantirPeriodo(f.de, f.ate).then(mudou => { if (mudou && estado.tab === 'exportar') onRenderRemoto(); });
  }
  const tabs = construirTabelas(f);
  const tab = tabs[0] || { nComRegisto: 0, nExcluidos: 0, temIncompletos: false };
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
      <div class="chips">${areasVis.map(a => `<button class="chip ${f.areas.has(a.id) ? 'ativo' : ''}" style="--cor:${a.cor}" data-toggle-area="${esc(a.id)}">${esc(a.nome)}${a.ativa === false ? ' (arq.)' : ''}</button>`).join('')}</div>
      ${areasFora.length ? `<p class="info" data-areas-fora>⚠ Com valores no período, mas fora da exportação e dos seus totais: ${areasFora.map(a => esc(a.nome)).join(', ')}.</p>` : ''}
    </section>
    <section class="cartao">
      <h2 class="tit">Enfermarias <span><button class="link" data-acao="enf-todas">Todas</button><button class="link" data-acao="enf-nenhuma">Nenhuma</button></span></h2>
      ${areasSel.length ? areasSel.map(a => {
        const lista = enfermariasDoPeriodo(a, datasValidas, dados);
        return `<div class="grupo-enf" style="${estiloCorArea(a)}"><h3>${esc(a.nome)}${a.ativa === false ? ' (arq.)' : ''}</h3>
          <div class="chips">${lista.map(([id, nome, meta]) => `<button class="chip ${f.enf.has(id) ? 'ativo' : ''}" data-toggle-enf="${esc(id)}">${esc(nome)}${meta && meta.ativa === false ? ' (arq.)' : ''}</button>`).join('')}</div></div>`;
      }).join('') : '<p class="info">Selecione pelo menos uma área.</p>'}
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
    </section>`;
}
