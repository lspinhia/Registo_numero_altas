'use strict';
/*
 * Registo de Altas — Serviço de Medicina Interna
 * Aplicação web instalável (PWA). Os dados são guardados exclusivamente
 * neste dispositivo (IndexedDB) e consistem apenas em contagens diárias.
 */

const VERSAO = '1.2.0';

/* ---------- Estrutura do Serviço ---------- */
const AREAS = [
  { id: 'A', nome: 'Área A', cor: '#0e7490', enf: [['3B', 'Med. 3-B'], ['3C', 'Med. 3-C']] },
  { id: 'B', nome: 'Área B', cor: '#4f46e5', enf: [['1A', 'Med. 1-A'], ['1B', 'Med. 1-B'], ['1C', 'Med. 1-C']] },
  { id: 'C', nome: 'Área C', cor: '#c2410c', enf: [['1D', 'Med. 1-D'], ['2A', 'Med. 2-A'], ['2C', 'Med. 2-C'], ['UCIMI', 'UCIMI']] },
  { id: 'D', nome: 'Área D', cor: '#be185d', enf: [['2B', 'Med. 2-B'], ['2D', 'Med. 2-D'], ['2F', 'Med. 2-F']] },
];
const ENF = {};
const ORDEM_ENF = [];
AREAS.forEach(a => a.enf.forEach(([id, nome]) => { ENF[id] = { id, nome, area: a }; ORDEM_ENF.push(id); }));
const AREA_POR_ID = Object.fromEntries(AREAS.map(a => [a.id, a]));

/* ---------- Datas ---------- */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIAS_ABREV = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const INICIAIS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const deIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const hojeIso = () => iso(new Date());
const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const fmtCurta = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
const fmtLonga = s => { const d = deIso(s); return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const diaSemana = s => DIAS_SEMANA[deIso(s).getDay()];
const diaAbrev = s => DIAS_ABREV[deIso(s).getDay()];
const nomeMes = (ano, mes) => `${MESES[mes]} de ${ano}`;
const ultimoDiaMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();

function lerDataTexto(t) {
  t = (t || '').trim();
  let y, m, d;
  let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (r) { [y, m, d] = [+r[1], +r[2], +r[3]]; }
  else {
    r = t.match(/^(\d{1,2})[\/\-. ](\d{1,2})(?:[\/\-. ](\d{2}|\d{4}))?$/);
    if (r) { d = +r[1]; m = +r[2]; y = r[3] ? +r[3] : new Date().getFullYear(); if (y < 100) y += 2000; }
    else {
      r = t.match(/^(\d{2})(\d{2})(\d{4})$/); // 12122026
      if (!r) return null;
      d = +r[1]; m = +r[2]; y = +r[3];
    }
  }
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return iso(dt);
}

function rotuloRelativo(s) {
  const h = hojeIso();
  if (s === h) return 'Hoje';
  if (s === somaDias(h, -1)) return 'Ontem';
  if (s === somaDias(h, 1)) return 'Amanhã';
  if (s > h) return 'Data futura';
  return '';
}

/* ---------- Utilitários ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = v => (v === null || v === undefined) ? '—' : String(v);
const fmtMedia = v => (v === null || v === undefined) ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ehInteiro = v => Number.isInteger(v) && v >= 0;

let temporizadorToast;
function toast(txt) {
  const t = document.getElementById('toast');
  t.textContent = txt;
  t.classList.add('mostrar');
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => t.classList.remove('mostrar'), 1800);
}

function confirmar({ titulo, texto, ok = 'Confirmar', perigo = false }) {
  return new Promise(resolve => {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="modal-caixa" role="dialog" aria-modal="true" aria-labelledby="mTit">
      <h2 id="mTit">${esc(titulo)}</h2><p>${esc(texto)}</p>
      <div class="botoes-linha">
        <button class="btn sec" data-r="0">Cancelar</button>
        <button class="btn ${perigo ? 'perigo-cheio' : ''}" data-r="1">${esc(ok)}</button>
      </div></div>`;
    m.hidden = false;
    const fechar = r => { m.hidden = true; m.innerHTML = ''; resolve(r); };
    m.onclick = e => {
      const b = e.target.closest('[data-r]');
      if (b) fechar(b.dataset.r === '1');
      else if (e.target === m) fechar(false);
    };
    m.querySelector('[data-r="1"]').focus();
  });
}

/* ---------- Base de dados local (IndexedDB) ---------- */
const BD = {
  db: null,
  abrir() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('registo-altas-mi', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('dias')) db.createObjectStore('dias', { keyPath: 'data' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'data' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  _tx(modo, fn, loja = 'dias') {
    return new Promise((res, rej) => {
      const tx = this.db.transaction(loja, modo);
      const st = tx.objectStore(loja);
      const out = fn(st);
      tx.oncomplete = () => res(out && out.result);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  },
  todos(loja = 'dias') { return this._tx('readonly', st => st.getAll(), loja); },
  gravar(rec, loja = 'dias') { return this._tx('readwrite', st => st.put(rec), loja); },
  apagar(data, loja = 'dias') { return this._tx('readwrite', st => st.delete(data), loja); },
  limpar(loja = 'dias') { return this._tx('readwrite', st => st.clear(), loja); },
};

const dados = new Map(); // data ISO -> { data, enf: {id: n}, man: {area: n}, atualizado }

function registoVazio(rec) {
  return !rec || (!Object.keys(rec.enf || {}).length && !Object.keys(rec.man || {}).length);
}

function editar(data, fn, silencioso = false) {
  const atual = dados.get(data);
  const rec = atual ? { data, enf: { ...atual.enf }, man: { ...atual.man } } : { data, enf: {}, man: {} };
  fn(rec);
  const agora = new Date().toISOString();
  const campos = [...ORDEM_ENF.map(id => `enf_${id}`), ...AREAS.map(a => `man_${a.id}`)];
  const mudados = campos.filter(c => valorCampo(atual, c) !== valorCampo(rec, c));
  if (!mudados.length) return;
  rec.atualizado = agora;
  const m = obterMeta(data);
  const por = Sync.ativo ? Sync.email : '';
  const envio = {};
  mudados.forEach(c => { m.ts[c] = agora; m.por[c] = por; envio[c] = { v: valorCampo(rec, c), ts: agora, por }; });
  guardarMeta(data, m);
  gravarLocal(rec);
  Sync.enviar([{ data, campos: envio }]);
  if (!silencioso) toast('Guardado');
}
function erroGravacao(e) { console.error(e); toast('Erro ao guardar os dados'); }

/* ---------- Cálculos ---------- */
function somaArea(rec, area) {
  if (!rec) return null;
  let s = 0, n = 0;
  for (const [id] of area.enf) { const v = rec.enf?.[id]; if (ehInteiro(v)) { s += v; n++; } }
  return n ? s : null;
}
function manualArea(rec, area) { const v = rec?.man?.[area.id]; return ehInteiro(v) ? v : null; }
function totalArea(rec, area) { const m = manualArea(rec, area); return m !== null ? m : somaArea(rec, area); }
function divergeArea(rec, area) {
  const m = manualArea(rec, area), s = somaArea(rec, area);
  return m !== null && s !== null && m !== s;
}
function totalServico(rec, areas = AREAS) {
  let s = 0, n = 0;
  for (const a of areas) { const t = totalArea(rec, a); if (t !== null) { s += t; n++; } }
  return n ? s : null;
}
function enfRegistadas(rec) { return rec ? ORDEM_ENF.filter(id => ehInteiro(rec.enf?.[id])).length : 0; }
function origemArea(rec, area) {
  if (manualArea(rec, area) !== null) return divergeArea(rec, area) ? 'total manual · diverge da soma' : 'total manual';
  if (somaArea(rec, area) !== null) {
    const n = area.enf.filter(([id]) => ehInteiro(rec.enf?.[id])).length;
    return n === area.enf.length ? 'soma das enfermarias' : `soma parcial (${n}/${area.enf.length})`;
  }
  return 'sem registo';
}

/* ---------- Estado da interface ---------- */
const hoje = hojeIso();
const estado = {
  tab: 'registo',
  data: hoje,
  mesCal: { ano: deIso(hoje).getFullYear(), mes: deIso(hoje).getMonth() },
  calAberto: true,
  vistaTotais: 'dia',
  manualAberto: new Set(),
  exp: {
    de: `${hoje.slice(0, 8)}01`,
    ate: hoje,
    areas: new Set(AREAS.map(a => a.id)),
    enf: new Set(ORDEM_ENF),
    vazios: false,
    acao: 'descarregar',
  },
};

function irPara(data) {
  estado.data = data;
  const d = deIso(data);
  estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
  estado.manualAberto.clear();
  render();
}

/* ---------- Componentes ---------- */
const SVG = {
  esq: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  dir: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>',
};

function blocoData() {
  const rel = rotuloRelativo(estado.data);
  return `<section class="cartao">
    <div class="data-nav">
      <button class="icone" data-acao="dia-ant" aria-label="Dia anterior">${SVG.esq}</button>
      <div class="data-txt"><div class="data-longa">${fmtLonga(estado.data)}</div><div class="data-sub">${rel}</div></div>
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

function blocoCalendario() {
  if (!estado.calAberto) return '';
  const { ano, mes } = estado.mesCal;
  const offset = (new Date(ano, mes, 1).getDay() + 6) % 7;
  const n = ultimoDiaMes(ano, mes);
  let totalMes = 0, diasReg = 0;
  let cel = INICIAIS.map(l => `<div class="cal-sem">${l}</div>`).join('');
  for (let i = 0; i < offset; i++) cel += '<div></div>';
  for (let d = 1; d <= n; d++) {
    const s = `${ano}-${pad(mes + 1)}-${pad(d)}`;
    const rec = dados.get(s);
    const t = totalServico(rec);
    if (rec) diasReg++;
    if (t !== null) totalMes += t;
    const dow = deIso(s).getDay();
    const cls = ['cal-dia', rec ? 'com' : '', s === estado.data ? 'sel' : '', s === hoje ? 'hoje' : '', (dow === 0 || dow === 6) ? 'fds' : ''].join(' ');
    cel += `<button class="${cls}" data-dia="${s}" aria-label="${fmtLonga(s)}${t !== null ? `, ${t} altas` : ''}"><span>${d}</span><small>${t !== null ? t : ''}</small></button>`;
  }
  return `<section class="cartao">
    <div class="cal-cab">
      <button class="icone" data-acao="mes-ant" aria-label="Mês anterior">${SVG.esq}</button>
      <h2>${nomeMes(ano, mes)}<small>${diasReg} dias registados · ${totalMes} altas</small></h2>
      <button class="icone" data-acao="mes-seg" aria-label="Mês seguinte">${SVG.dir}</button>
    </div>
    <div class="cal-grelha">${cel}</div>
    <div class="cal-legenda"><span><i style="background:var(--realce)"></i>com registo</span><span><i style="box-shadow:inset 0 0 0 2px var(--primaria-2)"></i>hoje</span><span>o número indica o total de altas</span></div>
  </section>`;
}

function stepper(campo, valor, rotulo) {
  return `<div class="stepper">
    <button type="button" data-passo="-1" data-campo="${campo}" aria-label="Diminuir ${esc(rotulo)}">−</button>
    <input type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="${campo}" value="${valor ?? ''}" placeholder="—" aria-label="${esc(rotulo)}">
    <button type="button" data-passo="1" data-campo="${campo}" aria-label="Aumentar ${esc(rotulo)}">+</button>
  </div>`;
}

function cartaoArea(a, rec) {
  const man = manualArea(rec, a);
  const aberto = man !== null || estado.manualAberto.has(a.id);
  return `<section class="cartao area" style="--cor:${a.cor}">
    <header class="area-cab">
      <div><h2>${a.nome}</h2><p>${a.enf.map(e => e[1]).join(' · ')}</p></div>
      <div class="area-total"><span class="n" data-total-area="${a.id}">—</span><span class="origem" data-origem-area="${a.id}"></span></div>
    </header>
    <div class="aviso" data-aviso-area="${a.id}" hidden></div>
    ${a.enf.map(([id, nome]) => `<div class="linha"><span class="rot">${nome}</span>${stepper(`enf:${id}`, rec?.enf?.[id], nome)}</div>`).join('')}
    <div class="manual">
      <label class="interruptor"><input type="checkbox" data-manual-toggle="${a.id}" ${aberto ? 'checked' : ''}><span class="pista"></span><span>Introduzir o total da área manualmente</span></label>
      <div class="linha" data-manual-linha="${a.id}" ${aberto ? '' : 'hidden'}><span class="rot">Total ${a.nome}</span>${stepper(`man:${a.id}`, man, `Total manual da ${a.nome}`)}</div>
    </div>
  </section>`;
}

/* ---------- Vista: Registo ---------- */
function vistaRegisto() {
  const rec = dados.get(estado.data);
  return `${blocoData()}${blocoCalendario()}
    <section class="cartao resumo-dia">
      <div><div class="rot">Total do Serviço neste dia</div><div class="sub" id="resumoSub"></div></div>
      <div class="n" id="resumoTotal">—</div>
    </section>
    ${AREAS.map(a => cartaoArea(a, rec)).join('')}
    <div class="acoes-dia">
      <button class="btn sec" data-acao="sem-altas">Marcar dia sem altas (tudo a 0)</button>
      <button class="btn perigo" data-acao="limpar-dia">Apagar registo do dia</button>
    </div>
    <p class="info" style="text-align:center">Os valores são guardados automaticamente. Um campo vazio («—») significa que a enfermaria ainda não foi registada; para indicar ausência de altas, introduza 0.</p>`;
}

function atualizarResumo() {
  if (estado.tab !== 'registo') return;
  const rec = dados.get(estado.data);
  for (const a of AREAS) {
    const t = totalArea(rec, a);
    const elN = document.querySelector(`[data-total-area="${a.id}"]`);
    const elO = document.querySelector(`[data-origem-area="${a.id}"]`);
    const elA = document.querySelector(`[data-aviso-area="${a.id}"]`);
    if (!elN) continue;
    elN.textContent = fmtNum(t);
    elO.textContent = origemArea(rec, a);
    if (divergeArea(rec, a)) {
      elA.hidden = false;
      elA.textContent = `⚠ O total manual (${manualArea(rec, a)}) difere da soma das enfermarias (${somaArea(rec, a)}). Prevalece o total manual.`;
    } else elA.hidden = true;
  }
  const ts = totalServico(rec);
  document.getElementById('resumoTotal').textContent = fmtNum(ts);
  const nAreas = AREAS.filter(a => totalArea(rec, a) !== null).length;
  const ult = ultimaAlteracao(estado.data);
  const txtUlt = rec && ult && ult.por ? ` · última alteração: ${ult.por}, ${new Date(ult.ts).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : '';
  document.getElementById('resumoSub').textContent = rec
    ? `${nAreas} de 4 áreas com total · ${enfRegistadas(rec)} de ${ORDEM_ENF.length} enfermarias registadas${txtUlt}`
    : 'Ainda sem registo';
  const cel = document.querySelector(`.cal-dia[data-dia="${estado.data}"]`);
  if (cel) {
    cel.classList.toggle('com', !!rec);
    cel.querySelector('small').textContent = ts !== null ? ts : '';
  }
}

function definirCampo(campo, texto) {
  const [tipo, id] = campo.split(':');
  let v = texto === '' || texto === null ? null : parseInt(texto, 10);
  if (v !== null && (isNaN(v) || v < 0)) v = v < 0 ? 0 : null;
  if (v !== null && v > 999) v = 999;
  editar(estado.data, rec => {
    const obj = tipo === 'enf' ? rec.enf : rec.man;
    if (v === null) delete obj[id]; else obj[id] = v;
  });
  atualizarResumo();
}

/* ---------- Vista: Totais ---------- */
function barras(itens, max) {
  return `<ul class="barras">${itens.map(it => `<li style="--cor:${it.cor}">
      <span>${it.ponto ? '<i class="ponto"></i>' : ''}${esc(it.nome)}</span>
      <div class="barra"><i style="width:${it.v && max ? Math.max(3, Math.round(it.v / max * 100)) : 0}%"></i></div>
      <b>${fmtNum(it.v)}</b></li>`).join('')}</ul>`;
}

function vistaTotaisDia() {
  const rec = dados.get(estado.data);
  if (!rec) {
    return `<section class="cartao vazio"><div class="grande">📋</div><p>Não existe registo para ${fmtLonga(estado.data)}.</p>
      <button class="btn" data-tab="registo">Registar este dia</button></section>`;
  }
  const ts = totalServico(rec);
  const heroi = `<section class="cartao heroi">
    <div class="rot">Total de altas do Serviço</div>
    <div class="n">${fmtNum(ts)}</div>
    <div class="sub">${enfRegistadas(rec)} de ${ORDEM_ENF.length} enfermarias registadas</div>
    <div class="chips-areas">${AREAS.map(a => `<span>${a.nome}: ${fmtNum(totalArea(rec, a))}</span>`).join('')}</div>
  </section>`;
  const maxEnf = Math.max(1, ...ORDEM_ENF.map(id => rec.enf?.[id] ?? 0));
  const areas = AREAS.map(a => {
    const t = totalArea(rec, a);
    const diverge = divergeArea(rec, a);
    const itens = a.enf.map(([id, nome]) => ({ nome, v: ehInteiro(rec.enf?.[id]) ? rec.enf[id] : null, cor: a.cor }));
    const nota = diverge ? `<p class="info">Soma das enfermarias: ${somaArea(rec, a)}</p>` : '';
    return `<section class="cartao area-tot" style="--cor:${a.cor}">
      <div class="area-tot-cab"><h3>${a.nome}</h3><span class="n">${fmtNum(t)}</span></div>
      <span class="selo ${diverge ? 'aviso-selo' : ''}">${origemArea(rec, a)}</span>
      ${barras(itens, maxEnf)}${nota}
    </section>`;
  }).join('');
  const porEnf = ORDEM_ENF.map(id => ({ nome: ENF[id].nome, v: ehInteiro(rec.enf?.[id]) ? rec.enf[id] : null, cor: ENF[id].area.cor, ponto: true }))
    .sort((x, y) => (y.v ?? -1) - (x.v ?? -1));
  return `${heroi}
    <h2 class="tit-seccao">Por área, com discriminação por enfermaria</h2>
    <div class="grelha-areas">${areas}</div>
    <h2 class="tit-seccao">Por enfermaria</h2>
    <section class="cartao">${barras(porEnf, maxEnf)}</section>`;
}

function vistaTotaisMes() {
  const { ano, mes } = estado.mesCal;
  const n = ultimoDiaMes(ano, mes);
  const linhas = [];
  const somaA = Object.fromEntries(AREAS.map(a => [a.id, 0]));
  const somaE = Object.fromEntries(ORDEM_ENF.map(id => [id, 0]));
  let somaT = 0, nDias = 0;
  for (let d = 1; d <= n; d++) {
    const s = `${ano}-${pad(mes + 1)}-${pad(d)}`;
    const rec = dados.get(s);
    if (!rec) continue;
    nDias++;
    const t = totalServico(rec);
    if (t !== null) somaT += t;
    AREAS.forEach(a => { const v = totalArea(rec, a); if (v !== null) somaA[a.id] += v; });
    ORDEM_ENF.forEach(id => { if (ehInteiro(rec.enf?.[id])) somaE[id] += rec.enf[id]; });
    linhas.push(`<tr data-dia="${s}"><td>${pad(d)} <small style="color:var(--suave)">${diaAbrev(s)}</small></td>${AREAS.map(a => `<td class="${manualArea(rec, a) !== null ? 'man' : ''}">${fmtNum(totalArea(rec, a))}</td>`).join('')}<td class="tot">${fmtNum(t)}</td></tr>`);
  }
  const cab = `<div class="cal-cab cartao" style="margin-bottom:12px">
      <button class="icone" data-acao="mes-ant" aria-label="Mês anterior">${SVG.esq}</button>
      <h2>${nomeMes(ano, mes)}<small>${nDias} dias registados</small></h2>
      <button class="icone" data-acao="mes-seg" aria-label="Mês seguinte">${SVG.dir}</button></div>`;
  if (!nDias) return `${cab}<section class="cartao vazio"><div class="grande">🗓️</div><p>Sem registos neste mês.</p></section>`;
  const media = v => fmtMedia(v / nDias);
  const maxE = Math.max(1, ...Object.values(somaE));
  return `${cab}
    <section class="cartao heroi"><div class="rot">Total do Serviço no mês</div><div class="n">${somaT}</div>
      <div class="sub">média de ${media(somaT)} altas por dia registado</div>
      <div class="chips-areas">${AREAS.map(a => `<span>${a.nome}: ${somaA[a.id]}</span>`).join('')}</div></section>
    <h2 class="tit-seccao">Totais diários</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab">
      <thead><tr><th>Dia</th>${AREAS.map(a => `<th>${a.id}</th>`).join('')}<th>Total</th></tr></thead>
      <tbody>${linhas.join('')}</tbody>
      <tfoot><tr><td>Total</td>${AREAS.map(a => `<td>${somaA[a.id]}</td>`).join('')}<td>${somaT}</td></tr>
      <tr><td>Média/dia</td>${AREAS.map(a => `<td>${media(somaA[a.id])}</td>`).join('')}<td>${media(somaT)}</td></tr></tfoot>
    </table></div><p class="info">* total da área introduzido manualmente. Toque num dia para o abrir.</p></section>
    <h2 class="tit-seccao">Por enfermaria no mês</h2>
    <section class="cartao">${barras(ORDEM_ENF.map(id => ({ nome: ENF[id].nome, v: somaE[id], cor: ENF[id].area.cor, ponto: true })), maxE)}
      <p class="info">Soma dos valores registados por enfermaria (não inclui totais de área introduzidos apenas manualmente).</p></section>`;
}

function vistaTotais() {
  const seg = `<div class="segmentado" role="tablist">
    <button data-seg="dia" class="${estado.vistaTotais === 'dia' ? 'ativo' : ''}">Dia</button>
    <button data-seg="mes" class="${estado.vistaTotais === 'mes' ? 'ativo' : ''}">Mês</button></div>`;
  if (estado.vistaTotais === 'mes') return seg + vistaTotaisMes();
  return seg + blocoData() + blocoCalendario() + vistaTotaisDia();
}

/* ---------- Vista: Exportar ---------- */
const podePartilhar = (() => {
  try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] })); }
  catch { return false; }
})();

function atalhosPeriodo() {
  const h = deIso(hoje);
  const y = h.getFullYear(), m = h.getMonth();
  const pm = new Date(y, m - 1, 1);
  return [
    ['Hoje', hoje, hoje],
    ['Ontem', somaDias(hoje, -1), somaDias(hoje, -1)],
    ['Este mês', `${y}-${pad(m + 1)}-01`, hoje],
    ['Mês anterior', iso(pm), iso(new Date(y, m, 0))],
    ['Últimos 30 dias', somaDias(hoje, -29), hoje],
    ['Este ano', `${y}-01-01`, hoje],
    ['Ano anterior', `${y - 1}-01-01`, `${y - 1}-12-31`],
  ];
}

function vistaExportar() {
  const f = estado.exp;
  const at = atalhosPeriodo();
  const areasSel = AREAS.filter(a => f.areas.has(a.id));
  const tab = construirTabela(f);
  const totalPeriodo = tab.somas[tab.somas.length - 1];
  return `<section class="cartao">
      <h2 class="tit">Período</h2>
      <div class="grelha2">
        <label class="campo">De<input type="date" data-exp="de" value="${f.de}"></label>
        <label class="campo">Até<input type="date" data-exp="ate" value="${f.ate}"></label>
      </div>
      <div class="chips">${at.map(([r, de, ate], i) => `<button class="chip ${f.de === de && f.ate === ate ? 'ativo' : ''}" data-atalho="${i}">${r}</button>`).join('')}</div>
    </section>
    <section class="cartao">
      <h2 class="tit">Áreas <span><button class="link" data-acao="areas-todas">Todas</button></span></h2>
      <div class="chips">${AREAS.map(a => `<button class="chip ${f.areas.has(a.id) ? 'ativo' : ''}" style="--cor:${a.cor}" data-toggle-area="${a.id}">${a.nome}</button>`).join('')}</div>
    </section>
    <section class="cartao">
      <h2 class="tit">Enfermarias <span><button class="link" data-acao="enf-todas">Todas</button><button class="link" data-acao="enf-nenhuma">Nenhuma</button></span></h2>
      ${areasSel.length ? areasSel.map(a => `<div class="grupo-enf" style="--cor:${a.cor}"><h3>${a.nome}</h3>
        <div class="chips">${a.enf.map(([id, nome]) => `<button class="chip ${f.enf.has(id) ? 'ativo' : ''}" data-toggle-enf="${id}">${nome}</button>`).join('')}</div></div>`).join('')
        : '<p class="info">Selecione pelo menos uma área.</p>'}
      <p class="info">O ficheiro inclui as enfermarias selecionadas e o total de cada área selecionada.</p>
    </section>
    <section class="cartao">
      <label class="interruptor"><input type="checkbox" data-exp="vazios" ${f.vazios ? 'checked' : ''}><span class="pista"></span><span>Incluir dias sem registo</span></label>
      ${podePartilhar ? `<div class="segmentado" style="margin:12px 0 0;box-shadow:none;background:var(--fundo)">
        <button data-acao-exp="descarregar" class="${f.acao === 'descarregar' ? 'ativo' : ''}">Descarregar</button>
        <button data-acao-exp="partilhar" class="${f.acao === 'partilhar' ? 'ativo' : ''}">Partilhar</button></div>` : ''}
      <p class="info">${f.de > f.ate ? '⚠ A data inicial é posterior à data final.' : `${tab.nComRegisto === 1 ? '1 dia' : `${tab.nComRegisto} dias`} com registo no período · ${totalPeriodo ?? 0} altas nas áreas selecionadas`}</p>
      <div class="botoes-exp">
        <button class="btn" data-exportar="csv">CSV<small>texto</small></button>
        <button class="btn" data-exportar="xlsx">XLSX<small>Excel</small></button>
        <button class="btn" data-exportar="pdf">PDF<small>relatório</small></button>
      </div>
    </section>
    ${blocoSincronizacao()}
    <h2 class="tit-seccao">Cópia de segurança</h2>
    <section class="cartao">
      <p class="info" style="margin-top:0">${Sync.user ? 'Os dados estão sincronizados na nuvem. Pode, ainda assim, exportar uma cópia (ficheiro .json) para arquivo próprio.' : 'Sem sessão iniciada, os dados ficam guardados apenas neste aparelho. Exporte periodicamente uma cópia (ficheiro .json) para a poder restaurar noutro aparelho ou após reinstalar a app.'}</p>
      <div class="botoes-linha">
        <button class="btn sec" data-acao="backup-exp">Exportar cópia</button>
        <label class="btn sec">Importar cópia<input type="file" accept="application/json,.json" data-ficheiro="backup" hidden></label>
      </div>
      <p class="info">${dados.size === 1 ? '1 dia registado' : `${dados.size} dias registados`} no total.</p>
    </section>
    <section class="cartao" ${Sync.user ? 'hidden' : ''}>
      <h2 class="tit">Apagar todos os dados</h2>
      <p class="info" style="margin-top:0">Elimina definitivamente todos os registos deste dispositivo.</p>
      <button class="btn perigo" data-acao="apagar-tudo">Apagar todos os dados</button>
    </section>
    <p class="rodape">Registo de Altas · versão ${VERSAO}<br>Sem dados de doentes: apenas contagens diárias${Sync.user ? ', partilhadas pelas contas autorizadas' : ', guardadas no aparelho'}.</p>`;
}

/* ---------- Construção dos dados exportados ---------- */
function construirTabela(f) {
  const areas = AREAS.filter(a => f.areas.has(a.id));
  const grupos = areas.map(a => ({ area: a, enf: a.enf.filter(([id]) => f.enf.has(id)) }));
  const todas = areas.length === AREAS.length;
  const rotTotal = todas ? 'Total do Serviço' : 'Total das áreas selecionadas';
  const colunas = []; // {rot, tipo:'enf'|'area'|'total', id, area}
  grupos.forEach(g => {
    g.enf.forEach(([id, nome]) => colunas.push({ rot: nome, tipo: 'enf', id, area: g.area }));
    colunas.push({ rot: `Total ${g.area.nome}`, tipo: 'area', id: g.area.id, area: g.area });
  });
  colunas.push({ rot: rotTotal, tipo: 'total' });

  const linhas = [];
  let nComRegisto = 0;
  if (f.de <= f.ate && areas.length) {
    for (let d = f.de; d <= f.ate; d = somaDias(d, 1)) {
      const rec = dados.get(d);
      if (rec) nComRegisto++;
      if (!rec && !f.vazios) continue;
      const valores = colunas.map(c => {
        if (!rec) return null;
        if (c.tipo === 'enf') return ehInteiro(rec.enf?.[c.id]) ? rec.enf[c.id] : null;
        if (c.tipo === 'area') return totalArea(rec, c.area);
        return totalServico(rec, areas);
      });
      const manuais = colunas.map(c => c.tipo === 'area' && manualArea(rec, c.area) !== null);
      const notas = areas.filter(a => manualArea(rec, a) !== null).map(a => {
        const s = somaArea(rec, a);
        return `${a.nome}: total introduzido manualmente${s !== null && s !== manualArea(rec, a) ? ` (soma das enfermarias: ${s})` : ''}`;
      }).join('; ');
      linhas.push({ data: d, valores, manuais, notas });
    }
  }
  const somas = colunas.map((_, i) => {
    let s = 0, n = 0;
    linhas.forEach(l => { const v = l.valores[i]; if (v !== null) { s += v; n++; } });
    return n ? s : null;
  });
  const medias = colunas.map((_, i) => {
    let s = 0, n = 0;
    linhas.forEach(l => { const v = l.valores[i]; if (v !== null) { s += v; n++; } });
    return n ? Math.round(s / n * 10) / 10 : null;
  });
  const temNotas = linhas.some(l => l.notas);
  return { areas, grupos, colunas, linhas, somas, medias, rotTotal, temNotas, nComRegisto };
}

function descricaoFiltros(f, t) {
  const areas = t.areas.map(a => a.nome).join(', ') || '—';
  const enf = t.grupos.flatMap(g => g.enf.map(e => e[1]));
  const enfTxt = enf.length === ORDEM_ENF.length ? 'todas' : (enf.join(', ') || 'nenhuma (apenas totais de área)');
  return { periodo: `${fmtCurta(f.de)} a ${fmtCurta(f.ate)}`, areas, enf: enfTxt };
}

function nomeFicheiro(f, ext) {
  return `altas_medicina_interna_${f.de}_a_${f.ate}.${ext}`;
}

function linhasResumo(t) {
  // Área | Enfermaria | Total | Dias com registo | Média diária
  const out = [];
  t.colunas.forEach((c, i) => {
    const rot = c.tipo === 'enf' ? [c.area.nome, c.rot] : c.tipo === 'area' ? [c.area.nome, 'Total da área'] : [t.rotTotal, ''];
    const nDias = t.linhas.filter(l => l.valores[i] !== null).length;
    out.push({ rot, total: t.somas[i], dias: nDias, media: t.medias[i], tipo: c.tipo, cor: c.area?.cor });
  });
  return out;
}

/* ---------- Exportação: CSV ---------- */
function gerarCSV(f, t) {
  const sep = ';';
  const q = v => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const num = v => v === null || v === undefined ? '' : String(v).replace('.', ',');
  const cab = ['Data', 'Dia da semana', ...t.colunas.map(c => c.rot)];
  if (t.temNotas) cab.push('Notas');
  const L = [cab.map(q).join(sep)];
  t.linhas.forEach(l => {
    const r = [fmtCurta(l.data), diaSemana(l.data), ...l.valores.map(num)];
    if (t.temNotas) r.push(l.notas);
    L.push(r.map(q).join(sep));
  });
  L.push(['Total do período', '', ...t.somas.map(num)].map(q).join(sep));
  L.push(['Média diária', '', ...t.medias.map(v => v === null ? '' : v.toFixed(1).replace('.', ','))].map(q).join(sep));
  return new Blob(['﻿' + L.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
}

/* ---------- Exportação: XLSX ---------- */
const carregamentos = {};
function carregarScript(src) {
  return carregamentos[src] ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => { delete carregamentos[src]; rej(new Error(`Não foi possível carregar ${src}`)); };
    document.head.appendChild(s);
  });
}

function serialExcel(d) {
  const [y, m, dd] = d.split('-').map(Number);
  return (Date.UTC(y, m - 1, dd) - Date.UTC(1899, 11, 30)) / 86400000;
}

async function gerarXLSX(f, t) {
  await carregarScript('lib/xlsx.full.min.js');
  const X = window.XLSX;
  const filt = descricaoFiltros(f, t);
  const wb = X.utils.book_new();
  wb.Props = { Title: 'Registo de Altas — Serviço de Medicina Interna', Author: 'Registo de Altas', CreatedDate: new Date() };

  // Folha 1: altas diárias
  const cab = ['Data', 'Dia da semana', ...t.colunas.map(c => c.rot)];
  if (t.temNotas) cab.push('Notas');
  const aoa = [cab];
  t.linhas.forEach(l => {
    const r = [serialExcel(l.data), diaSemana(l.data), ...l.valores.map(v => v ?? '')];
    if (t.temNotas) r.push(l.notas);
    aoa.push(r);
  });
  aoa.push([]);
  aoa.push(['Total do período', '', ...t.somas.map(v => v ?? '')]);
  aoa.push(['Média diária', '', ...t.medias.map(v => v ?? '')]);
  const ws = X.utils.aoa_to_sheet(aoa);
  for (let r = 1; r <= t.linhas.length; r++) {
    const ref = X.utils.encode_cell({ r, c: 0 });
    if (ws[ref]) { ws[ref].t = 'n'; ws[ref].z = 'dd/mm/yyyy'; }
  }
  const rMed = aoa.length - 1;
  for (let c = 2; c < 2 + t.colunas.length; c++) {
    const ref = X.utils.encode_cell({ r: rMed, c });
    if (ws[ref] && ws[ref].t === 'n') ws[ref].z = '0.0';
  }
  ws['!cols'] = [{ wch: 12 }, { wch: 15 }, ...t.colunas.map(c => ({ wch: Math.max(9, c.rot.length + 2) })), ...(t.temNotas ? [{ wch: 60 }] : [])];
  ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, t.linhas.length), c: cab.length - 1 } }) };
  X.utils.book_append_sheet(wb, ws, 'Altas diárias');

  // Folha 2: resumo
  const res = [
    ['Registo de Altas — Serviço de Medicina Interna'],
    ['Período', filt.periodo],
    ['Áreas', filt.areas],
    ['Enfermarias', filt.enf],
    ['Dias com registo no período', t.nComRegisto],
    ['Gerado em', new Date().toLocaleString('pt-PT')],
    [],
    ['Área', 'Enfermaria / total', 'Total de altas', 'Dias com registo', 'Média diária'],
    ...linhasResumo(t).map(r => [r.rot[0], r.rot[1], r.total ?? '', r.dias, r.media ?? '']),
  ];
  const ws2 = X.utils.aoa_to_sheet(res);
  ws2['!cols'] = [{ wch: 30 }, { wch: 22 }, { wch: 15 }, { wch: 16 }, { wch: 13 }];
  for (let r = 8; r < res.length; r++) { const ref = X.utils.encode_cell({ r, c: 4 }); if (ws2[ref] && ws2[ref].t === 'n') ws2[ref].z = '0.0'; }
  X.utils.book_append_sheet(wb, ws2, 'Resumo');

  const buf = X.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ---------- Exportação: PDF ---------- */
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function clarear(rgb, f) { return rgb.map(c => Math.round(c + (255 - c) * f)); }

async function gerarPDF(f, t) {
  await carregarScript('lib/jspdf.umd.min.js');
  await carregarScript('lib/jspdf.plugin.autotable.min.js');
  const { jsPDF } = window.jspdf;
  const autoTable = window.autoTable || ((doc, o) => doc.autoTable(o));
  const nCols = t.colunas.length + 2;
  const paisagem = nCols > 8;
  const doc = new jsPDF({ orientation: paisagem ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const filt = descricaoFiltros(f, t);
  const PRIM = [11, 79, 92];

  // Cabeçalho
  doc.setFillColor(...PRIM);
  doc.rect(0, 0, W, 24, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text('Registo de Altas — Serviço de Medicina Interna', 12, 11);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  doc.text(`Período: ${filt.periodo}   ·   Áreas: ${filt.areas}`, 12, 18);
  doc.setTextColor(40);
  doc.setFontSize(8.5);
  const enfLinhas = doc.splitTextToSize(`Enfermarias: ${filt.enf}`, W - 24);
  doc.text(enfLinhas, 12, 30);
  let y = 30 + enfLinhas.length * 4;
  doc.text(`Dias com registo: ${t.nComRegisto}   ·   Total de altas (${t.rotTotal.toLowerCase()}): ${t.somas[t.somas.length - 1] ?? 0}`, 12, y);
  y += 4;

  // Cabeçalho de dois níveis
  const h1 = [{ content: 'Data', rowSpan: 2 }, { content: 'Dia', rowSpan: 2 }];
  const h2 = [];
  t.grupos.forEach(g => {
    h1.push({ content: g.area.nome, colSpan: g.enf.length + 1, styles: { fillColor: hexRgb(g.area.cor), halign: 'center' } });
    g.enf.forEach(([, nome]) => h2.push({ content: nome.replace('Med. ', ''), styles: { fillColor: clarear(hexRgb(g.area.cor), .25) } }));
    h2.push({ content: 'Total', styles: { fillColor: clarear(hexRgb(g.area.cor), .1) } });
  });
  h1.push({ content: t.rotTotal === 'Total do Serviço' ? 'Total Serviço' : 'Total', rowSpan: 2, styles: { fillColor: PRIM } });

  const corpo = t.linhas.map(l => [fmtCurta(l.data), diaAbrev(l.data), ...l.valores.map((v, i) => (v === null ? '—' : String(v)) + (l.manuais[i] ? '*' : ''))]);
  const fmtM = v => v === null ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pe = [
    [{ content: 'Total do período', colSpan: 2 }, ...t.somas.map(v => fmtNum(v))],
    [{ content: 'Média diária', colSpan: 2 }, ...t.medias.map(fmtM)],
  ];
  const colTot = new Set(t.colunas.map((c, i) => c.tipo !== 'enf' ? i + 2 : -1));
  const fs = nCols > 16 ? 7 : nCols > 11 ? 8 : 9;

  autoTable(doc, {
    startY: y + 2,
    head: [h1, h2],
    body: corpo.length ? corpo : [[{ content: 'Sem registos no período selecionado.', colSpan: nCols, styles: { halign: 'center', textColor: 120 } }]],
    foot: corpo.length ? pe : undefined,
    theme: 'grid',
    margin: { left: 10, right: 10, bottom: 14 },
    styles: { fontSize: fs, cellPadding: 1.4, halign: 'center', valign: 'middle', lineColor: [210, 220, 224], lineWidth: .2 },
    headStyles: { fillColor: PRIM, textColor: 255, fontStyle: 'bold', halign: 'center' },
    footStyles: { fillColor: [224, 242, 244], textColor: [11, 79, 92], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 250, 251] },
    columnStyles: { 0: { halign: 'left', cellWidth: 20 }, 1: { halign: 'left', cellWidth: 11 } },
    didParseCell: d => {
      if ((d.section === 'body' || d.section === 'foot') && colTot.has(d.column.index)) d.cell.styles.fontStyle = 'bold';
      if (d.section === 'body' && d.column.index === nCols - 1) d.cell.styles.textColor = PRIM;
    },
  });

  let yy = doc.lastAutoTable.finalY + 6;
  const temMan = t.linhas.some(l => l.manuais.some(Boolean));
  if (temMan) { doc.setFontSize(8); doc.setTextColor(90); doc.text('* Total da área introduzido manualmente.', 10, yy); yy += 5; }
  if (t.temNotas) {
    const notas = t.linhas.filter(l => l.notas).map(l => `${fmtCurta(l.data)} — ${l.notas}`);
    doc.setFontSize(8); doc.setTextColor(90);
    const txt = doc.splitTextToSize(`Notas: ${notas.join(' | ')}`, W - 20);
    if (yy + txt.length * 3.6 > doc.internal.pageSize.getHeight() - 16) { doc.addPage(); yy = 16; }
    doc.text(txt, 10, yy); yy += txt.length * 3.6 + 4;
  }

  // Resumo do período
  const resumo = linhasResumo(t);
  if (yy > doc.internal.pageSize.getHeight() - 50) { doc.addPage(); yy = 16; }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...PRIM);
  doc.text('Resumo do período', 10, yy);
  autoTable(doc, {
    startY: yy + 3,
    head: [['Área', 'Enfermaria / total', 'Total de altas', 'Dias com registo', 'Média diária']],
    body: resumo.map(r => [r.rot[0], r.rot[1], fmtNum(r.total), String(r.dias), fmtM(r.media)]),
    theme: 'striped',
    margin: { left: 10, right: 10, bottom: 14 },
    tableWidth: Math.min(W - 20, 180),
    styles: { fontSize: 9, cellPadding: 1.6 },
    headStyles: { fillColor: PRIM },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    didParseCell: d => {
      if (d.section !== 'body') return;
      const r = resumo[d.row.index];
      if (r.tipo !== 'enf') d.cell.styles.fontStyle = 'bold';
      if (r.tipo === 'total') d.cell.styles.fillColor = [224, 242, 244];
      if (d.column.index === 0 && r.cor) d.cell.styles.textColor = hexRgb(r.cor);
    },
  });

  // Rodapé
  const nPag = doc.getNumberOfPages();
  const gerado = new Date().toLocaleString('pt-PT');
  for (let p = 1; p <= nPag; p++) {
    doc.setPage(p);
    const H = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120);
    doc.text(`Gerado em ${gerado} · Registo de Altas v${VERSAO}`, 10, H - 7);
    doc.text(`Página ${p} de ${nPag}`, W - 10, H - 7, { align: 'right' });
  }
  return doc.output('blob');
}

/* ---------- Entrega de ficheiros ---------- */
async function entregar(blob, nome) {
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

async function exportar(fmt) {
  const f = estado.exp;
  if (f.de > f.ate) { toast('A data inicial é posterior à data final'); return; }
  if (!f.areas.size) { toast('Selecione pelo menos uma área'); return; }
  const t = construirTabela(f);
  if (!t.linhas.length) {
    const ok = await confirmar({ titulo: 'Sem registos', texto: 'Não há registos no período e filtros selecionados. Pretende gerar o ficheiro mesmo assim?', ok: 'Gerar' });
    if (!ok) return;
  }
  try {
    toast('A gerar o ficheiro…');
    const blob = fmt === 'csv' ? gerarCSV(f, t) : fmt === 'xlsx' ? await gerarXLSX(f, t) : await gerarPDF(f, t);
    await entregar(blob, nomeFicheiro(f, fmt));
  } catch (e) {
    console.error(e);
    toast('Não foi possível gerar o ficheiro');
  }
}

/* ---------- Cópia de segurança ---------- */
async function exportarCopia() {
  const dias = [...dados.values()].sort((a, b) => a.data.localeCompare(b.data));
  const obj = { app: 'registo-altas-mi', formato: 1, versao: VERSAO, exportadoEm: new Date().toISOString(), dias };
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  await entregar(blob, `copia_registo_altas_${hojeIso()}.json`);
}

function sanear(r) {
  if (!r || typeof r.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.data) || lerDataTexto(r.data) !== r.data) return null;
  const out = { data: r.data, enf: {}, man: {}, atualizado: typeof r.atualizado === 'string' ? r.atualizado : new Date().toISOString() };
  for (const id of ORDEM_ENF) { const v = r.enf?.[id]; if (Number.isInteger(v) && v >= 0 && v <= 999) out.enf[id] = v; }
  for (const a of AREAS) { const v = r.man?.[a.id]; if (Number.isInteger(v) && v >= 0 && v <= 999) out.man[a.id] = v; }
  return registoVazio(out) ? null : out;
}

async function importarCopia(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); }
  catch { toast('O ficheiro não é uma cópia válida'); return; }
  if (!obj || obj.app !== 'registo-altas-mi' || !Array.isArray(obj.dias)) { toast('O ficheiro não é uma cópia desta app'); return; }
  const recs = obj.dias.map(sanear).filter(Boolean);
  const coincidentes = recs.filter(r => dados.has(r.data)).length;
  const ok = await confirmar({
    titulo: 'Importar cópia de segurança',
    texto: `A cópia contém ${recs.length} dias registados${coincidentes ? `, dos quais ${coincidentes} já existem neste aparelho e serão substituídos` : ''}. Os restantes registos atuais mantêm-se.`,
    ok: 'Importar',
  });
  if (!ok) return;
  recs.forEach(r => editar(r.data, x => { x.enf = { ...r.enf }; x.man = { ...r.man }; }, true));
  toast(`${recs.length} dias importados`);
  render();
}

/* ---------- Sincronização partilhada (Firebase / Firestore) ----------
 * Registo único do Serviço, partilhado pelas contas Google autorizadas.
 * servicos/mi/dias/{AAAA-MM-DD} = { data, campos: { enf_3B: { v, ts, por }, man_C: { v, ts, por }, … } }
 * servicos/mi/config/acesso     = { admins: [e-mails], emails: [e-mails] }
 * Cada campo (enfermaria ou total manual de área) é independente: prevalece a edição mais recente
 * desse campo («ts»), pelo que edições simultâneas de campos diferentes nunca se perdem.
 * Um valor apagado é guardado como v = null, para que o apagamento também se propague.
 */
const SERVICO = 'mi';
const CAMPO_RE = /^(enf|man)_([A-Z0-9]+)$/;
const campoValido = c => { const m = CAMPO_RE.exec(c); return !!m && (m[1] === 'enf' ? !!ENF[m[2]] : !!AREA_POR_ID[m[2]]); };

const Sync = {
  disponivel: false,
  pronto: false,
  fb: null, auth: null, db: null,
  user: null,
  acesso: 'desconhecido', // desconhecido | sem-config | sem-acesso | autorizado
  config: null,
  estado: 'desligado', // desligado | a-ligar | sincronizado | pendente | sem-rede | erro
  erro: '',
  cancelarDias: null,
  cancelarConfig: null,
  primeiraSincronizacao: true,
  ultimaSinc: null,

  get email() { return (this.user?.email || '').toLowerCase(); },
  get admin() { return this.acesso === 'autorizado' && !!this.config?.admins?.includes(this.email); },
  get ativo() { return !!this.user && this.acesso === 'autorizado'; },

  async iniciar() {
    if (!window.FIREBASE_CONFIG) return;
    this.disponivel = true;
    atualizarIndicadorNuvem();
    try {
      await carregarScript('lib/firebase-bundle.js');
      const F = this.fb = window.FB;
      const appFb = F.initializeApp(window.FIREBASE_CONFIG);
      this.auth = F.getAuth(appFb);
      this.auth.languageCode = 'pt';
      this.db = F.initializeFirestore(appFb, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
      const q = new URLSearchParams(location.search);
      if (location.hostname === 'localhost' && q.has('emulador')) {
        F.connectAuthEmulator(this.auth, 'http://localhost:9099', { disableWarnings: true });
        F.connectFirestoreEmulator(this.db, 'localhost', 8080);
        // Apenas para testes automáticos com o emulador local.
        window.__entrarTeste = email => F.signInWithCredential(this.auth,
          F.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: email })));
      }
      F.getRedirectResult(this.auth).catch(e => this.falha(e));
      F.onAuthStateChanged(this.auth, u => {
        this.user = u;
        this.desligar();
        if (u) this.verificarAcesso();
        this.pronto = true;
        this.atualizarUI();
      });
    } catch (e) { this.falha(e); }
  },

  refConfig() { return this.fb.doc(this.db, 'servicos', SERVICO, 'config', 'acesso'); },
  refDia(data) { return this.fb.doc(this.db, 'servicos', SERVICO, 'dias', data); },

  verificarAcesso() {
    this.acesso = 'desconhecido';
    this.estado = 'a-ligar';
    this.cancelarConfig = this.fb.onSnapshot(this.refConfig(), { includeMetadataChanges: true }, snap => {
      if (snap.metadata.hasPendingWrites) return; // aguarda confirmação do servidor
      if (!snap.exists()) {
        if (snap.metadata.fromCache) return; // aguarda resposta do servidor
        this.config = null; this.acesso = 'sem-config'; this.pararDias();
      } else {
        this.config = snap.data();
        const lista = [...(this.config.admins || []), ...(this.config.emails || [])];
        if (lista.includes(this.email)) {
          if (this.acesso !== 'autorizado') { this.acesso = 'autorizado'; this.ligarDias(); }
        } else { this.acesso = 'sem-acesso'; this.pararDias(); }
      }
      this.erro = '';
      this.atualizarUI();
    }, e => {
      if (e.code === 'permission-denied') { this.acesso = 'sem-acesso'; this.config = null; this.pararDias(); this.erro = ''; this.estado = 'desligado'; this.atualizarUI(); }
      else this.falha(e);
    });
  },

  async tornarAdmin() {
    try {
      await this.fb.setDoc(this.refConfig(), { admins: [this.email], emails: [] });
      toast('Ficou como administrador do acesso');
    } catch (e) { this.falha(e); }
  },

  async alterarLista(lista, email, adicionar) {
    email = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('E-mail inválido'); return; }
    const cfg = { admins: [...(this.config?.admins || [])], emails: [...(this.config?.emails || [])] };
    const alvo = cfg[lista];
    if (adicionar) { if (alvo.includes(email)) { toast('Esse e-mail já consta da lista'); return; } alvo.push(email); alvo.sort(); }
    else cfg[lista] = alvo.filter(x => x !== email);
    if (!cfg.admins.length) { toast('Tem de existir pelo menos um administrador'); return; }
    try { await this.fb.setDoc(this.refConfig(), cfg); toast(adicionar ? 'Acesso concedido' : 'Acesso retirado'); }
    catch (e) { this.falha(e); }
  },

  ligarDias() {
    const F = this.fb;
    this.pararDias();
    this.estado = 'a-ligar';
    this.primeiraSincronizacao = true;
    const col = F.collection(this.db, 'servicos', SERVICO, 'dias');
    this.cancelarDias = F.onSnapshot(col, { includeMetadataChanges: true }, snap => {
      let mudou = false;
      const repor = [];
      snap.docChanges().forEach(ch => {
        if (ch.type === 'removed') return;
        const r = this.aplicarRemoto(ch.doc.data(), !ch.doc.metadata.hasPendingWrites);
        if (r.mudou) mudou = true;
        if (r.repor) repor.push(r.repor);
      });
      if (this.primeiraSincronizacao && !snap.metadata.fromCache) {
        this.primeiraSincronizacao = false;
        this.enviarLocaisEmFalta(snap);
      } else if (repor.length && !snap.metadata.fromCache) this.enviar(repor);
      this.estado = !navigator.onLine ? 'sem-rede' : snap.metadata.hasPendingWrites ? 'pendente' : snap.metadata.fromCache ? 'sem-rede' : 'sincronizado';
      if (this.estado === 'sincronizado') this.ultimaSinc = new Date();
      this.erro = '';
      if (mudou) renderRemoto(); else atualizarIndicadorNuvem();
    }, e => {
      this.cancelarDias = null;
      // Uma recusa transitória (p. ex. acesso acabado de conceder) é repetida enquanto a conta estiver autorizada.
      if (e.code === 'permission-denied' && this.acesso === 'autorizado') setTimeout(() => { if (this.acesso === 'autorizado' && !this.cancelarDias) this.ligarDias(); }, 3000);
      this.falha(e);
    });
  },

  pararDias() {
    if (this.cancelarDias) { this.cancelarDias(); this.cancelarDias = null; }
    this.estado = this.user ? this.estado : 'desligado';
  },

  desligarConfig() { if (this.cancelarConfig) { this.cancelarConfig(); this.cancelarConfig = null; } },

  desligar() {
    this.pararDias();
    if (this.cancelarConfig) { this.cancelarConfig(); this.cancelarConfig = null; }
    this.acesso = 'desconhecido'; this.config = null; this.estado = 'desligado'; this.erro = '';
  },

  // Aplica um dia vindo da nuvem, campo a campo. Devolve os campos locais mais recentes, para reenviar.
  aplicarRemoto(d, podeRepor) {
    const out = { mudou: false, repor: null };
    if (!d || typeof d.data !== 'string' || lerDataTexto(d.data) !== d.data || !d.campos) return out;
    const m = obterMeta(d.data);
    const atual = dados.get(d.data);
    const rec = { data: d.data, enf: { ...(atual?.enf || {}) }, man: { ...(atual?.man || {}) }, atualizado: atual?.atualizado };
    const repor = {};
    for (const [c, info] of Object.entries(d.campos)) {
      if (!campoValido(c) || !info || typeof info.ts !== 'string') continue;
      const tsLocal = m.ts[c] || '';
      if (info.ts > tsLocal) {
        const v = Number.isInteger(info.v) && info.v >= 0 && info.v <= 999 ? info.v : null;
        definirValorCampo(rec, c, v);
        m.ts[c] = info.ts; m.por[c] = typeof info.por === 'string' ? info.por : '';
        if (!rec.atualizado || info.ts > rec.atualizado) rec.atualizado = info.ts;
        out.mudou = true;
      } else if (podeRepor && tsLocal > info.ts) {
        repor[c] = { v: valorCampo(atual, c), ts: tsLocal, por: m.por[c] || '' };
      }
    }
    if (out.mudou) { guardarMeta(d.data, m); gravarLocal(rec); }
    if (Object.keys(repor).length) out.repor = { data: d.data, campos: repor };
    return out;
  },

  // Na primeira ligação, envia os campos locais que a nuvem não tem ou tem numa versão mais antiga.
  enviarLocaisEmFalta(snap) {
    const remoto = new Map();
    snap.forEach(doc => { const r = doc.data(); if (r && r.data) remoto.set(r.data, r.campos || {}); });
    const lista = [];
    for (const [data, m] of meta) {
      const rc = remoto.get(data) || {};
      const campos = {};
      for (const [c, ts] of Object.entries(m.ts)) {
        if (!rc[c] || (rc[c].ts || '') < ts) campos[c] = { v: valorCampo(dados.get(data), c), ts, por: m.por[c] || '' };
      }
      if (Object.keys(campos).length) lista.push({ data, campos });
    }
    if (lista.length) this.enviar(lista);
  },

  enviar(lista) {
    if (!this.ativo || !this.db || !lista.length) return;
    const F = this.fb;
    for (let i = 0; i < lista.length; i += 400) {
      const lote = F.writeBatch(this.db);
      lista.slice(i, i + 400).forEach(({ data, campos }) => lote.set(this.refDia(data), { data, campos }, { merge: true }));
      lote.commit().catch(e => this.falha(e));
    }
    this.estado = navigator.onLine ? 'pendente' : 'sem-rede';
    atualizarIndicadorNuvem();
  },

  async entrarGoogle() {
    const F = this.fb;
    const prov = new F.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    try { await F.signInWithPopup(this.auth, prov); }
    catch (e) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) {
        await F.signInWithRedirect(this.auth, prov).catch(err => this.falha(err));
      } else if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') this.falha(e);
    }
  },

  async sair() { this.desligar(); await this.fb.signOut(this.auth); },

  atualizarUI() { if (estado.tab === 'exportar') render(); else { atualizarIndicadorNuvem(); if (estado.tab === 'registo') atualizarResumo(); } },

  falha(e) {
    console.error(e);
    const msgs = {
      'auth/network-request-failed': 'Sem ligação à rede.',
      'auth/unauthorized-domain': 'Este endereço não está autorizado no projeto Firebase (Authentication → Definições → Domínios autorizados).',
      'auth/operation-not-allowed': 'O início de sessão com Google não está ativado no projeto Firebase.',
      'auth/too-many-requests': 'Demasiadas tentativas. Tente mais tarde.',
      'permission-denied': 'Acesso recusado pelas regras de segurança do Firestore.',
    };
    this.erro = msgs[e && e.code] || `Erro de sincronização${e && e.code ? ` (${e.code})` : ''}.`;
    if (e && e.code === 'permission-denied') this.estado = 'erro';
    toast(this.erro);
    this.atualizarUI();
  },
};

/* Metadados por campo (data da última edição e autor), guardados localmente. */
const meta = new Map(); // data -> { ts: {campo: iso}, por: {campo: e-mail} }
function obterMeta(data) {
  const m = meta.get(data);
  return m ? { ts: { ...m.ts }, por: { ...m.por } } : { ts: {}, por: {} };
}
function guardarMeta(data, m) {
  meta.set(data, m);
  BD.gravar({ data, ts: m.ts, por: m.por }, 'meta').catch(erroGravacao);
}
function valorCampo(rec, c) {
  const [, tipo, id] = CAMPO_RE.exec(c);
  const v = rec?.[tipo]?.[id];
  return ehInteiro(v) ? v : null;
}
function definirValorCampo(rec, c, v) {
  const [, tipo, id] = CAMPO_RE.exec(c);
  if (v === null) delete rec[tipo][id]; else rec[tipo][id] = v;
}
function gravarLocal(rec) {
  if (registoVazio(rec)) { dados.delete(rec.data); BD.apagar(rec.data).catch(erroGravacao); }
  else { dados.set(rec.data, rec); BD.gravar(rec).catch(erroGravacao); }
}
// Registos anteriores à versão 1.2: cria metadados a partir da data de atualização do dia.
function migrarMeta() {
  for (const rec of dados.values()) {
    if (meta.has(rec.data)) continue;
    const ts = rec.atualizado || new Date().toISOString();
    const m = { ts: {}, por: {} };
    ORDEM_ENF.forEach(id => { if (ehInteiro(rec.enf?.[id])) m.ts[`enf_${id}`] = ts; });
    AREAS.forEach(a => { if (ehInteiro(rec.man?.[a.id])) m.ts[`man_${a.id}`] = ts; });
    guardarMeta(rec.data, m);
  }
}
function ultimaAlteracao(data) {
  const m = meta.get(data);
  if (!m) return null;
  let melhor = null;
  for (const [c, ts] of Object.entries(m.ts)) if (!melhor || ts > melhor.ts) melhor = { ts, por: m.por[c] || '' };
  return melhor;
}

// Ao regressar à app, volta a verificar o acesso de uma conta que não o tinha.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Sync.user && Sync.acesso === 'sem-acesso') { Sync.desligarConfig(); Sync.verificarAcesso(); }
});
window.addEventListener('offline', () => { if (Sync.ativo) { Sync.estado = 'sem-rede'; atualizarIndicadorNuvem(); } });
window.addEventListener('online', () => { if (Sync.ativo && Sync.estado === 'sem-rede') { Sync.estado = 'pendente'; atualizarIndicadorNuvem(); } });

const ROTULOS_SYNC = {
  'desligado': ['Sem sessão iniciada', 'off'],
  'a-ligar': ['A ligar…', 'pend'],
  'sincronizado': ['Sincronizado', 'ok'],
  'pendente': ['A enviar alterações…', 'pend'],
  'sem-rede': ['Sem rede · as alterações serão enviadas quando houver ligação', 'off'],
  'erro': ['Erro de sincronização', 'erro'],
  'sem-acesso': ['Conta sem acesso', 'erro'],
};
function chaveEstadoSync() {
  if (!Sync.user) return 'desligado';
  if (Sync.acesso === 'sem-acesso' || Sync.acesso === 'sem-config') return 'sem-acesso';
  return Sync.estado;
}

function atualizarIndicadorNuvem() {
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

function listaEmails(lista, rotulo) {
  const itens = Sync.config?.[lista] || [];
  return `<div class="lista-acesso">
    <h3>${rotulo}</h3>
    ${itens.length ? `<ul>${itens.map(e => `<li><span>${esc(e)}</span>${lista === 'admins' && itens.length === 1 ? '' : `<button class="link perigo-link" data-remover="${lista}" data-email="${esc(e)}" aria-label="Retirar ${esc(e)}">Retirar</button>`}</li>`).join('')}</ul>` : '<p class="info">Nenhum.</p>'}
    <form class="linha-add" data-form="add-${lista}" autocomplete="off">
      <input type="email" name="email" placeholder="nome@gmail.com" required aria-label="E-mail a adicionar">
      <button class="btn sec pequeno" type="submit">Adicionar</button>
    </form></div>`;
}

function blocoSincronizacao() {
  if (!Sync.disponivel) return '';
  const [rot, cls] = ROTULOS_SYNC[chaveEstadoSync()];
  const erro = Sync.erro ? `<div class="aviso">${esc(Sync.erro)}</div>` : '';
  const quem = Sync.user ? `<p class="info" style="margin-top:0">Sessão iniciada como <b>${esc(Sync.email || Sync.user.displayName || 'utilizador')}</b>.</p>` : '';
  const sair = '<div class="botoes-linha"><button class="btn sec" data-acao="sync-sair">Terminar sessão</button></div>';
  let corpo;
  if (!Sync.pronto) corpo = '<p class="info">A preparar a sincronização…</p>';
  else if (!Sync.user) {
    corpo = `<p class="info" style="margin-top:0">Inicie sessão com uma conta Google autorizada para partilhar o registo do Serviço com os restantes utilizadores e aceder-lhe a partir de qualquer dispositivo. Sem sessão, os dados ficam apenas neste aparelho.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-google">Entrar com Google</button></div>`;
  } else if (Sync.acesso === 'desconhecido') {
    corpo = `${quem}<p class="info">A verificar o acesso…</p>${erro}`;
  } else if (Sync.acesso === 'sem-config') {
    corpo = `${quem}<p class="info">O acesso partilhado ainda não foi configurado. Se é o responsável pelo registo, torne-se administrador: poderá depois autorizar as contas Google dos restantes utilizadores.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-admin">Tornar-me administrador</button></div>${sair}`;
  } else if (Sync.acesso === 'sem-acesso') {
    corpo = `${quem}<div class="aviso">Esta conta não está autorizada a aceder ao registo partilhado. Peça ao administrador que adicione o e-mail ${esc(Sync.email)}.</div>
      <div class="botoes-linha"><button class="btn" data-acao="sync-verificar">Verificar novamente</button></div>${sair}`;
  } else {
    corpo = `${quem}<p class="info">O registo é partilhado pelas contas autorizadas. Em cada enfermaria e em cada total de área prevalece a edição mais recente.</p>
      <p class="estado-sync ${cls}"><i></i><span id="estadoSync">${rot}</span>${Sync.ultimaSinc ? ` <small>· ${Sync.ultimaSinc.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</small>` : ''}</p>
      ${erro}${sair}`;
    if (Sync.admin) {
      corpo += `<div class="admin-acesso"><h3 class="tit" style="margin-top:14px">Gestão de acessos</h3>
        <p class="info" style="margin-top:0">Apenas as contas destas listas podem ver e preencher o registo. Os administradores podem também gerir as listas.</p>
        ${listaEmails('emails', 'Utilizadores autorizados')}
        ${listaEmails('admins', 'Administradores')}</div>`;
    }
  }
  return `<h2 class="tit-seccao" id="seccaoSync">Sincronização e acesso partilhado</h2><section class="cartao">${corpo}</section>`;
}

/* ---------- Renderização ---------- */
const app = document.getElementById('app');
let renderPendente = false;
function render(manterScroll = true) {
  renderPendente = false;
  const y = window.scrollY;
  document.querySelectorAll('.nav [data-tab]').forEach(b => b.classList.toggle('ativo', b.dataset.tab === estado.tab));
  app.innerHTML = estado.tab === 'registo' ? vistaRegisto() : estado.tab === 'totais' ? vistaTotais() : vistaExportar();
  if (estado.tab === 'registo') atualizarResumo();
  atualizarIndicadorNuvem();
  window.scrollTo(0, manterScroll ? y : 0);
}
// Atualizações vindas de outro dispositivo: adia a renderização enquanto se escreve num campo.
function renderRemoto() {
  if (document.activeElement && document.activeElement.matches('input')) { renderPendente = true; return; }
  render();
}
document.addEventListener('focusout', () => { setTimeout(() => { if (renderPendente && !(document.activeElement && document.activeElement.matches('input'))) render(); }, 50); });

/* ---------- Eventos ---------- */
document.addEventListener('click', async e => {
  const rem = e.target.closest('[data-remover]');
  if (rem) {
    if (await confirmar({ titulo: 'Retirar acesso', texto: `A conta ${rem.dataset.email} deixa de poder aceder ao registo partilhado.`, ok: 'Retirar', perigo: true }))
      Sync.alterarLista(rem.dataset.remover, rem.dataset.email, false);
    return;
  }
  const el = e.target.closest('[data-tab],[data-acao],[data-dia],[data-passo],[data-seg],[data-atalho],[data-toggle-area],[data-toggle-enf],[data-exportar],[data-acao-exp]');
  if (!el || el.closest('.modal')) return;

  if (el.dataset.tab) { estado.tab = el.dataset.tab; render(false); return; }
  if (el.dataset.dia) {
    irPara(el.dataset.dia);
    if (el.tagName === 'TR') { estado.vistaTotais = 'dia'; render(false); }
    return;
  }
  if (el.dataset.passo) {
    const inp = el.parentElement.querySelector('input');
    const atual = inp.value === '' ? null : parseInt(inp.value, 10);
    const passo = +el.dataset.passo;
    const novo = atual === null ? (passo > 0 ? 1 : 0) : Math.min(999, Math.max(0, atual + passo));
    inp.value = novo;
    definirCampo(el.dataset.campo, String(novo));
    if (navigator.vibrate) navigator.vibrate(8);
    return;
  }
  if (el.dataset.seg) { estado.vistaTotais = el.dataset.seg; render(); return; }
  if (el.dataset.atalho) { const [, de, ate] = atalhosPeriodo()[+el.dataset.atalho]; estado.exp.de = de; estado.exp.ate = ate; render(); return; }
  if (el.dataset.toggleArea) {
    const a = AREA_POR_ID[el.dataset.toggleArea];
    const f = estado.exp;
    if (f.areas.has(a.id)) { f.areas.delete(a.id); a.enf.forEach(([id]) => f.enf.delete(id)); }
    else { f.areas.add(a.id); a.enf.forEach(([id]) => f.enf.add(id)); }
    render(); return;
  }
  if (el.dataset.toggleEnf) { const f = estado.exp; const id = el.dataset.toggleEnf; f.enf.has(id) ? f.enf.delete(id) : f.enf.add(id); render(); return; }
  if (el.dataset.exportar) { exportar(el.dataset.exportar); return; }
  if (el.dataset.acaoExp) { estado.exp.acao = el.dataset.acaoExp; render(); return; }

  switch (el.dataset.acao) {
    case 'dia-ant': irPara(somaDias(estado.data, -1)); break;
    case 'dia-seg': irPara(somaDias(estado.data, 1)); break;
    case 'hoje': irPara(hojeIso()); break;
    case 'toggle-cal': estado.calAberto = !estado.calAberto; render(); break;
    case 'mes-ant': case 'mes-seg': {
      const d = new Date(estado.mesCal.ano, estado.mesCal.mes + (el.dataset.acao === 'mes-ant' ? -1 : 1), 1);
      estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
      render(); break;
    }
    case 'sem-altas': {
      const rec = dados.get(estado.data);
      const temValores = rec && ORDEM_ENF.some(id => (rec.enf?.[id] ?? 0) > 0);
      if (temValores && !(await confirmar({ titulo: 'Marcar dia sem altas', texto: 'Já existem valores registados neste dia. Pretende substituí-los por 0 em todas as enfermarias?', ok: 'Substituir' }))) break;
      editar(estado.data, r => { ORDEM_ENF.forEach(id => { r.enf[id] = 0; }); r.man = {}; });
      render(); break;
    }
    case 'limpar-dia': {
      if (!dados.has(estado.data)) { toast('Este dia não tem registo'); break; }
      if (await confirmar({ titulo: 'Apagar registo do dia', texto: `Serão apagados todos os valores de ${fmtLonga(estado.data)}.`, ok: 'Apagar', perigo: true })) {
        editar(estado.data, r => { r.enf = {}; r.man = {}; });
        estado.manualAberto.clear();
        render();
      }
      break;
    }
    case 'areas-todas': AREAS.forEach(a => estado.exp.areas.add(a.id)); ORDEM_ENF.forEach(id => estado.exp.enf.add(id)); render(); break;
    case 'enf-todas': AREAS.filter(a => estado.exp.areas.has(a.id)).forEach(a => a.enf.forEach(([id]) => estado.exp.enf.add(id))); render(); break;
    case 'enf-nenhuma': estado.exp.enf.clear(); render(); break;
    case 'backup-exp': exportarCopia(); break;
    case 'sync-google': Sync.entrarGoogle(); break;
    case 'sync-sair':
      if (await confirmar({ titulo: 'Terminar sessão', texto: 'Os registos continuam guardados neste aparelho, mas deixam de ser sincronizados até voltar a iniciar sessão.', ok: 'Terminar sessão' })) Sync.sair();
      break;
    case 'sync-admin': Sync.tornarAdmin(); break;
    case 'sync-verificar': Sync.desligarConfig(); Sync.verificarAcesso(); Sync.atualizarUI(); break;
    case 'apagar-tudo': {
      if (await confirmar({ titulo: 'Apagar todos os dados', texto: `Serão eliminados definitivamente ${dados.size} dias de registos deste dispositivo. Recomenda-se exportar antes uma cópia de segurança.`, ok: 'Apagar tudo', perigo: true })) {
        await BD.limpar(); await BD.limpar('meta'); dados.clear(); meta.clear(); toast('Todos os dados foram apagados'); render();
      }
      break;
    }
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches('input[data-campo]')) definirCampo(el.dataset.campo, el.value);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches('input[data-campo]')) {
    // normaliza a apresentação (p. ex. valores negativos ou decimais)
    const [tipo, id] = el.dataset.campo.split(':');
    const rec = dados.get(estado.data);
    const v = tipo === 'enf' ? rec?.enf?.[id] : rec?.man?.[id];
    el.value = v ?? '';
  } else if (el.matches('[data-manual-toggle]')) {
    const id = el.dataset.manualToggle;
    const linha = document.querySelector(`[data-manual-linha="${id}"]`);
    if (el.checked) {
      estado.manualAberto.add(id);
      linha.hidden = false;
      linha.querySelector('input').focus();
    } else {
      estado.manualAberto.delete(id);
      linha.hidden = true;
      linha.querySelector('input').value = '';
      if (manualArea(dados.get(estado.data), AREA_POR_ID[id]) !== null) definirCampo(`man:${id}`, '');
    }
  } else if (el.matches('[data-exp="de"],[data-exp="ate"]')) {
    if (el.value) { estado.exp[el.dataset.exp] = el.value; render(); }
  } else if (el.matches('[data-exp="vazios"]')) {
    estado.exp.vazios = el.checked; render();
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
  const add = /^add-(emails|admins)$/.exec(e.target.dataset.form || '');
  if (add) {
    e.preventDefault();
    Sync.alterarLista(add[1], String(new FormData(e.target).get('email') || ''), true);
    return;
  }
  if (e.target.dataset.form === 'data-manual') {
    e.preventDefault();
    const inp = document.getElementById('dataTexto');
    const d = lerDataTexto(inp.value);
    if (!d) { toast('Data inválida. Use o formato dd/mm/aaaa'); inp.focus(); return; }
    inp.blur();
    irPara(d);
  }
});

/* ---------- Instalação (PWA) ---------- */
let pedidoInstalacao = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  pedidoInstalacao = e;
  document.getElementById('btnInstalar').hidden = false;
});
document.getElementById('btnNuvem').addEventListener('click', () => {
  estado.tab = 'exportar'; render(false);
  const el = document.getElementById('seccaoSync');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.getElementById('btnInstalar').addEventListener('click', async () => {
  if (!pedidoInstalacao) return;
  pedidoInstalacao.prompt();
  await pedidoInstalacao.userChoice;
  pedidoInstalacao = null;
  document.getElementById('btnInstalar').hidden = true;
});

/* ---------- Arranque ---------- */
(async function iniciar() {
  try {
    await BD.abrir();
    (await BD.todos()).forEach(r => dados.set(r.data, r));
    (await BD.todos('meta')).forEach(r => meta.set(r.data, { ts: r.ts || {}, por: r.por || {} }));
    migrarMeta();
  } catch (e) {
    console.error(e);
    app.innerHTML = '<section class="cartao vazio"><p>Não foi possível abrir o armazenamento local deste navegador.</p></section>';
    return;
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render(false);
  Sync.iniciar();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker não registado', err));
  }
})();
