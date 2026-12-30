import { hojeIso, somaDias } from './datas.js';
import { AREAS, ORDEM_ENF, estadoEstrutura } from './estrutura.js';
import { esc } from './calculos.js';

export const DIAS_AVISO_PASSADO = 14;

let _hoje = hojeIso();
export function getHoje() { return _hoje; }
export function setHoje(v) { _hoje = v; }

export const estado = {
  tab: 'registo',
  data: _hoje,
  mesCal: { ano: Number(_hoje.slice(0, 4)), mes: Number(_hoje.slice(5, 7)) - 1 },
  calAberto: true,
  vistaTotais: 'dia',
  abaDef: 'geral', // separador das Definições
  dobrasAbertas: new Set(), // secções abertas em Conta e Estrutura (recolhidas por defeito)
  manualAberto: new Set(),
  areasAbertas: new Set(),
  faltasAbertas: false,
  soCompletos: localStorage.getItem('mediasCompletos') === '1', // médias dos Totais só com dias completos
  exp: {
    de: `${_hoje.slice(0, 8)}01`,
    ate: _hoje,
    areas: new Set(AREAS.map(a => a.id)),
    enf: new Set(ORDEM_ENF),
    vazios: false,
    ind: new Set(['alt', 'ret', 'fda']),
    acao: 'descarregar',
    excluirIncompletos: false,
  },
  futuroOk: new Set(),  // datas futuras confirmadas
  passadoOk: new Set(), // datas >14 dias confirmadas
  fechadoOk: new Set(), // datas fechadas confirmadas por admin
  obsBusca: '',
  obsAreaFiltro: '',
};

export const diaFechado = data => !!(estadoEstrutura.fechadosAte && data <= estadoEstrutura.fechadosAte);

export const obsPendentes = new Map(); // areaId -> { data, timer, texto, original }
export const ATRASO_OBS = 2500;

let temporizadorToast;
let acaoDesfazerAtual = null;

export function toast(txt, ms = 2200) {
  const t = document.getElementById('toast');
  if (!t) return;
  acaoDesfazerAtual = null;
  t.classList.remove('com-acao');
  t.textContent = txt;
  t.classList.add('mostrar');
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => t.classList.remove('mostrar'), ms);
}

export function toastDesfazer(txt, fnDesfazer, ms = 10000) {
  const t = document.getElementById('toast');
  if (!t) return;
  acaoDesfazerAtual = fnDesfazer;
  t.classList.add('com-acao');
  t.innerHTML = `<span>${esc(txt)}</span><button type="button" class="toast-btn" data-toast-acao="desfazer">Desfazer</button>`;
  t.classList.add('mostrar');
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => {
    t.classList.remove('mostrar', 'com-acao');
    acaoDesfazerAtual = null;
  }, ms);
}

export function executarDesfazer() {
  if (!acaoDesfazerAtual) return;
  const fn = acaoDesfazerAtual;
  acaoDesfazerAtual = null;
  clearTimeout(temporizadorToast);
  const t = document.getElementById('toast');
  if (t) t.classList.remove('mostrar', 'com-acao');
  fn();
}

export let renderPendente = false;
export function setRenderPendente(v) { renderPendente = v; }

let onRenderRemoto = () => {};
export function setRenderRemotoHandler(fn) { onRenderRemoto = fn; }

// Janela de diálogo acessível (elemento <dialog> nativo: Esc fecha, foco retido e devolvido).
// Fila síncrona quando livre + FIFO quando concorrente.
let modalAtivo = false;
const filaModal = [];
export function confirmar(opc) {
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
      d.querySelectorAll('input[id], select[id]').forEach(i => { confirmar.campos[i.id] = i.type === 'checkbox' ? i.checked : i.value; });
      d.innerHTML = '';
      if (renderPendente) setTimeout(() => onRenderRemoto(), 0);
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

export const ehDataAntiga = data => data < somaDias(_hoje, -DIAS_AVISO_PASSADO);
