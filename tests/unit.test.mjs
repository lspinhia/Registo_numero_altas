// Testes unitários da lógica pura da aplicação (sem navegador nem Java).
// Uso: npm run test:unit   (ou: node --test tests/unit.test.mjs)
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function carregarApp() {
  const codigo = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const noop = () => {};
  const makeEl = () => ({
    textContent: '',
    innerHTML: '',
    value: '',
    hidden: false,
    title: '',
    className: '',
    dataset: {},
    style: { setProperty: noop },
    open: false,
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    setAttribute: noop,
    removeAttribute: noop,
    toggleAttribute: noop,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    addEventListener: noop,
    removeEventListener: noop,
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    focus: noop,
    blur: noop,
    scrollIntoView: noop,
    parentElement: { className: '', querySelector: () => makeEl() },
  });
  const storage = new Map();
  const modalListeners = new Map();
  const modalEl = {
    innerHTML: '',
    open: false,
    addEventListener: (ev, fn) => {
      if (!modalListeners.has(ev)) modalListeners.set(ev, []);
      modalListeners.get(ev).push(fn);
    },
    removeEventListener: (ev, fn) => {
      if (!modalListeners.has(ev)) return;
      modalListeners.set(ev, modalListeners.get(ev).filter(x => x !== fn));
    },
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    showModal() { this.open = true; },
    close() {
      this.open = false;
      for (const fn of [...(modalListeners.get('close') || [])]) fn();
    },
  };
  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Promise,
    Set,
    Map,
    Blob,
    URL,
    URLSearchParams,
    Intl,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout: () => 1,
    clearTimeout: noop,
    setInterval: () => 1,
    clearInterval: noop,
    requestAnimationFrame: fn => fn(),
    navigator: { onLine: true, userAgent: 'node', storage: null },
    location: { hostname: 'localhost', protocol: 'http:', pathname: '/', search: '' },
    history: { replaceState: noop },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
      clear: () => storage.clear(),
    },
    sessionStorage: {
      getItem: () => null,
      setItem: noop,
      removeItem: noop,
    },
    matchMedia: () => ({ matches: false, addEventListener: noop }),
    indexedDB: {
      open: () => {
        const req = { onupgradeneeded: null, onsuccess: null, onerror: null, result: null };
        return req;
      },
    },
    window: null,
    document: {
      body: makeEl(),
      documentElement: makeEl(),
      activeElement: null,
      visibilityState: 'visible',
      getElementById: id => (id === 'modal' ? modalEl : makeEl()),
      querySelector: () => makeEl(),
      querySelectorAll: () => [],
      addEventListener: noop,
      createElement: () => makeEl(),
      head: { appendChild: noop },
    },
    CSS: { escape: s => s },
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = noop;
  sandbox.window.scrollTo = noop;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(codigo, ctx, { filename: 'app.js' });
  // Expõe constantes/funções `const`/`let` do topo através de funções auxiliares no próprio contexto.
  return {
    ctx,
    eval: expr => vm.runInContext(expr, ctx),
    call: (fn, ...args) => {
      ctx.__args = args;
      return vm.runInContext(`${fn}(...__args)`, ctx);
    },
  };
}

describe('datas e validação', () => {
  const app = carregarApp();

  it('valida formatos suportados em lerDataTexto', () => {
    assert.equal(app.call('lerDataTexto', '2026-12-28'), '2026-12-28');
    assert.equal(app.call('lerDataTexto', '28/12/2026'), '2026-12-28');
    assert.equal(app.call('lerDataTexto', '28-12-26'), '2026-12-28');
    assert.equal(app.call('lerDataTexto', '28122026'), '2026-12-28');
  });

  it('rejeita datas impossíveis e anos fora de 2000–2099', () => {
    assert.equal(app.call('lerDataTexto', '2026-02-29'), null);
    assert.equal(app.call('lerDataTexto', '2028-02-29'), '2028-02-29');
    assert.equal(app.call('lerDataTexto', '2026-02-31'), null);
    assert.equal(app.call('lerDataTexto', '2026-04-31'), null);
    assert.equal(app.call('lerDataTexto', '1999-12-31'), null);
    assert.equal(app.call('lerDataTexto', '2100-01-01'), null);
  });

  it('calcula semana ISO 8601 corretamente nas viragens de ano', () => {
    assert.equal(app.call('inicioSemana', '2026-12-13'), '2026-12-07');
    assert.equal(app.call('semanaIso', '2026-12-13').n, 50);
    assert.equal(app.call('semanaIso', '2026-12-14').n, 51);
    assert.equal(app.call('semanaIso', '2027-01-01').n, 53);
    assert.equal(app.call('semanaIso', '2027-01-01').ano, 2026);
    assert.equal(app.call('semanaIso', '2027-01-04').n, 1);
    assert.equal(app.call('semanaIso', '2026-01-01').n, 1);
  });

  it('valida limite de 5 anos em periodoValido com UTC (seguro face a DST)', () => {
    assert.equal(app.call('periodoValido', { de: '2020-01-01', ate: '2025-01-01' }), true);
    assert.equal(app.call('periodoValido', { de: '2020-01-01', ate: '2025-01-10' }), false);
    assert.equal(app.call('periodoValido', { de: '2021-03-28', ate: '2026-03-29' }), true);
  });
});

describe('cálculos e completude', () => {
  const app = carregarApp();

  it('distingue vazio de 0 e total manual de soma parcial', () => {
    const rec = {
      data: '2026-12-01',
      enf: { '3B': 2 },
      ret: { '3B': 0 },
      fda: {},
      man: { A: 5 },
      mret: {},
      mfda: {},
      obs: {},
    };
    const areaA = app.eval('AREA_POR_ID.A');
    assert.equal(app.call('somaArea', rec, areaA), 2);
    assert.equal(app.call('totalArea', rec, areaA), 5);
    assert.equal(app.call('divergeArea', rec, areaA), true);
    assert.equal(app.call('divergeReal', rec, areaA), false);
    assert.equal(app.call('areaCompleta', rec, areaA), true);
    assert.equal(app.call('estadoRegisto', rec).cls, 'parcial');
    assert.equal(app.call('estadoRegisto', rec).n, 1);
  });

  it('trata dia só com observações como sem registo', () => {
    const rec = { data: '2026-12-02', enf: {}, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: { C: 'Obras' } };
    assert.equal(app.call('semContagens', rec), true);
    assert.equal(app.call('registoVazio', rec), false);
    assert.equal(app.call('estadoRegisto', rec).cls, 'vazio');
    assert.equal(app.call('estadoRegisto', rec).txt, 'Sem registo');
  });

  it('considera UCIMI facultativa para a completude e formata AR/FA', () => {
    const semUcimi = {
      data: '2026-12-04',
      enf: { '3B': 1, '3C': 2, '1A': 1, '1B': 1, '1C': 1, '1D': 1, '2A': 1, '2C': 1, '2B': 1, '2D': 1, '2F': 1 },
      ret: { '3B': 1 },
      fda: { '1A': 2 },
      man: {}, mret: {}, mfda: {}, obs: {},
    };
    const areaC = app.eval('AREA_POR_ID.C');
    assert.equal(app.call('areaCompleta', semUcimi, areaC), true);
    assert.equal(app.call('estadoRegisto', semUcimi).completo, true);
    assert.equal(app.call('textoArFa', semUcimi), '1/2');
    assert.equal(app.call('textoArFa', { enf: {}, ret: {}, fda: { '1A': 2 }, man: {}, mret: {}, mfda: {}, obs: {} }), '—/2');
    assert.equal(app.call('textoArFa', { enf: {}, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} }), '');
  });

  it('saneia observações, nomes e cópias de segurança', () => {
    assert.equal(app.call('limparObs', '  Olá\n\tmundo  '), 'Olá mundo');
    assert.equal(app.call('limparObs', '   '), null);
    assert.equal(app.call('limparObs', 'x'.repeat(250)).length, 200);
    assert.equal(app.call('limparNome', '  Dr.   Luís  '), 'Dr. Luís');
    assert.equal(app.call('limparNome', '   '), null);
    assert.equal(app.call('sanear', { data: '2026-02-31', enf: { '3B': 1 } }), null);
    const s = app.call('sanear', { data: '2026-12-01', enf: { '3B': 3, '3C': -1, '1A': 1000 }, obs: { A: '   ', B: 'Nota' } });
    assert.deepEqual({ ...s.enf }, { '3B': 3 });
    assert.deepEqual({ ...s.obs }, { B: 'Nota' });
  });

  it('translitera caracteres fora de Windows-1252 para PDF', () => {
    assert.equal(app.call('textoPdf', 'A → B ≥ 2 ≠ 1 ✓ ⚠ 🏥'), 'A -> B >= 2 != 1 OK (!) ');
  });
});

describe('exportação CSV e regressão de sincronização 60 dias', () => {
  const app = carregarApp();

  it('gera CSV com BOM UTF-8, escape de ; e " e exclusão de incompletos', async () => {
    app.eval(`
      dados.clear();
      dados.set('2026-12-01', {
        data: '2026-12-01',
        enf: { '3B': 1, '3C': 2, '1A': 1, '1B': 1, '1C': 1, '1D': 1, '2A': 1, '2C': 1, 'UCIMI': 1, '2B': 1, '2D': 1, '2F': 1 },
        ret: {}, fda: {}, man: {}, mret: {}, mfda: {},
        obs: { A: 'Nota "A"; com ponto e vírgula' },
      });
      dados.set('2026-12-02', {
        data: '2026-12-02',
        enf: { '3B': 4 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {},
      });
      dados.set('2026-12-03', {
        data: '2026-12-03',
        enf: {}, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: { C: 'Só obs' },
      });
    `);
    const blob = app.eval(`
      gerarCSV(
        { de: '2026-12-01', ate: '2026-12-03', areas: new Set(['A','B','C','D']), enf: new Set(['3B']), vazios: false, ind: new Set(['alt']), excluirIncompletos: false },
        construirTabelas({ de: '2026-12-01', ate: '2026-12-03', areas: new Set(['A','B','C','D']), enf: new Set(['3B']), vazios: false, ind: new Set(['alt']), excluirIncompletos: false })
      )
    `);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    assert.deepEqual([...bytes.slice(0, 3)], [0xEF, 0xBB, 0xBF]);
    const texto = await blob.text();
    assert.ok(texto.includes('"Área A: Nota ""A""; com ponto e vírgula"'));
    assert.ok(texto.includes('Completo'));
    assert.ok(texto.includes('Incompleto (0/4 áreas)'));
    assert.ok(texto.includes('Sem registo'));
    assert.ok(texto.includes('Área C: Só obs'));

    const excl = app.eval(`construirTabela({ de: '2026-12-01', ate: '2026-12-03', areas: new Set(['A','B','C','D']), enf: new Set(['3B']), vazios: false, ind: new Set(['alt']), excluirIncompletos: true }, 'alt')`);
    assert.equal(excl.nExcluidos, 1);
  });

  it('regressão 60 dias: reconciliarTudo não reenvia dias antigos fora de Sync.remoto', async () => {
    const enviados = [];
    app.ctx.__enviados = enviados;
    app.eval(`
      dados.clear(); meta.clear(); pendentesLocais.clear();
      Sync.user = { email: 'admin@exemplo.pt' };
      Sync.acesso = 'autorizado';
      Sync.remoto.clear();
      Sync.filaEnvio.clear();
      Sync.enviarAgora = () => {
        for (const [d, campos] of Sync.filaEnvio.entries()) __enviados.push([d, Object.keys(campos)]);
        Sync.filaEnvio.clear();
        return Promise.resolve();
      };
      // Dia com 120 dias de antiguidade, já sincronizado anteriormente (fora da janela de 60 dias).
      const antigo = somaDias(hojeIso(), -120);
      dados.set(antigo, { data: antigo, enf: { '3B': 3 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });
      meta.set(antigo, { ts: { enf_3B: Date.now() - 120 * 86400000 }, por: { enf_3B: 'admin@exemplo.pt' } });
      // Dia recente na janela (5 dias atrás), com alteração local não presente em Sync.remoto.
      const recente = somaDias(hojeIso(), -5);
      dados.set(recente, { data: recente, enf: { '3B': 7 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });
      meta.set(recente, { ts: { enf_3B: Date.now() }, por: { enf_3B: 'admin@exemplo.pt' } });
    `);
    await app.eval('Sync.reconciliarTudo()');
    const recente = app.eval('somaDias(hojeIso(), -5)');
    assert.deepEqual(JSON.parse(JSON.stringify(enviados)), [[recente, ['enf_3B']]]);
  });

  it('confirmar abre o primeiro diálogo de forma síncrona e coloca os seguintes em fila', async () => {
    const modal = app.eval("document.getElementById('modal')");
    const p1 = app.call('confirmar', { titulo: 'Primeiro', texto: '1', soFechar: true });
    assert.equal(modal.open, true);
    assert.ok(modal.innerHTML.includes('Primeiro'));

    const p2 = app.call('confirmar', { titulo: 'Segundo', texto: '2', soFechar: true });
    assert.ok(modal.innerHTML.includes('Primeiro'));

    modal.close();
    await p1;
    assert.equal(modal.open, true);
    assert.ok(modal.innerHTML.includes('Segundo'));

    modal.close();
    await p2;
    assert.equal(modal.open, false);
  });

  it('aplicarRemoto só limpa pendentes e atualiza remoto quando confirmado pelo servidor', () => {
    app.eval(`
      dados.clear(); meta.clear(); pendentesLocais.clear(); Sync.remoto.clear();
      const d = '2026-12-29';
      marcarPendente(d, 'enf_2A', 9, 1000, 'colega@exemplo.pt');
      // Eco otimista (hasPendingWrites / cache): não deve limpar pendente nem atualizar Sync.remoto.
      Sync.aplicarRemoto({ data: d, campos: { enf_2A: { v: 9, ts: 1000, por: 'colega@exemplo.pt' } } }, d, null, false);
    `);
    assert.equal(app.eval('pendentesLocais.size'), 1);
    assert.equal(app.eval("Sync.remoto.get('2026-12-29')"), undefined);

    app.eval(`{
      const d = '2026-12-29';
      // Confirmação do servidor: atualiza Sync.remoto e limpa o pendente.
      Sync.aplicarRemoto({ data: d, campos: { enf_2A: { v: 9, ts: 1000, por: 'colega@exemplo.pt' } } }, d, null, true);
    }`);
    assert.equal(app.eval('pendentesLocais.size'), 0);
    assert.equal(app.eval("Sync.remoto.get('2026-12-29')?.enf_2A?.v"), 9);
  });
});

describe('funcionalidades v2.0 (estrutura dinâmica, PII, analytics e histórico CSV)', () => {
  const app = carregarApp();

  it('deteta possíveis números identificativos de doentes sem bloquear texto normal', () => {
    assert.equal(app.call('pareceDadosDoente', 'Processo 123456789 em espera'), true);
    assert.equal(app.call('pareceDadosDoente', 'Utente 12345678'), true);
    assert.equal(app.call('pareceDadosDoente', 'Med. 3-B com 4 camas bloqueadas'), false);
    assert.equal(app.call('pareceDadosDoente', 'Ano 2026, semana 52'), false);
  });

  it('suporta enfermarias de contingência e arquivamento preservando histórico', () => {
    app.eval(`
      aplicarEstrutura({
        enfermarias: [
          { id: '3B', nome: 'Med. 3-B', area: 'A', ativa: true, opcional: false, ordem: 0 },
          { id: '3C', nome: 'Med. 3-C', area: 'A', ativa: false, opcional: false, ordem: 1 },
          { id: 'CONT1', nome: 'Contingência 1', area: 'A', ativa: true, opcional: true, ordem: 2 },
        ],
        fechadosAte: '2026-11-30',
      }, false);
    `);
    assert.equal(app.call('diaFechado', '2026-11-30'), true);
    assert.equal(app.call('diaFechado', '2026-12-01'), false);
    assert.equal(app.call('sanearIdEnf', 'Contingência 1'), 'CONTINGENCIA');
    const areaA = app.eval('AREA_POR_ID.A');
    const recSemHist = { data: '2026-12-20', enf: { '3B': 2 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} };
    const recComHist = { data: '2026-10-01', enf: { '3B': 2, '3C': 1 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} };
    assert.deepEqual(JSON.parse(JSON.stringify(app.call('enfermariasDoDia', areaA, recSemHist).map(x => x[0]))), ['3B', 'CONT1']);
    assert.deepEqual(JSON.parse(JSON.stringify(app.call('enfermariasDoDia', areaA, recComHist).map(x => x[0]))), ['3B', '3C', 'CONT1']);
    assert.equal(app.call('areaCompleta', recSemHist, areaA), true);
    app.eval('aplicarEstrutura(null, false)');
  });

  it('calcula médias úteis vs fim-de-semana e comparação entre períodos', () => {
    app.eval(`
      dados.clear();
      dados.set('2026-12-21', { data: '2026-12-21', enf: { '3B': 10 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} }); // seg
      dados.set('2026-12-22', { data: '2026-12-22', enf: { '3B': 6 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });  // ter
      dados.set('2026-12-26', { data: '2026-12-26', enf: { '3B': 2 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });  // sáb
    `);
    const ms = app.eval("mediasSemanaFds(['2026-12-21', '2026-12-22', '2026-12-26'], dados)");
    assert.equal(ms.uteis.media, 8);
    assert.equal(ms.fds.media, 2);
    const comp = app.call('comparacaoPeriodo', { totalAlt: 18, nAlt: 3 }, { totalAlt: 15, nAlt: 3 });
    assert.equal(comp.delta, 1); // médias por dia: 6 contra 5
    assert.equal(comp.pct, 20);
  });

  it('compara um período em curso com o mesmo número de dias do anterior (v2.1.1)', () => {
    const r = app.eval(`(() => {
      dados.clear();
      for (let d = '2026-11-01'; d <= '2026-12-05'; d = somaDias(d, 1)) dados.set(d, { data: d, enf: Object.fromEntries(ORDEM_ENF.map(i => [i, 2])), ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });
      const mes = (m, n) => Array.from({ length: n }, (_, i) => '2026-' + m + '-' + String(i + 1).padStart(2, '0'));
      const c = h => diasComparaveis(mes('12', 31), mes('11', 30), h, dados);
      const a = c('2026-12-05'), b = c('2026-12-06'), f = c('2027-01-02'), p = c('2026-12-01');
      dados.get('2026-12-05').enf = { '3B': 1 };
      const inc = c('2026-12-05');
      const comp = comparacaoPeriodo(estatisticasPeriodo(a.atual.slice(0, 4), dados), estatisticasPeriodo(a.anterior, dados));
      dados.clear();
      return JSON.stringify([a.atual.length, a.anterior.length, a.parcial, b.atual.length, f.atual.length, f.anterior.length, f.parcial, p.atual.length, inc.atual.length, comp.delta, comp.pct]);
    })()`);
    assert.deepEqual(JSON.parse(r), [5, 5, true, 5, 31, 30, false, 1, 4, 0, 0]);
  });

  it('período homólogo do ano anterior, com anos bissextos (v2.4)', () => {
    const h = (de, ate) => JSON.parse(app.eval(`(() => { const l = []; for (let d = '${de}'; d <= '${ate}'; d = somaDias(d, 1)) l.push(d); const r = diasHomologos(l); return JSON.stringify([r[0], r[r.length - 1], r.length]); })()`));
    assert.deepEqual(h('2026-12-01', '2026-12-31'), ['2025-12-01', '2025-12-31', 31]);
    assert.deepEqual(h('2026-12-01', '2026-12-05'), ['2025-12-01', '2025-12-05', 5]);
    assert.deepEqual(h('2028-02-01', '2028-02-29'), ['2027-02-01', '2027-02-28', 28]);
    assert.deepEqual(h('2029-02-01', '2029-02-28'), ['2028-02-01', '2028-02-29', 29]);
    assert.deepEqual(h('2028-01-01', '2028-03-10'), ['2027-01-01', '2027-03-10', 69]);
    assert.deepEqual(h('2028-01-01', '2028-12-31'), ['2027-01-01', '2027-12-31', 365]);
    assert.equal(app.eval('diasHomologos([]).length'), 0);
  });

  it('médias só com dias completos e altas por cama (v2.4)', () => {
    const r = JSON.parse(app.eval(`(() => {
      const rec = (data, enf) => ({ data, enf, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });
      dados.clear();
      dados.set('2026-12-01', rec('2026-12-01', Object.fromEntries(ORDEM_ENF.map(i => [i, 2]))));
      dados.set('2026-12-02', rec('2026-12-02', { '3B': 3 }));
      const dias = ['2026-12-01', '2026-12-02', '2026-12-03'];
      const enf = ENF_LISTA.map(e => (e.id === '3B' ? { ...e, lotacao: 20 } : { ...e }));
      aplicarEstrutura({ areas: AREAS.map(a => ({ ...a })), enfermarias: enf });
      const camas = altasPorCama(dias, dados, ['3B', '3C']);
      const f = { de: dias[0], ate: dias[2], areas: new Set(AREAS.map(a => a.id)), enf: new Set(ORDEM_ENF), ind: new Set(['alt', 'ret']) };
      const ts = construirTabelas(f), l = linhasResumo(ts), so = construirTabelas({ ...f, ind: new Set(['ret']) });
      const out = [diasParaMedia(dias, dados, false).length, diasParaMedia(dias, dados, true), camas, cabResumo(ts).slice(-2), l[0].camas, l[0].porCama, l[1].porCama, l[2].camas, cabResumo(so).length];
      aplicarEstrutura(null); dados.clear();
      return JSON.stringify(out.concat(cabResumo(ts).length));
    })()`));
    assert.equal(r[0], 3);
    assert.deepEqual(r[1], ['2026-12-01']);
    assert.deepEqual(r[2], [{ id: '3B', camas: 20, altas: 5, dias: 2, racio: 0.25 }, { id: '3C', camas: null, altas: 2, dias: 1, racio: null }]);
    assert.deepEqual(r[3], ['Lotação (camas)', 'Altas por cama']);
    assert.deepEqual(r.slice(4, 9), [20, 0.25, null, null, 4]);
    assert.equal(r[9], 6, 'sem lotação indicada, o resumo mantém as colunas anteriores');
  });

  it('arrumação das cópias automáticas: 30 mais recentes e a primeira de cada mês (v2.5)', () => {
    const r = JSON.parse(app.eval(`(() => {
      const nomes = ['copia_registo_altas_2026-01-02.json', 'relatorio.pdf', 'copia_auto_registo_altas_2026-01-02.json.bak'];
      for (let d = '2026-09-10'; d <= '2026-12-30'; d = somaDias(d, 1)) nomes.push('copia_auto_registo_altas_' + d + '.json');
      const apagar = new Set(copiasAApagar(nomes));
      return JSON.stringify([nomes.filter(n => !apagar.has(n)), copiasAApagar(nomes.slice(0, 20)).length]);
    })()`));
    const datas = r[0].slice(3).map(n => n.slice(25, 35));
    assert.equal(r[0].length, 3 + 30 + 3, 'os ficheiros alheios nunca são apagados');
    assert.deepEqual(datas.slice(0, 4), ['2026-09-10', '2026-10-01', '2026-11-01', '2026-12-01']);
    assert.equal(r[1], 0);
  });

  it('gera CSV de histórico com BOM UTF-8 e escape', async () => {
    const blob = app.eval(`gerarHistoricoCSV('2026-12-29', [{ campo: 'obs_A', v: 'Nota "1"; ok', ts: 1735490000000, por: 'ana@exemplo.pt' }])`);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    assert.deepEqual([...bytes.slice(0, 3)], [0xEF, 0xBB, 0xBF]);
    const txt = await blob.text();
    assert.ok(txt.includes('"Nota ""1""; ok"'));
    assert.ok(txt.includes('Obs. Área A'));
  });
});

describe('segurança e produção (v2.0.1)', () => {
  it('CSP de produção em index.html não inclui localhost nem 127.0.0.1', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const match = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(match, 'meta CSP deve existir em index.html');
    assert.ok(!/localhost|127\.0\.0\.1/.test(match[1]), 'CSP de produção não deve conter localhost/127.0.0.1');
  });

  it('SheetJS empacotado em lib/xlsx.full.min.js é versão 0.20.x', () => {
    const xlsx = readFileSync(new URL('../lib/xlsx.full.min.js', import.meta.url), 'utf8');
    assert.ok(/0\.20\./.test(xlsx.slice(0, 200)) || xlsx.includes('"0.20.'), 'SheetJS deve ser 0.20.x');
    assert.ok(!xlsx.includes('"0.18.5"'), 'SheetJS não deve ser 0.18.5');
  });
});

describe('áreas configuráveis (v2.1)', () => {
  const app = carregarApp();

  it('cria, edita, arquiva e remove áreas preservando histórico e completude', () => {
    assert.equal(app.call('sanearIdArea', 'Área Extra 1'), 'AREAEXTRA1');
    app.eval(`
      aplicarEstrutura({
        areas: [
          { id: 'A', nome: 'Área A', cor: '#0e7490', ativa: true, ordem: 0 },
          { id: 'B', nome: 'Área B', cor: '#4f46e5', ativa: true, ordem: 1 },
          { id: 'C', nome: 'Área C', cor: '#c2410c', ativa: true, ordem: 2 },
          { id: 'D', nome: 'Área D', cor: '#be185d', ativa: true, ordem: 3 },
          { id: 'E', nome: 'Contingência', cor: '#047857', ativa: true, ordem: 4 },
          { id: 'TMP', nome: 'Temporária', cor: '#7c3aed', ativa: true, ordem: 5 },
        ],
        enfermarias: [
          ...ENF_LISTA.map(e => ({ ...e })),
          { id: 'CE1', nome: 'Cont. E-1', area: 'E', ativa: true, opcional: false, ordem: 12 },
        ],
      }, false);
    `);
    assert.equal(app.eval('AREA_POR_ID.E.nome'), 'Contingência');
    assert.equal(app.eval('ENF.CE1.area.id'), 'E');
    assert.equal(app.eval('TODOS_CAMPOS.includes("man_E") && TODOS_CAMPOS.includes("obs_E")'), true);

    // Área ativa sem enfermarias (TMP) só fica completa com o total manual de altas.
    const areaTmp = app.eval('AREA_POR_ID.TMP');
    const recBase = { data: '2026-12-20', enf: { '3B': 1 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} };
    assert.equal(app.call('areaCompleta', recBase, areaTmp), false);
    assert.equal(app.call('areaCompleta', { ...recBase, man: { TMP: 0 } }, areaTmp), true);

    // Arquivar área E oculta-a em dias sem valores, mas mantém-na visível em dias com histórico (man_E / obs_E / CE1).
    app.eval(`
      aplicarEstrutura({
        areas: AREAS.filter(a => a.id !== 'TMP').map(a => a.id === 'E' ? { ...a, ativa: false } : { ...a }),
        enfermarias: ENF_LISTA.map(e => ({ ...e })),
      }, false);
    `);
    assert.equal(app.eval('AREA_POR_ID.TMP'), undefined);
    const recSemE = { data: '2026-12-21', enf: { '3B': 1 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} };
    const recComObsE = { data: '2026-12-10', enf: {}, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: { E: 'Abertura de contingência' } };
    const recComManE = { data: '2026-12-11', enf: {}, ret: {}, fda: {}, man: { E: 4 }, mret: {}, mfda: {}, obs: {} };
    assert.equal(app.call('areasDoDia', recSemE).some(a => a.id === 'E'), false);
    assert.equal(app.call('areasDoDia', recComObsE).some(a => a.id === 'E'), true);
    assert.equal(app.call('areasDoDia', recComManE).some(a => a.id === 'E'), true);
    assert.equal(app.call('areaCompleta', recSemE, app.eval('AREA_POR_ID.E')), true);
    app.eval('aplicarEstrutura(null, false)');
  });
});

describe('estrutura com datas de vigência (v2.2)', () => {
  const plano = x => JSON.parse(JSON.stringify(x));
  const TODAS = ['3B', '3C', '1A', '1B', '1C', '1D', '2A', '2C', '2B', '2D', '2F'];
  const rec = (data, enf) => ({ data, enf, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });
  const cheio = data => rec(data, Object.fromEntries(TODAS.map(id => [id, 1])));
  const com = (S, id, fn) => S.aplicarEstrutura({ areas: S.AREAS.map(a => ({ ...a })), enfermarias: S.ENF_LISTA.map(e => (e.id === id ? fn({ ...e }) : { ...e })) });

  it('mover uma enfermaria não altera os totais das datas anteriores', () => {
    const S = carregarApp().ctx;
    com(S, '1D', e => S.aplicarVigencia(e, { area: 'A' }, '2026-12-01'));
    const nov = cheio('2026-11-30'), dez = cheio('2026-12-01');
    const tot = r => S.AREAS.map(a => S.totalArea(r, a)).join();
    assert.equal(tot(nov), '2,3,3,3');
    assert.equal(tot(dez), '3,3,2,3');
    assert.equal(S.estadoRegisto(nov).cls, 'completo');
    assert.equal(S.estadoRegisto(dez).cls, 'completo');
  });

  it('sem data, a mudança corrige todo o histórico', () => {
    const S = carregarApp().ctx;
    com(S, '1D', e => S.aplicarVigencia(S.aplicarVigencia(e, { area: 'A' }, '2026-12-01'), { area: 'B' }));
    assert.equal(S.ENF_LISTA.find(e => e.id === '1D').hist, undefined);
    assert.equal(S.totalArea(cheio('2026-01-01'), S.AREA_POR_ID.B), 4);
  });

  it('uma enfermaria criada ou arquivada numa data só conta para a completude enquanto está em vigor', () => {
    const S = carregarApp().ctx;
    const nova = S.definirInicio({ id: 'CONT1', nome: 'Cont. 1', area: 'A', ativa: true, opcional: false, ordem: 20 }, '2026-12-10');
    S.aplicarEstrutura({ areas: S.AREAS.map(a => ({ ...a })), enfermarias: [...S.ENF_LISTA, S.aplicarVigencia(nova, { ativa: false }, '2026-12-20')] });
    assert.deepEqual(['2026-12-09', '2026-12-10', '2026-12-19', '2026-12-20'].map(d => S.estadoRegisto(cheio(d)).cls), ['completo', 'parcial', 'parcial', 'completo']);
    assert.equal(S.inicioDe(S.ENF_LISTA.find(e => e.id === 'CONT1')), '2026-12-10');
  });

  it('uma área arquivada numa data continua a ser exigida antes dela', () => {
    const S = carregarApp().ctx;
    S.aplicarEstrutura({ areas: S.AREAS.map(a => (a.id === 'D' ? S.aplicarVigencia({ ...a }, { ativa: false }, '2026-12-15') : { ...a })), enfermarias: S.ENF_LISTA.map(e => ({ ...e })) });
    const semD = d => { const r = cheio(d); ['2B', '2D', '2F'].forEach(id => delete r.enf[id]); return r; };
    assert.equal(S.estadoRegisto(semD('2026-12-14')).txt, 'Incompleto (3/4 áreas)');
    assert.equal(S.estadoRegisto(semD('2026-12-15')).cls, 'completo');
    assert.equal(S.areasDoDia(null, '2026-12-14').length, 4);
    assert.equal(S.areasDoDia(null, '2026-12-15').length, 3);
  });

  it('exportação de um período com mudança de área: cada valor conta uma só vez, na área desse dia', () => {
    const S = carregarApp().ctx;
    com(S, '1D', e => S.aplicarVigencia(e, { area: 'A' }, '2026-12-02'));
    ['2026-12-01', '2026-12-02'].forEach(d => S.dados.set(d, cheio(d)));
    const f = { de: '2026-12-01', ate: '2026-12-02', areas: new Set(['A', 'B', 'C', 'D']), enf: new Set(S.ORDEM_ENF), ind: new Set(['alt']), vazios: false, excluirIncompletos: false };
    const t = S.construirTabela(f, 'alt');
    const col = rot => t.linhas.map(l => l.valores[t.colunas.findIndex(c => c.rot === rot)]);
    assert.deepEqual(plano(col('Med. 1-D (Área A)')), [null, 1]);
    assert.deepEqual(plano(col('Med. 1-D (Área C)')), [1, null]);
    assert.deepEqual(plano(col('Total Área A')), [2, 3]);
    assert.deepEqual(plano(col('Total do Serviço')), [11, 11]);
  });

  it('historial inválido é ignorado e situações iguais fundem-se', () => {
    const S = carregarApp().ctx;
    com(S, '3B', e => ({ ...e, hist: [{ ate: 'lixo' }, null, { ate: '2026-02-30', area: 'B' }, { ate: '2026-11-30', area: 'A', ativa: true, opcional: false }, { ate: '2026-05-31', area: 'ZZ', ativa: false }] }));
    assert.deepEqual(plano(S.ENF_LISTA.find(e => e.id === '3B').hist), [{ ate: '2026-05-31', area: 'A', ativa: false, opcional: false }]);
  });

  it('a mudança a partir de uma data substitui as que lhe eram posteriores', () => {
    const S = carregarApp().ctx;
    let e = { id: '1D', nome: 'x', area: 'C', ativa: true, opcional: false, ordem: 0 };
    e = S.aplicarVigencia(e, { area: 'A' }, '2026-12-10');
    e = S.aplicarVigencia(e, { area: 'B' }, '2026-12-05');
    assert.deepEqual(plano(e.hist), [{ ate: '2026-12-04', area: 'C', ativa: true, opcional: false }]);
    assert.equal(S.situacaoEm(e, '2026-12-05').area, 'B');
  });

  it('descrição das alterações para o histórico da administração', () => {
    const S = carregarApp().ctx;
    const antes = plano(S.payloadEstrutura());
    const depois = plano(antes);
    depois.enfermarias = depois.enfermarias.map(e => (e.id === '1D' ? S.aplicarVigencia(e, { area: 'A' }, '2026-12-01') : e));
    depois.fechadosAte = '2026-11-30';
    const txt = S.descreverAlteracoes(antes, depois).join('|');
    assert.match(txt, /Med\. 1-D \(1D\): Área C → Área A; vigência: até 30\/11\/2026: Área C, ativa/);
    assert.match(txt, /Período fechado até 30\/11\/2026/);
    assert.equal(S.descreverAlteracoes(antes, antes).length, 0);
    [depois.enfermarias[0].ordem, depois.enfermarias[1].ordem] = [1, 0];
    assert.match(S.descreverAlteracoes(antes, depois).join('|'), /Ordem das enfermarias alterada/);
  });

  it('fusão da estrutura de uma cópia acrescenta o que falta sem alterar o que existe', () => {
    const S = carregarApp().ctx;
    const copia = plano(S.payloadEstrutura());
    copia.enfermarias[0].nome = 'Outro nome';
    copia.areas.push({ id: 'E', nome: 'Contingência', cor: '#047857', ativa: false, ordem: 4 });
    copia.enfermarias.push({ id: 'CONT1', nome: 'Cont. 1', area: 'E', ativa: true, opcional: true, ordem: 12 });
    const f = S.fundirEstrutura(copia);
    assert.deepEqual(plano(f.novas), ['Contingência', 'Cont. 1']);
    assert.equal(f.enfermarias[0].nome, 'Med. 3-B');
    S.aplicarEstrutura(f);
    assert.equal(S.ENF.CONT1.area.id, 'E');
  });
});

describe('dias em falta, feriados e plausibilidade (v2.3)', () => {
  const plano = x => JSON.parse(JSON.stringify(x));
  const TODAS = ['3B', '3C', '1A', '1B', '1C', '1D', '2A', '2C', '2B', '2D', '2F'];
  const rec = (data, enf) => ({ data, enf, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });
  const cheio = data => rec(data, Object.fromEntries(TODAS.map(id => [id, 1])));

  it('feriados nacionais, incluindo os móveis', () => {
    const S = carregarApp().ctx;
    assert.deepEqual([2024, 2025, 2026, 2027, 2038].map(a => S.pascoa(a)), ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25']);
    assert.equal(S.feriado('2027-03-26'), 'Sexta-feira Santa');
    assert.equal(S.feriado('2027-05-27'), 'Corpo de Deus');
    assert.equal(S.feriado('2026-12-08'), 'Imaculada Conceição');
    assert.match(S.feriado('2027-06-13'), /Lisboa/);
    assert.equal(S.feriado('2026-12-09'), null);
  });

  it('um feriado em dia de semana não conta como dia útil', () => {
    const S = carregarApp().ctx;
    ['2026-12-07', '2026-12-08'].forEach(d => S.dados.set(d, cheio(d))); // segunda-feira e feriado (terça-feira)
    const m = S.mediasSemanaFds(['2026-12-07', '2026-12-08'], S.dados);
    assert.deepEqual([m.uteis.dias, m.fds.dias], [1, 1]);
  });

  it('dias em falta: desde o primeiro registo até ontem, sem períodos fechados', () => {
    const S = carregarApp().ctx;
    assert.equal(S.diasEmFalta(S.dados, '2026-12-10').length, 0);
    S.dados.set('2026-12-04', cheio('2026-12-04'));
    S.dados.set('2026-12-06', rec('2026-12-06', { '3B': 1 }));
    S.dados.set('2026-12-08', cheio('2026-12-08'));
    const lista = f => plano(S.diasEmFalta(S.dados, '2026-12-10', f)).map(x => `${x.data.slice(8)}${x.cls[0]}`).join();
    assert.equal(lista(null), '09v,07v,06p,05v');
    assert.equal(lista('2026-12-06'), '09v,07v');
    S.dados.set('2026-01-01', cheio('2026-01-01'));
    assert.equal(S.diasEmFalta(S.dados, '2026-12-10').length, 58); // janela de 60 dias, dois completos
  });

  it('plausibilidade: lotação e valores muito acima do habitual, só com histórico suficiente', () => {
    const S = carregarApp().ctx;
    const A = S.AREA_POR_ID.A;
    const hoje = rec('2026-12-20', { '3B': 9 });
    for (let i = 1; i <= 9; i++) S.dados.set(S.somaDias('2026-12-20', -i), cheio(S.somaDias('2026-12-20', -i)));
    assert.equal(S.avisosPlausibilidade(hoje, A, S.dados).length, 0);
    S.dados.set('2026-12-10', cheio('2026-12-10'));
    assert.match(S.avisosPlausibilidade(hoje, A, S.dados)[0], /Med\. 3-B, altas: 9 está muito acima do habitual \(média 1,0, máximo 1/);
    assert.equal(S.avisosPlausibilidade(rec('2026-12-20', { '3B': 4 }), A, S.dados).length, 0);
    S.aplicarEstrutura({ areas: S.AREAS.map(a => ({ ...a })), enfermarias: S.ENF_LISTA.map(e => ({ ...e, ...(e.id === '3B' ? { lotacao: 3 } : { lotacao: -2 }) })) });
    assert.equal(S.ENF_LISTA.find(e => e.id === '3C').lotacao, undefined);
    assert.match(S.avisosPlausibilidade(rec('2026-12-20', { '3B': 4 }), S.AREA_POR_ID.A, S.dados)[0], /4 excede a lotação \(3\)/);
  });

  it('área só com enfermarias facultativas não bloqueia a completude', () => {
    const S = carregarApp().ctx;
    S.aplicarEstrutura({ areas: S.AREAS.map(a => ({ ...a })), enfermarias: S.ENF_LISTA.map(e => ({ ...e, opcional: e.area === 'A' })) });
    assert.equal(S.areaCompleta(rec('2026-12-20', {}), S.AREA_POR_ID.A), true);
  });

  it('pesquisa sem acentos e gráfico que distingue 0 altas de dia sem registo', () => {
    const S = carregarApp().ctx;
    assert.equal(S.semAcentos('Reunião de SERVIÇO'), 'reuniao de servico');
    const g = S.graficoSvg([{ rotulo: '1', v: 0 }, { rotulo: '2', v: null }, { rotulo: '3', v: 5 }]);
    assert.equal((g.match(/<rect/g) || []).length, 2);
    assert.match(g, /graf-barra zero"[^>]*height="2\.0"/);
    assert.match(g, /Traço na base: 0 altas/);
    assert.doesNotMatch(S.graficoSvg([{ rotulo: '1', v: 3 }]), /Traço na base/);
  });
});
