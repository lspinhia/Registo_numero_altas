import { VERSAO, DATA_VERSAO, COPYRIGHT } from './versao.js';
import {
  AREAS, AREA_POR_ID, AREA_BASE_IDS, ENF_BASE_IDS, CORES_AREA, ENF, ORDEM_ENF, ENF_OPCIONAIS, ENF_LISTA,
  INDICADORES, IND, PROPS_ENF, PROPS_AREA, PROPS, PROPS_REC, TODOS_CAMPOS,
  areasEm, areaEm, situacaoEm, aplicarVigencia, inicioDe, definirInicio, areasDaEnf, descreverAlteracoes,
  payloadEstrutura, fundirEstrutura, MAX_NOME, MAX_AREAS_TOTAL, MAX_ENF_TOTAL, MAX_LOTACAO, estadoEstrutura, aplicarEstrutura, carregarEstruturaLocal,
  areasAtivas, areasDoDia, areasDoPeriodo, enfermariasDoDia, enfermariasDoPeriodo,
  sanearIdEnf, sanearIdArea, temValorArea, temValorEnf, pareceDadosDoente,
} from './estrutura.js';
import {
  pad, deIso, iso, hojeIso, somaDias, fmtCurta, fmtLonga, inicioSemana, semanaIso,
  ultimoDiaMes, lerDataTexto, periodoValido, feriado, pascoa,
} from './datas.js';
import {
  esc, fmtNum, pl, novoRec, registoVazio, semContagens, limparObs, obsArea,
  limparNome, valorCampo, definirValorCampo, sanear, somaArea, manualArea,
  totalArea, divergeArea, divergeReal, temManual, totalServico, areaCompleta,
  estadoRegisto, textoArFa, rotuloCampo, estatisticasPeriodo, comparacaoPeriodo,
  diasComparaveis, diasHomologos, diasParaMedia, altasPorCama, mediasSemanaFds, diasEmFalta, avisosPlausibilidade, semAcentos,
} from './calculos.js';
import {
  BD, dados, meta, pendentesLocais, marcarPendente, limparPendentes,
  obterMeta, guardarMeta, gravarLocal, migrarMeta, relogio, verTs, tsNum, canal,
  setErroGravacaoHandler,
} from './bd.js';
import {
  estado, getHoje, setHoje, diaFechado, ehDataAntiga, DIAS_AVISO_PASSADO,
  toast, toastDesfazer, executarDesfazer, confirmar, renderPendente,
  setRenderPendente, setRenderRemotoHandler, obsPendentes, ATRASO_OBS,
} from './estado.js';
import { Notificacoes, configurarNotificacoes } from './notificacoes.js';
import { Sync, configurarSync, nomeDe } from './sync.js';
import { CopiaAuto, configurarCopiaAuto, copiasAApagar } from './copia-auto.js';
import {
  configurarExportar, construirTabela, construirTabelas, gerarCSV,
  gerarHistoricoCSV, gerarXLSX, gerarPDF, entregar, exportar, exportarCopia,
  importarCopia, textoPdf, linhasResumo, cabResumo, construirCopia,
} from './exportar.js';
import { vistaRegisto, atualizarResumo, atualizarDataFixa, areaTemValores } from './ui/registo.js';
import { vistaTotais, graficoSvg } from './ui/totais.js';
import { vistaExportar, atalhosPeriodo, configurarVistaExportar } from './ui/exportar.js';
import {
  vistaDefinicoes, ROTULOS_SYNC, chaveEstadoSync, preferenciaTema,
  preferenciaPaleta, instalada, plataforma, passosInstalacao,
  configurarVistaDefinicoes, IDS_ABAS_DEF,
} from './ui/definicoes.js';

const app = document.getElementById('app');
let pedidoInstalacao = null;
let ultimoHistorico = null; // { data, itens } para exportação CSV a partir do modal

setErroGravacaoHandler(e => { console.error(e); toast('Erro ao guardar os dados'); });

/* ---------- Edição & Undo ---------- */
function editar(data, fn, silencioso = false) {
  if (Sync.leitor) { toast(SO_CONSULTA); return []; }
  const atual = dados.get(data);
  const rec = novoRec(data, atual);
  fn(rec);
  const mudados = TODOS_CAMPOS.filter(c => valorCampo(atual, c) !== valorCampo(rec, c));
  if (!mudados.length) return [];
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
  return mudados;
}

// «Desfazer» de uma ação sobre um dia: fica ligado a esse dia (e não ao que estiver a ser mostrado) e repõe
// só os campos que a ação alterou, exceto os que tenham entretanto sido editados de novo por alguém.
function editarComDesfazer(data, fn, aviso) {
  if (Sync.leitor) { toast(SO_CONSULTA); return; }
  const antes = novoRec(data, dados.get(data));
  const mudados = editar(data, fn, true);
  render();
  if (!mudados.length) { toast(aviso); return; }
  const marcas = obterMeta(data).ts;
  toastDesfazer(aviso, () => {
    const atuais = obterMeta(data).ts;
    const repor = mudados.filter(c => atuais[c] === marcas[c]);
    editar(data, r => repor.forEach(c => definirValorCampo(r, c, valorCampo(antes, c))), true);
    const mantidos = mudados.length - repor.length;
    render();
    toast(`${data === estado.data ? 'Alteração desfeita' : `Alteração de ${fmtCurta(data)} desfeita`}${mantidos ? ` (${pl(mantidos, 'valor editado entretanto mantém-se', 'valores editados entretanto mantêm-se')})` : ''}`, mantidos ? 5000 : undefined);
  });
}

// Põe a 0 as enfermarias da área mostradas nesse dia; as arquivadas só contam se já tiverem valores.
function zerarArea(r, areaAtual) {
  const area = areaEm(areaAtual, r.data);
  const ids = area.ativa === false
    ? area.todasEnf.filter(e => temValorEnf(r, e.id)).map(e => e.id)
    : enfermariasDoDia(area, r).map(([id]) => id);
  ids.forEach(id => PROPS_ENF.forEach(p => { r[p][id] = 0; }));
  // Uma área em vigor sem enfermarias só pode ficar a 0 pelo total manual.
  const soManual = area.ativa !== false && !ids.length;
  PROPS_AREA.forEach(p => { if (soManual) r[p][area.id] = 0; else delete r[p][area.id]; });
}

async function desligarManual(id) {
  const data = estado.data, area = AREA_POR_ID[id];
  if (area && temManual(dados.get(data), area)) {
    if (!(await podeEditar(data))) { render(); return; }
    estado.manualAberto.delete(id);
    editarComDesfazer(data, r => { PROPS_AREA.forEach(p => { delete r[p][id]; }); }, `Total manual da ${area.nome} removido`);
    return;
  }
  estado.manualAberto.delete(id);
  const linha = document.querySelector(`[data-manual-linha="${id}"]`);
  if (linha) { linha.hidden = true; linha.querySelectorAll('input').forEach(i => { i.value = ''; }); }
}

/* ---------- Buffer local de observações ---------- */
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
  if (mudou && Sync.leitor) {
    const rec = novoRec(p.data, dados.get(p.data));
    definirValorCampo(rec, `obs_${areaId}`, p.original);
    gravarLocal(rec);
  } else if (mudou) editarObsFinal(p.data, areaId, v);
  if (inp && document.activeElement !== inp) inp.value = valorCampo(dados.get(p.data), `obs_${areaId}`) ?? '';
  atualizarResumo();
  return mudou;
}

function descarregarObsPendentes() {
  for (const id of [...obsPendentes.keys()]) descarregarObs(id);
}

function editarObsFinal(data, areaId, v) {
  if (Sync.leitor) return;
  const c = `obs_${areaId}`;
  const m = obterMeta(data);
  const rec = novoRec(data, dados.get(data));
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

/* ---------- Proteção de edição (futuro, >14 dias passado, período fechado) ---------- */
const SO_CONSULTA = 'A sua conta é só de consulta: pode ver e exportar, mas não alterar o registo';
async function podeEditar(data = estado.data) {
  if (Sync.leitor) { toast(SO_CONSULTA); return false; }
  if (diaFechado(data)) {
    if (Sync.ativo && !Sync.admin) {
      toast('Este período está fechado pelo administrador');
      return false;
    }
    if (!estado.fechadoOk.has(data)) {
      const ok = await confirmar({
        titulo: 'Período fechado',
        texto: `${fmtLonga(data)} está dentro do período fechado (até ${fmtCurta(estadoEstrutura.fechadosAte)}). Como administrador, pretende mesmo efetuar alterações?`,
        ok: 'Alterar',
      });
      if (!ok) return false;
      estado.fechadoOk.add(data);
    }
    return true;
  }
  const hoje = getHoje();
  if (data > hoje && !estado.futuroOk.has(data)) {
    const ok = await confirmar({
      titulo: 'Data futura',
      texto: `${fmtLonga(data)} é uma data futura. Pretende mesmo registar valores neste dia?`,
      ok: 'Registar',
    });
    if (ok) estado.futuroOk.add(data);
    return ok;
  }
  if (ehDataAntiga(data) && !estado.passadoOk.has(data)) {
    const ok = await confirmar({
      titulo: 'Data antiga',
      texto: `${fmtLonga(data)} tem mais de ${DIAS_AVISO_PASSADO} dias. Pretende mesmo alterar este registo?`,
      ok: 'Alterar',
    });
    if (ok) estado.passadoOk.add(data);
    return ok;
  }
  return true;
}

/* ---------- Navegação e Sincronização por período ---------- */
function garantirMes({ ano, mes }) {
  const de = `${ano}-${pad(mes + 1)}-01`, ate = `${ano}-${pad(mes + 1)}-${pad(ultimoDiaMes(ano, mes))}`;
  Sync.garantirPeriodo(de, ate).then(mudou => { if (mudou) renderRemoto(); });
  // A vista mensal compara com o mês anterior e com o mesmo mês do ano anterior.
  if (estado.tab === 'totais' && estado.vistaTotais === 'mes') {
    for (const d of [new Date(ano, mes - 1, 1), new Date(ano - 1, mes, 1)]) {
      const m = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      Sync.garantirPeriodo(`${m}-01`, `${m}-${pad(ultimoDiaMes(d.getFullYear(), d.getMonth()))}`).then(mudou => { if (mudou) renderRemoto(); });
    }
  }
}
function garantirSemana(data) {
  const de = inicioSemana(data);
  Sync.garantirPeriodo(de, somaDias(de, 6)).then(mudou => { if (mudou) renderRemoto(); });
}
function garantirAno(ano) {
  // Inclui o ano anterior, para a comparação homóloga.
  for (const a of [ano, ano - 1]) Sync.garantirPeriodo(`${a}-01-01`, `${a}-12-31`).then(mudou => { if (mudou) renderRemoto(); });
}

function irPara(data) {
  descarregarObsPendentes();
  estado.data = data;
  const d = deIso(data);
  estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
  estado.manualAberto.clear();
  render();
  garantirMes(estado.mesCal);
}

function abrirDiaNotificado(dia) {
  if (document.getElementById('modal').open) return;
  if (document.activeElement && document.activeElement.matches('input')) document.activeElement.blur();
  estado.tab = 'registo';
  irPara(dia);
}

function verificarMudancaDia() {
  const h = hojeIso();
  const antigo = getHoje();
  if (h === antigo) return;
  setHoje(h);
  if (estado.exp.ate === antigo) estado.exp.ate = h;
  if (estado.data === antigo) toast(`Mudou o dia: hoje é ${fmtLonga(h)}. Está ainda a ver ${fmtCurta(antigo)}; toque em «Hoje» para mudar.`, 7000);
  renderRemoto();
}

/* ---------- Cabeçalho ---------- */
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

/* ---------- Renderização ---------- */
function chaveFoco(el) {
  if (!el || el === document.body) return null;
  for (const at of ['data-campo', 'data-exp', 'data-aba-def']) if (el.hasAttribute(at)) return `${el.tagName.toLowerCase()}[${at}="${el.getAttribute(at)}"]`;
  return el.id ? `#${CSS.escape(el.id)}` : null;
}

function render(manterScroll = true) {
  setRenderPendente(false);
  const y = window.scrollY;
  const ativo = document.activeElement;
  const foco = ativo && app.contains(ativo) ? chaveFoco(ativo) : null;
  const sel = foco && ativo.matches('input[type="text"],input[type="search"],input:not([type])') ? [ativo.selectionStart, ativo.selectionEnd] : null;
  const valorEmCurso = foco && ativo.matches('input:not([type="checkbox"]):not([data-campo])') ? ativo.value : null;
  document.querySelectorAll('.nav [data-tab]').forEach(b => {
    const ehAtivo = b.dataset.tab === estado.tab;
    b.classList.toggle('ativo', ehAtivo);
    if (ehAtivo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  app.innerHTML = (estado.tab === 'registo' ? vistaRegisto() : estado.tab === 'totais' ? vistaTotais() : estado.tab === 'definicoes' ? vistaDefinicoes() : vistaExportar())
    + `<footer class="copyright">${COPYRIGHT}</footer>`;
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

function atualizarCamposNoLocal() {
  const rec = dados.get(estado.data);
  app.querySelectorAll('input[data-campo]').forEach(inp => {
    if (inp === document.activeElement) return;
    const [tipo, id] = inp.dataset.campo.split(':');
    inp.value = valorCampo(rec, `${tipo}_${id}`) ?? '';
  });
  atualizarResumo();
}

function renderRemoto() {
  if (document.activeElement && document.activeElement.matches('input, select')) {
    setRenderPendente(true);
    if (estado.tab === 'registo') atualizarCamposNoLocal();
    return;
  }
  if (document.getElementById('modal').open) { setRenderPendente(true); return; }
  render();
}

/* ---------- Diálogos de nomes e enfermarias ---------- */
async function editarNome(email) {
  email = String(email).toLowerCase();
  const proprio = email === Sync.email;
  const atual = limparNome(Sync.nomes[email]) || '';
  const ok = await confirmar({
    titulo: proprio ? 'O meu nome' : 'Nome do utilizador',
    texto: `${proprio ? 'Nome apresentado no cabeçalho e na autoria das suas alterações' : `Nome de ${email}, apresentado no cabeçalho e na autoria das suas alterações`}. Deixe vazio para usar ${proprio ? 'o nome da conta Google' : 'o e-mail'}.`,
    html: `<label class="campo" style="margin:4px 0 16px">Nome<input type="text" id="nomeNovo" maxlength="${MAX_NOME}" value="${esc(atual)}" autocomplete="name"></label>`,
    ok: 'Guardar',
  });
  if (!ok) return;
  const novo = limparNome(confirmar.campos.nomeNovo || '');
  if ((novo || '') === atual) return;
  Sync.definirNome(email, novo);
}

/* Datas de vigência: campo «A partir de» dos diálogos da estrutura. Vazio = corrigir todo o histórico. */
const campoData = (id, rotulo, valor, nota = '') => `<label class="campo" style="margin:0 0 6px">${rotulo}<input type="date" id="${id}" value="${valor || ''}" max="${getHoje()}"></label>${nota ? `<p class="info" style="margin:0 0 14px">${nota}</p>` : ''}`;
const NOTA_VIGENCIA = 'Os dias anteriores mantêm a situação que tinham. Deixe vazio para corrigir todo o histórico.';

// Data lida de um diálogo ou formulário: undefined se for inválida (e avisa); null se vazia.
function lerVigencia(txt) {
  const t = String(txt || '').trim();
  if (!t) return null;
  if (lerDataTexto(t) !== t || t > getHoje()) { toast('A data não pode ser inválida nem futura'); return undefined; }
  return t;
}
// Uma alteração que recue a dias já fechados altera relatórios emitidos: exige confirmação.
async function confirmarRecuo(de) {
  const f = estadoEstrutura.fechadosAte;
  if (!f || (de && de > f)) return true;
  return confirmar({
    titulo: 'Período fechado',
    texto: `Esta alteração aplica-se ${de ? `desde ${fmtCurta(de)}` : 'a todo o histórico'} e abrange dias do período fechado (até ${fmtCurta(f)}). Os totais por área e a completude desses dias podem mudar. Pretende continuar?`,
    ok: 'Continuar', perigo: true,
  });
}

async function editarArea(id) {
  const area = AREA_POR_ID[id];
  if (!area) return;
  const temCor = CORES_AREA.some(c => c.cor.toLowerCase() === String(area.cor).toLowerCase());
  const optsCor = [
    ...(temCor ? [] : [`<option value="${esc(area.cor)}" selected>Cor atual (${esc(area.cor)})</option>`]),
    ...CORES_AREA.map(c => `<option value="${c.cor}" ${c.cor.toLowerCase() === String(area.cor).toLowerCase() ? 'selected' : ''}>${c.nome}</option>`),
  ].join('');
  const inicio = inicioDe(area) || '';
  const ok = await confirmar({
    titulo: `Editar área (${area.id})`,
    html: `<label class="campo" style="margin:4px 0 12px">Nome<input type="text" id="areaNomeNovo" maxlength="32" value="${esc(area.nome)}"></label>
      <label class="campo" style="margin:0 0 12px">Cor<select id="areaCorNova">${optsCor}</select></label>
      ${campoData('areaInicio', 'Em funcionamento desde', inicio, 'Vazio: desde sempre. Antes desta data, a área não conta para a completude.')}`,
    ok: 'Guardar',
  });
  if (!ok) return;
  const nome = (confirmar.campos.areaNomeNovo || '').trim().slice(0, 32);
  if (!nome) { toast('O nome não pode ficar vazio'); return; }
  const cor = confirmar.campos.areaCorNova || area.cor;
  const novoInicio = lerVigencia(confirmar.campos.areaInicio);
  if (novoInicio === undefined) return;
  let nova = { ...area, nome, cor };
  if ((novoInicio || '') !== inicio) {
    if (!await confirmarRecuo([novoInicio, inicio].filter(Boolean).length === 2 ? [novoInicio, inicio].sort()[0] : null)) return;
    nova = definirInicio(nova, novoInicio);
  }
  await Sync.guardarEstrutura(ENF_LISTA, AREAS.map(a => (a.id === id ? nova : { ...a })));
}

async function editarEnfermaria(id) {
  const enf = ENF_LISTA.find(e => e.id === id);
  if (!enf) return;
  const areasOpcoes = areasAtivas();
  if (!areasOpcoes.some(a => a.id === enf.area) && AREA_POR_ID[enf.area]) areasOpcoes.push(AREA_POR_ID[enf.area]);
  const optsArea = areasOpcoes.map(a => `<option value="${esc(a.id)}" ${a.id === enf.area ? 'selected' : ''}>${esc(a.nome)}${a.ativa === false ? ' (arquivada)' : ''}</option>`).join('');
  const inicio = inicioDe(enf) || '';
  const ok = await confirmar({
    titulo: `Editar enfermaria (${enf.id})`,
    html: `<label class="campo" style="margin:4px 0 12px">Nome<input type="text" id="enfNomeNovo" maxlength="32" value="${esc(enf.nome)}"></label>
      ${campoData('enfInicio', 'Em funcionamento desde', inicio, 'Vazio: desde sempre. Antes desta data, a enfermaria não conta para a completude.')}
      <label class="campo" style="margin:0 0 12px">Área<select id="enfAreaNovo">${optsArea}</select></label>
      <label class="interruptor" style="margin:0 0 12px"><input type="checkbox" id="enfOpcionalNovo" ${enf.opcional ? 'checked' : ''}><span class="pista"></span><span>Enfermaria facultativa (não afeta a completude)</span></label>
      <label class="campo" style="margin:0 0 6px">Lotação (camas)<input type="number" id="enfLotacao" inputmode="numeric" min="1" max="${MAX_LOTACAO}" step="1" value="${enf.lotacao || ''}"></label>
      <p class="info" style="margin:0 0 14px">Opcional. Permite calcular as altas por cama (Totais). Se um valor registado a exceder, a app pede que o confirme, sem impedir o registo.</p>
      ${campoData('enfDesde', 'Mudança de área ou de caráter facultativo a partir de', getHoje(), NOTA_VIGENCIA)}`,
    ok: 'Guardar',
  });
  if (!ok) return;
  const c = confirmar.campos;
  const nome = (c.enfNomeNovo || '').trim().slice(0, 32);
  if (!nome) { toast('O nome não pode ficar vazio'); return; }
  const area = AREA_POR_ID[c.enfAreaNovo] ? c.enfAreaNovo : enf.area;
  const opcional = c.enfOpcionalNovo === true;
  const novoInicio = lerVigencia(c.enfInicio);
  const de = lerVigencia(c.enfDesde);
  if (novoInicio === undefined || de === undefined) return;
  const lotTxt = String(c.enfLotacao || '').trim();
  const lotacao = lotTxt ? Number(lotTxt) : null;
  if (lotacao !== null && !(Number.isInteger(lotacao) && lotacao > 0 && lotacao <= MAX_LOTACAO)) { toast(`A lotação tem de ser um número inteiro entre 1 e ${MAX_LOTACAO}`); return; }
  let nova = { ...enf, nome };
  if (lotacao) nova.lotacao = lotacao; else delete nova.lotacao;
  if ((novoInicio || '') !== inicio) {
    if (!await confirmarRecuo(novoInicio && inicio ? [novoInicio, inicio].sort()[0] : null)) return;
    nova = definirInicio(nova, novoInicio);
  }
  if (area !== enf.area || opcional !== enf.opcional) {
    if (!await confirmarRecuo(de)) return;
    // Sem data, corrige-se todo o histórico, mas o início em funcionamento mantém-se.
    nova = de ? aplicarVigencia(nova, { area, opcional }, de) : definirInicio(aplicarVigencia(nova, { area, opcional }), novoInicio);
  }
  await Sync.guardarEstrutura(ENF_LISTA.map(e => (e.id === id ? nova : { ...e })));
}

// Arquivar ou reativar, a partir de uma data. Devolve o item alterado, ou null se o utilizador desistir.
async function alternarAtiva(item, tipo, nota = '') {
  const arquivar = item.ativa !== false;
  const ok = await confirmar({
    titulo: `${arquivar ? 'Arquivar' : 'Reativar'} ${tipo}`,
    texto: arquivar
      ? `A ${tipo} ${item.nome} deixa de aparecer, a partir da data indicada, nos dias em que não tenha valores.${nota} Todos os valores são preservados e pode reativá-la quando quiser.`
      : `A ${tipo} ${item.nome} volta a aparecer e a contar para a completude a partir da data indicada.`,
    html: campoData('vigDesde', 'A partir de', getHoje(), NOTA_VIGENCIA),
    ok: arquivar ? 'Arquivar' : 'Reativar',
  });
  if (!ok) return null;
  const de = lerVigencia(confirmar.campos.vigDesde);
  if (de === undefined || !await confirmarRecuo(de)) return null;
  return aplicarVigencia(item, { ativa: !arquivar }, de);
}

// Troca a ordem com o vizinho (nas enfermarias, dentro da mesma área).
function moverNaEstrutura(tipo, id, dir) {
  const lista = (tipo === 'area' ? AREAS : ENF_LISTA).map(x => ({ ...x }));
  const alvo = lista.find(x => x.id === id);
  const grupo = lista.filter(x => tipo === 'area' || x.area === alvo?.area);
  const outro = grupo[grupo.indexOf(alvo) + dir];
  if (!alvo || !outro) return null;
  [alvo.ordem, outro.ordem] = [outro.ordem, alvo.ordem];
  return tipo === 'area' ? Sync.guardarEstrutura(ENF_LISTA, lista) : Sync.guardarEstrutura(lista);
}

// Só se remove o que não tem valores em nenhum dia do registo partilhado (o dispositivo pode não os ter todos).
async function semValoresEmLadoNenhum(campos, tipo) {
  const tem = [...dados.values()].some(r => campos.some(c => valorCampo(r, c) !== null)) || await Sync.temValoresRemotos(campos);
  if (tem === null) { toast('Não foi possível confirmar no registo partilhado se há valores. Tente de novo com ligação à rede.', 6000); return false; }
  if (tem) { toast(`Esta ${tipo} tem dados históricos registados (pode arquivá-la)`); return false; }
  return true;
}

async function verAuditoria() {
  let itens;
  try { itens = await Sync.auditoria(); }
  catch (e) { console.warn(e); toast('Não foi possível obter o histórico da administração (sem rede?)', 5000); return; }
  const quando = ts => new Date(ts).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  await confirmar({
    titulo: 'Histórico da administração',
    html: itens.length
      ? `<table class="hist hist-adm"><thead><tr><th>Quando</th><th>Alteração</th><th>Por</th></tr></thead><tbody>${itens.map(h => `<tr><td>${esc(quando(h.ts))}</td><td>${esc(h.txt).replace(/\n/g, '<br>')}</td><td>${esc(nomeDe(h.por))}</td></tr>`).join('')}</tbody></table>${itens.length >= 200 ? '<p>Mostram-se as 200 alterações mais recentes.</p>' : ''}`
      : '<p>Ainda não há alterações registadas (o histórico da administração existe desde a versão 2.2).</p>',
    soFechar: true,
  });
}

/* ---------- Tema claro / escuro ---------- */
const SVG_SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const SVG_LUA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
const mqEscuro = matchMedia('(prefers-color-scheme: dark)');

const SVG_MEIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor"/></svg>';
// O botão do cabeçalho percorre os três modos e mostra o ícone do modo seguinte.
const TEMA_SEGUINTE = {
  claro: ['intermedio', SVG_MEIO, 'Mudar para o modo intermédio'],
  intermedio: ['escuro', SVG_LUA, 'Mudar para o modo escuro'],
  escuro: ['claro', SVG_SOL, 'Mudar para o modo claro'],
};
const temaAtual = () => document.documentElement.getAttribute('data-tema') || 'claro';

function aplicarTema() {
  globalThis.aplicarTemaPagina?.(); // tema.js
  const [, icone, titulo] = TEMA_SEGUINTE[temaAtual()];
  const b = document.getElementById('btnTema');
  if (b) { b.innerHTML = icone; b.title = titulo; b.setAttribute('aria-label', titulo); }
}
const definirTema = t => { localStorage.setItem('tema', t); aplicarTema(); if (estado.tab === 'definicoes') render(); };
const definirPaleta = p => { localStorage.setItem('paleta', p); aplicarTema(); if (estado.tab === 'definicoes') render(); };

/* ---------- Instalação PWA ---------- */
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
function atualizarBotaoInstalar() {
  const { so, nav } = plataforma();
  const semInstalacao = nav === 'firefox' && so !== 'android';
  const b = document.getElementById('btnInstalar');
  if (b) b.hidden = instalada() || (semInstalacao && !pedidoInstalacao);
}

/* ---------- Configuração de hooks entre módulos ---------- */
setRenderRemotoHandler(renderRemoto);
configurarNotificacoes({
  disponivel: () => Sync.disponivel,
  nomeDe,
  plataforma,
  instalada,
  render,
  renderRemoto,
});
configurarSync({
  render,
  renderRemoto,
  atualizarIndicadorNuvem,
  atualizarResumo,
  descarregarObsPendentes,
  plataforma,
  instalada,
  aposSincronizar: () => CopiaAuto.verificar(),
  aoLimpar: () => CopiaAuto.parar(),
});
configurarExportar({ descarregarObsPendentes, render });
configurarVistaExportar(renderRemoto);
configurarVistaDefinicoes({ pedidoInstalacao: () => pedidoInstalacao });

/* ---------- Eventos ---------- */
document.addEventListener('click', async e => {
  const toastBtn = e.target.closest('[data-toast-acao="desfazer"]');
  if (toastBtn) { executarDesfazer(); return; }

  const expHist = e.target.closest('[data-acao="exportar-historico-dia"]');
  if (expHist && ultimoHistorico) {
    const blob = gerarHistoricoCSV(ultimoHistorico.data, ultimoHistorico.itens);
    entregar(blob, `historico_altas_${ultimoHistorico.data}.csv`);
    return;
  }

  const nm = e.target.closest('[data-editar-nome]');
  if (nm) { editarNome(nm.dataset.editarNome); return; }

  const areaEd = e.target.closest('[data-area-editar]');
  if (areaEd) { editarArea(areaEd.dataset.areaEditar); return; }

  const areaTog = e.target.closest('[data-area-toggle]');
  if (areaTog) {
    const id = areaTog.dataset.areaToggle;
    const alvo = AREA_POR_ID[id];
    if (!alvo) return;
    if (alvo.ativa && areasAtivas().length <= 1) { toast('Tem de existir pelo menos uma área ativa'); return; }
    const nEnfAtivas = ENF_LISTA.filter(x => x.area === id && x.ativa).length;
    const nova = await alternarAtiva(alvo, 'área', nEnfAtivas ? ` ${nEnfAtivas === 1 ? 'A enfermaria ativa associada também deixa' : `As ${nEnfAtivas} enfermarias ativas associadas também deixam`} de aparecer nos novos registos.` : '');
    if (nova) await Sync.guardarEstrutura(ENF_LISTA, AREAS.map(a => (a.id === id ? nova : { ...a })));
    return;
  }

  const mov = e.target.closest('[data-mover]');
  if (mov) { await moverNaEstrutura(mov.dataset.mover, mov.dataset.id, +mov.dataset.dir); return; }

  const areaRem = e.target.closest('[data-area-remover]');
  if (areaRem) {
    const id = areaRem.dataset.areaRemover;
    const alvo = AREA_POR_ID[id];
    if (!alvo) return;
    if (AREA_BASE_IDS.has(id)) { toast('As áreas base não podem ser removidas (pode arquivá-las)'); return; }
    if (ENF_LISTA.some(x => areasDaEnf(x).has(id))) { toast('Remova ou mova (em todo o histórico) as enfermarias associadas antes de remover a área'); return; }
    if (alvo.ativa && areasAtivas().length <= 1) { toast('Tem de existir pelo menos uma área ativa'); return; }
    if (!await semValoresEmLadoNenhum([...PROPS_AREA, 'obs'].map(p => `${p}_${id}`), 'área')) return;
    if (!await confirmar({ titulo: 'Remover área', texto: `A área ${alvo.nome} (${alvo.id}) será removida definitivamente da estrutura.`, ok: 'Remover', perigo: true })) return;
    const novasAreas = AREAS.filter(a => a.id !== id).map(a => ({ ...a }));
    if (await Sync.guardarEstrutura(ENF_LISTA, novasAreas)) { estado.exp.areas.delete(id); estado.areasAbertas.delete(id); }
    return;
  }

  const enfEd = e.target.closest('[data-enf-editar]');
  if (enfEd) { editarEnfermaria(enfEd.dataset.enfEditar); return; }

  const enfTog = e.target.closest('[data-enf-toggle]');
  if (enfTog) {
    const id = enfTog.dataset.enfToggle;
    const alvo = ENF_LISTA.find(x => x.id === id);
    if (!alvo) return;
    const nova = await alternarAtiva(alvo, 'enfermaria');
    if (nova) await Sync.guardarEstrutura(ENF_LISTA.map(x => (x.id === id ? nova : { ...x })));
    return;
  }

  const enfRem = e.target.closest('[data-enf-remover]');
  if (enfRem) {
    const id = enfRem.dataset.enfRemover;
    const alvo = ENF_LISTA.find(x => x.id === id);
    if (!alvo || ENF_BASE_IDS.has(id)) return;
    if (!await semValoresEmLadoNenhum(PROPS_ENF.map(p => `${p}_${id}`), 'enfermaria')) return;
    if (!await confirmar({ titulo: 'Remover enfermaria', texto: `A enfermaria ${alvo.nome} (${alvo.id}) não tem valores registados e será removida definitivamente da estrutura.`, ok: 'Remover', perigo: true })) return;
    if (await Sync.guardarEstrutura(ENF_LISTA.filter(x => x.id !== id).map(x => ({ ...x })))) estado.exp.enf.delete(id);
    return;
  }

  const az = e.target.closest('[data-area-zero]');
  if (az) {
    const a = AREA_POR_ID[az.dataset.areaZero];
    const data = estado.data;
    if (!a || !(await podeEditar(data))) return;
    const atual = dados.get(data);
    const tem = areaTemValores(atual, a);
    if (tem && !(await confirmar({ titulo: `Área sem altas (${a.nome})`, texto: `Já existem valores na ${a.nome} em ${fmtLonga(data)}. ${enfermariasDoDia(areaEm(a, data), atual, data).length ? `Pretende colocar a 0 todas as enfermarias da ${a.nome} e remover os totais manuais?` : 'Pretende colocar a 0 os totais manuais desta área?'} As observações mantêm-se.`, ok: 'Substituir' }))) return;
    estado.manualAberto.delete(a.id);
    editarComDesfazer(data, r => zerarArea(r, a), `${a.nome} colocada a 0`);
    return;
  }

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
  const el = e.target.closest('[data-paleta-opcao],[data-tema-opcao],[data-toggle-ind],[data-tab],[data-acao],[data-dia],[data-mes],[data-passo],[data-seg],[data-aba-def],[data-atalho],[data-toggle-area],[data-toggle-enf],[data-exportar],[data-acao-exp]');
  if (!el || el.closest('#modal')) return;

  if (el.dataset.tab) { estado.tab = el.dataset.tab; render(false); return; }
  if (el.dataset.mes) {
    const [y, m] = el.dataset.mes.split('-').map(Number);
    estado.mesCal = { ano: y, mes: m - 1 };
    estado.vistaTotais = 'mes';
    render(false);
    garantirMes(estado.mesCal);
    return;
  }
  if (el.dataset.dia) {
    irPara(el.dataset.dia);
    if (el.tagName === 'TR' || el.classList.contains('obs-botao')) { estado.vistaTotais = 'dia'; render(false); }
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
  if (el.dataset.abaDef) { estado.abaDef = el.dataset.abaDef; render(false); return; }
  if (el.dataset.seg) {
    estado.vistaTotais = el.dataset.seg; render();
    if (el.dataset.seg === 'mes') garantirMes(estado.mesCal);
    if (el.dataset.seg === 'semana') garantirSemana(estado.data);
    if (el.dataset.seg === 'ano') garantirAno(estado.mesCal.ano);
    return;
  }
  if (el.dataset.atalho) { const [, de, ate] = atalhosPeriodo()[+el.dataset.atalho]; estado.exp.de = de; estado.exp.ate = ate; render(); return; }
  if (el.dataset.toggleArea) {
    const a = AREA_POR_ID[el.dataset.toggleArea];
    const f = estado.exp;
    const daArea = ENF_LISTA.filter(en => areasDaEnf(en).has(a.id));
    if (f.areas.has(a.id)) {
      f.areas.delete(a.id);
      // Uma enfermaria que mudou de área continua selecionada enquanto outra das suas áreas o estiver.
      daArea.filter(en => ![...areasDaEnf(en)].some(x => f.areas.has(x))).forEach(en => f.enf.delete(en.id));
    } else { f.areas.add(a.id); daArea.forEach(en => f.enf.add(en.id)); }
    render(); return;
  }
  if (el.dataset.paletaOpcao) { definirPaleta(el.dataset.paletaOpcao); return; }
  if (el.dataset.temaOpcao) { definirTema(el.dataset.temaOpcao); return; }
  if (el.dataset.toggleInd) { const k = el.dataset.toggleInd; estado.exp.ind.has(k) ? estado.exp.ind.delete(k) : estado.exp.ind.add(k); render(); return; }
  if (el.dataset.toggleEnf) { const f = estado.exp; const id = el.dataset.toggleEnf; f.enf.has(id) ? f.enf.delete(id) : f.enf.add(id); render(); return; }
  if (el.dataset.exportar) { exportar(el.dataset.exportar, COPYRIGHT); return; }
  if (el.dataset.acaoExp) { estado.exp.acao = el.dataset.acaoExp; render(); return; }

  switch (el.dataset.acao) {
    case 'dia-ant': irPara(somaDias(estado.data, -1)); break;
    case 'sem-ant': case 'sem-seg':
      irPara(somaDias(estado.data, el.dataset.acao === 'sem-ant' ? -7 : 7));
      garantirSemana(estado.data); break;
    case 'dia-seg': irPara(somaDias(estado.data, 1)); break;
    case 'ano-ant': case 'ano-seg':
      estado.mesCal = { ...estado.mesCal, ano: estado.mesCal.ano + (el.dataset.acao === 'ano-ant' ? -1 : 1) };
      render(); garantirAno(estado.mesCal.ano); break;
    case 'hoje': irPara(hojeIso()); break;
    case 'toggle-cal': estado.calAberto = !estado.calAberto; render(); break;
    case 'mes-ant': case 'mes-seg': {
      const d = new Date(estado.mesCal.ano, estado.mesCal.mes + (el.dataset.acao === 'mes-ant' ? -1 : 1), 1);
      estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
      render(); garantirMes(estado.mesCal); break;
    }
    case 'desenrolar-todas': {
      const areasVis = areasDoDia(dados.get(estado.data), estado.data);
      if (areasVis.every(a => estado.areasAbertas.has(a.id))) areasVis.forEach(a => estado.areasAbertas.delete(a.id));
      else areasVis.forEach(a => estado.areasAbertas.add(a.id));
      render(); break;
    }
    case 'sem-altas': {
      const data = estado.data;
      if (!(await podeEditar(data))) break;
      const rec = dados.get(data);
      const temValores = rec && PROPS.some(p => Object.values(rec[p] || {}).some(v => v !== null && v !== undefined));
      if (temValores && !(await confirmar({ titulo: 'Dia sem altas', texto: `Já existem valores ou totais manuais registados em ${fmtLonga(data)}. Pretende substituí-los por 0 em todas as enfermarias e nos três indicadores (Altas, Altas retidas, Fora de área)? Os totais manuais das áreas são removidos.${Sync.ativo ? ' A alteração aplica-se ao registo partilhado, para todos os utilizadores.' : ''}`, ok: 'Substituir' }))) break;
      estado.manualAberto.clear();
      editarComDesfazer(data, r => AREAS.forEach(a => zerarArea(r, a)), 'Dia colocado a 0');
      break;
    }
    case 'limpar-dia': {
      descarregarObsPendentes();
      const data = estado.data;
      if (!dados.has(data)) { toast('Este dia não tem registo'); break; }
      if (!(await podeEditar(data))) break;
      if (await confirmar({ titulo: 'Apagar registo do dia', texto: `Serão apagados todos os valores de ${fmtLonga(data)}.${Sync.ativo ? ' O registo partilhado é alterado para todos os utilizadores; os valores anteriores ficam no histórico de alterações.' : ''}`, ok: 'Apagar', perigo: true })) {
        estado.manualAberto.clear();
        editarComDesfazer(data, r => { PROPS_REC.forEach(p => { r[p] = {}; }); }, 'Registo do dia apagado');
      }
      break;
    }
    case 'historico-dia': {
      let itens;
      try { itens = await Sync.historico(estado.data); }
      catch { toast('Não foi possível obter o histórico (sem rede?)'); break; }
      ultimoHistorico = { data: estado.data, itens };
      const hora = ts => new Date(ts).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const corpo = itens.length
        ? `<div class="hist-topo"><button type="button" class="btn sec pequeno" data-acao="exportar-historico-dia">Exportar histórico (CSV)</button></div>
           <table class="hist"><thead><tr><th>Quando</th><th>Campo</th><th>Valor</th><th>Por</th></tr></thead><tbody>${itens.slice(0, 200).map(h => `<tr><td>${esc(hora(h.ts))}</td><td>${esc(rotuloCampo(h.campo))}</td><td class="n">${h.v === null ? 'apagado' : esc(String(h.v))}</td><td>${esc(h.por ? (limparNome(Sync.nomes[String(h.por).toLowerCase()]) || String(h.por).split('@')[0]) : '')}</td></tr>`).join('')}</tbody></table>${itens.length > 200 ? '<p>Mostram-se as 200 alterações mais recentes.</p>' : ''}`
        : '<p>Não há alterações registadas no histórico para este dia (o histórico existe desde a versão 1.5.0).</p>';
      await confirmar({ titulo: `Histórico de ${fmtLonga(estado.data)}`, html: corpo, soFechar: true });
      break;
    }
    case 'definicoes-ind':
      await confirmar({
        titulo: 'O que contar em cada indicador',
        html: `<dl class="lista-def">${INDICADORES.map(i => `<dt>${esc(i.nome)}</dt><dd>${esc(i.def)}</dd>`).join('')}</dl><p class="info">São três contagens independentes: as altas retidas e as de fora de área não somam ao total de altas. Vazio («—») significa «não registado»; para indicar zero, introduza 0.</p>`,
        soFechar: true,
      });
      break;
    case 'auditoria': await verAuditoria(); break;
    case 'limpar-fecho':
      await Sync.definirFechoPeriodo(null);
      break;
    case 'areas-todas': AREAS.forEach(a => estado.exp.areas.add(a.id)); ORDEM_ENF.forEach(id => estado.exp.enf.add(id)); render(); break;
    case 'enf-todas': ENF_LISTA.filter(en => [...areasDaEnf(en)].some(x => estado.exp.areas.has(x))).forEach(en => estado.exp.enf.add(en.id)); render(); break;
    case 'enf-nenhuma': estado.exp.enf.clear(); render(); break;
    case 'backup-exp': exportarCopia(); break;
    case 'copia-auto-pasta': await CopiaAuto.escolher(); break;
    case 'copia-auto-autorizar': await CopiaAuto.autorizar(); break;
    case 'copia-auto-agora': await CopiaAuto.verificar(true); break;
    case 'copia-auto-parar':
      if (await confirmar({ titulo: 'Desativar cópias automáticas', texto: 'Deixam de ser feitas cópias automáticas neste computador. As cópias já guardadas na pasta mantêm-se.', ok: 'Desativar' })) await CopiaAuto.parar();
      break;
    case 'instalar': instalar(); break;
    case 'sync-google': Sync.entrarGoogle(); break;
    case 'sync-agora': Sync.sincronizarAgora(); break;
    case 'sync-repor-servidor':
      if (await confirmar({ titulo: 'Repor valores do servidor', texto: 'Os valores deste dispositivo que foram recusados pelo servidor serão substituídos pelos valores atuais do registo partilhado.', ok: 'Repor', perigo: true }))
        await Sync.reporServidor();
      break;
    case 'sync-sair':
      if (await confirmar({ titulo: 'Terminar sessão', texto: 'Os registos deixam de ser sincronizados até voltar a iniciar sessão.', html: '<label class="interruptor" style="margin:4px 0 16px"><input type="checkbox" id="limparAoSair"><span class="pista"></span><span>Apagar também os dados guardados neste dispositivo (recomendado em computadores partilhados)</span></label>', ok: 'Terminar sessão' }))
        Sync.sair(confirmar.campos.limparAoSair === true);
      break;
    case 'sync-admin': Sync.tornarAdmin(); break;
    case 'sync-verificar': Sync.desligarConfig(); Sync.verificarAcesso(); Sync.atualizarUI(); break;
    case 'apagar-tudo': {
      if (await confirmar({ titulo: 'Apagar todos os dados', texto: `Serão eliminados definitivamente ${pl(dados.size, 'dia', 'dias')} de registos deste dispositivo. Recomenda-se exportar antes uma cópia de segurança.`, ok: 'Apagar tudo', perigo: true })) {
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
  if (el.id === 'obsBusca') {
    estado.obsBusca = el.value;
    const res = document.getElementById('obsResultados');
    if (res) {
      const tmp = document.createElement('div');
      tmp.innerHTML = vistaTotais();
      const novoRes = tmp.querySelector('#obsResultados');
      if (novoRes) res.innerHTML = novoRes.innerHTML;
    }
    return;
  }
  if (!el.matches('input[data-campo]')) return;
  const [tipo, id] = el.dataset.campo.split(':');
  if (tipo !== 'obs' && el.validity && el.validity.badInput) return;
  if (tipo !== 'obs' && el.value !== '') {
    const n = parseInt(el.value, 10);
    if (!isNaN(n) && n > 999) el.value = '999';
  }
  const hoje = getHoje();
  if (Sync.leitor || (diaFechado(estado.data) && (!Sync.ativo || !Sync.admin || !estado.fechadoOk.has(estado.data)))
    || (estado.data > hoje && !estado.futuroOk.has(estado.data))
    || (ehDataAntiga(estado.data) && !estado.passadoOk.has(estado.data))) {
    const tentado = el.value;
    el.value = valorCampo(dados.get(estado.data), `${tipo}_${id}`) ?? '';
    podeEditar().then(ok => { if (ok) { el.value = tentado; definirCampo(el.dataset.campo, tentado); el.focus(); } });
    return;
  }
  definirCampo(el.dataset.campo, el.value);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'obsAreaFiltro') {
    estado.obsAreaFiltro = el.value;
    render();
    return;
  }
  if (el.matches('input[data-campo]')) {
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
    Sync.enviarAgora();
  } else if (el.matches('[data-manual-toggle]')) {
    const id = el.dataset.manualToggle;
    const linha = document.querySelector(`[data-manual-linha="${id}"]`);
    if (el.checked) {
      estado.manualAberto.add(id);
      linha.hidden = false;
      linha.querySelector('input').focus();
    } else {
      desligarManual(id);
    }
  } else if (el.matches('[data-exp="de"],[data-exp="ate"]')) {
    if (el.value) { estado.exp[el.dataset.exp] = el.value; render(); }
  } else if (el.matches('[data-exp="vazios"]')) {
    estado.exp.vazios = el.checked; render();
  } else if (el.matches('[data-exp="excluirIncompletos"]')) {
    estado.exp.excluirIncompletos = el.checked; render();
  } else if (el.id === 'soCompletos') {
    estado.soCompletos = el.checked;
    localStorage.setItem('mediasCompletos', el.checked ? '1' : '0');
    render();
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
  }
});

document.addEventListener('submit', e => {
  const form = e.target.dataset.form || '';
  const add = /^add-(emails|leitores|admins)$/.exec(form);
  if (add) {
    e.preventDefault();
    const fd = new FormData(e.target);
    Sync.alterarLista(add[1], String(fd.get('email') || ''), true, String(fd.get('nome') || ''));
    return;
  }
  if (form === 'add-area') {
    e.preventDefault();
    const fd = new FormData(e.target);
    const nome = String(fd.get('nome') || '').trim().slice(0, 32);
    const id = sanearIdArea(fd.get('id') || nome);
    const cor = String(fd.get('cor') || CORES_AREA[0].cor);
    if (!nome || !id) { toast('Indique um nome válido para a área'); return; }
    if (AREA_POR_ID[id]) { toast(`Já existe uma área com o código ${id}`); return; }
    if (AREAS.length >= MAX_AREAS_TOTAL) { toast(`Limite máximo de ${MAX_AREAS_TOTAL} áreas atingido`); return; }
    const desde = lerVigencia(fd.get('desde'));
    if (desde === undefined) return;
    const nova = definirInicio({ id, nome, cor, ativa: true, ordem: AREAS.length }, desde);
    Sync.guardarEstrutura(ENF_LISTA, [...AREAS.map(a => ({ ...a })), nova]);
    return;
  }
  if (form === 'add-enf') {
    e.preventDefault();
    const fd = new FormData(e.target);
    const nome = String(fd.get('nome') || '').trim().slice(0, 32);
    const id = sanearIdEnf(fd.get('id') || nome);
    const area = String(fd.get('area') || areasAtivas()[0]?.id || 'A');
    const opcional = fd.get('opcional') === 'on';
    if (!nome || !id) { toast('Indique um nome válido'); return; }
    if (ENF_LISTA.some(x => x.id === id)) { toast(`Já existe uma enfermaria com o código ${id}`); return; }
    if (ENF_LISTA.length >= MAX_ENF_TOTAL) { toast(`Limite máximo de ${MAX_ENF_TOTAL} enfermarias atingido`); return; }
    const desde = lerVigencia(fd.get('desde'));
    if (desde === undefined) return;
    const nova = definirInicio({ id, nome, area, ativa: true, opcional, ordem: ENF_LISTA.length }, desde);
    Sync.guardarEstrutura([...ENF_LISTA.map(x => ({ ...x })), nova]);
    return;
  }
  if (form === 'fecho-periodo') {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = String(fd.get('fechadosAte') || '').trim();
    if (data && lerDataTexto(data) !== data) { toast('Data inválida'); return; }
    Sync.definirFechoPeriodo(data || null);
    return;
  }
  if (form === 'data-manual') {
    e.preventDefault();
    const inp = document.getElementById('dataTexto');
    const d = lerDataTexto(inp.value);
    if (!d) { toast('Data inválida. Use o formato dd/mm/aaaa'); inp.focus(); return; }
    inp.blur();
    irPara(d);
  }
});

document.addEventListener('toggle', e => {
  if (e.target.matches?.('.faltas')) estado.faltasAbertas = e.target.open;
  const dobra = e.target.dataset?.dobra;
  if (dobra) e.target.open ? estado.dobrasAbertas.add(dobra) : estado.dobrasAbertas.delete(dobra);
}, true);
document.addEventListener('focusout', () => {
  setTimeout(() => { if (renderPendente && !(document.activeElement && document.activeElement.matches('input, select'))) render(); }, 50);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { descarregarObsPendentes(); Sync.enviarAgora(); }
  else {
    verificarMudancaDia();
    if (Sync.user && Sync.acesso === 'sem-acesso') { Sync.desligarConfig(); Sync.verificarAcesso(); }
  }
});
window.addEventListener('pagehide', () => { descarregarObsPendentes(); Sync.enviarAgora(); });
window.addEventListener('offline', () => { if (Sync.ativo) { Sync.estado = 'sem-rede'; atualizarIndicadorNuvem(); } });
window.addEventListener('online', () => { if (Sync.ativo && Sync.estado === 'sem-rede') { Sync.estado = 'pendente'; atualizarIndicadorNuvem(); } });

let dataFixaPedida = false;
const pedirDataFixa = () => { if (dataFixaPedida) return; dataFixaPedida = true; requestAnimationFrame(() => { dataFixaPedida = false; atualizarDataFixa(); }); };
window.addEventListener('scroll', pedirDataFixa, { passive: true });
window.addEventListener('resize', pedirDataFixa);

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

mqEscuro.addEventListener('change', aplicarTema);
document.getElementById('btnTema')?.addEventListener('click', () => {
  definirTema(TEMA_SEGUINTE[temaAtual()][0]);
});
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  pedidoInstalacao = e;
  atualizarBotaoInstalar();
  if (estado.tab === 'definicoes') renderRemoto();
});
window.addEventListener('appinstalled', () => { pedidoInstalacao = null; atualizarBotaoInstalar(); toast('Aplicação instalada'); });
document.getElementById('btnNuvem')?.addEventListener('click', () => {
  estado.tab = 'definicoes'; estado.abaDef = 'conta'; render(false);
});
document.getElementById('btnInstalar')?.addEventListener('click', instalar);

/* ---------- Exposição global (compatibilidade com testes E2E / unitários / scripts) ---------- */
Object.assign(globalThis, {
  CopiaAuto, copiasAApagar, construirCopia,
  VERSAO, DATA_VERSAO, COPYRIGHT,
  AREAS, AREA_POR_ID, AREA_BASE_IDS, CORES_AREA, ENF, ORDEM_ENF, ENF_OPCIONAIS, ENF_LISTA,
  INDICADORES, IND, PROPS_ENF, PROPS_AREA, PROPS, PROPS_REC, TODOS_CAMPOS,
  estadoEstrutura, aplicarEstrutura, areasAtivas, areasDoDia, areasDoPeriodo,
  enfermariasDoDia, enfermariasDoPeriodo, temValorArea,
  areasEm, areaEm, situacaoEm, aplicarVigencia, inicioDe, definirInicio, descreverAlteracoes, payloadEstrutura, fundirEstrutura,
  importarCopia, exportarCopia, exportar, semAcentos, graficoSvg, valorCampo, zerarArea,
  sanearIdEnf, sanearIdArea, pareceDadosDoente,
  lerDataTexto, inicioSemana, semanaIso, somaDias, hojeIso, periodoValido,
  somaArea, totalArea, divergeArea, divergeReal, areaCompleta, estadoRegisto,
  semContagens, registoVazio, textoArFa, limparObs, limparNome, sanear, textoPdf,
  estatisticasPeriodo, comparacaoPeriodo, diasComparaveis, diasHomologos, diasParaMedia, altasPorCama, linhasResumo, cabResumo, mediasSemanaFds, diasEmFalta, avisosPlausibilidade, feriado, pascoa,
  construirTabela, construirTabelas, gerarCSV, gerarHistoricoCSV, gerarXLSX, gerarPDF,
  BD, dados, meta, pendentesLocais, marcarPendente, limparPendentes,
  estado, diaFechado, confirmar, toast, toastDesfazer, obsPendentes,
  descarregarObsPendentes, Notificacoes, Sync, editar, render, renderRemoto,
  atualizarResumo, verificarMudancaDia,
});
Object.defineProperty(globalThis, 'hoje', {
  configurable: true,
  get: getHoje,
  set: setHoje,
});

/* ---------- Arranque ---------- */
carregarEstruturaLocal();
AREAS.forEach(a => estado.exp.areas.add(a.id));
ORDEM_ENF.forEach(id => estado.exp.enf.add(id));
aplicarTema();
atualizarBotaoInstalar();
setInterval(verificarMudancaDia, 60000);
configurarCopiaAuto({ render: () => { if (estado.tab === 'definicoes') renderRemoto(); } });
setInterval(() => CopiaAuto.verificar(), 30 * 60000);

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
    if (IDS_ABAS_DEF.includes(uiSalva.abaDef)) estado.abaDef = uiSalva.abaDef;
    if (typeof uiSalva.data === 'string' && lerDataTexto(uiSalva.data) === uiSalva.data) estado.data = uiSalva.data;
    if (['dia', 'semana', 'mes', 'ano'].includes(uiSalva.vistaTotais)) estado.vistaTotais = uiSalva.vistaTotais;
    if (uiSalva.mesCal && Number.isInteger(uiSalva.mesCal.ano) && Number.isInteger(uiSalva.mesCal.mes)) estado.mesCal = uiSalva.mesCal;
    if (typeof uiSalva.calAberto === 'boolean') estado.calAberto = uiSalva.calAberto;
    if (Array.isArray(uiSalva.areasAbertas)) uiSalva.areasAbertas.forEach(id => { if (AREA_POR_ID[id]) estado.areasAbertas.add(id); });
  }
  render(false);
  Sync.iniciar();
  CopiaAuto.iniciar().then(() => { if (estado.tab === 'definicoes') renderRemoto(); setTimeout(() => CopiaAuto.verificar(), 10000); });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const tinhaControlador = !!navigator.serviceWorker.controller;
    let recarregado = false;
    const seguro = () => !document.getElementById('modal').open
      && !(document.activeElement && document.activeElement.matches('input, select'))
      && !Sync.filaEnvio.size
      && Sync.enviosEmCurso === 0
      && !obsPendentes.size;
    const guardarUi = () => {
      try {
        sessionStorage.setItem('registo-altas-ui', JSON.stringify({
          tab: estado.tab, data: estado.data, vistaTotais: estado.vistaTotais, abaDef: estado.abaDef,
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
