// Testes de ponta a ponta da aplicação (Playwright + emuladores do Firebase).
// Uso: npm run emuladores (noutro terminal) e depois npm run test:app
// Variáveis opcionais: CHROME=/caminho/para/chrome  SAIDA=/tmp/teste (capturas e ficheiros exportados)
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const SAIDA = process.env.SAIDA || join(tmpdir(), 'teste-altas');
await mkdir(SAIDA, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.txt': 'text/plain' };
const servidor = createServer(async (req, res) => {
  const caminho = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  try {
    let corpo = await readFile(join(RAIZ, caminho));
    if (caminho === 'index.html') {
      corpo = Buffer.from(
        corpo.toString('utf8')
          .replace(/(connect-src [^;"]*)/, '$1 http://localhost:* ws://localhost:* http://127.0.0.1:* ws://127.0.0.1:*')
          .replace(/(frame-src [^;"]*)/, '$1 http://localhost:* http://127.0.0.1:*')
      );
    }
    res.writeHead(200, { 'content-type': TIPOS[extname(caminho)] || 'application/octet-stream' }); res.end(corpo);
  }
  catch { res.writeHead(404); res.end(); }
}).listen(0, 'localhost');
await new Promise(r => servidor.once('listening', r));
const PARTE = process.env.PARTE || ''; // «local» ou «partilha» para correr só uma das partes
const URL_APP = `http://localhost:${servidor.address().port}/`;

const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium'].find(existsSync);
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const espera = ms => new Promise(r => setTimeout(r, ms));
const resultados = [];
function verifica(nome, cond, info = '') {
  resultados.push([nome, !!cond]);
  console.log(`${cond ? 'OK ' : 'FALHOU'} ${nome}${info !== '' ? ` — ${info}` : ''}`);
}
const erros = [];
async function pagina(nome, { cfg = null, dev = devices['Pixel 7'], desvioRelogio = 0, appCheck = '' } = {}) {
  const ctx = await browser.newContext({ ...dev, locale: 'pt-PT', acceptDownloads: true, serviceWorkers: 'block' });
  if (appCheck) await ctx.route(/(google|gstatic|recaptcha)\.(com|net)\//, r => r.abort()); // rede que bloqueia o reCAPTCHA
  const corpo = cfg ? `window.FIREBASE_CONFIG=${JSON.stringify(cfg)};${appCheck ? `window.FIREBASE_APPCHECK_SITE_KEY='${appCheck}';` : ''}` : 'window.FIREBASE_CONFIG=null;';
  await ctx.route('**/firebase-config.js', r => r.fulfill({ body: corpo, contentType: 'application/javascript' }));
  if (desvioRelogio) await ctx.addInitScript(d => { const n = Date.now; Date.now = () => n() + d; }, desvioRelogio);
  const p = await ctx.newPage();
  p.on('pageerror', e => erros.push(`${nome}: ${e}`));
  p.on('console', m => { if (m.type() === 'error' && /Content Security Policy|Refused to/.test(m.text())) erros.push(`${nome} (CSP): ${m.text()}`); });
  await p.goto(URL_APP + (cfg ? '?emulador=1' : ''));
  await p.waitForSelector('.area');
  return { ctx, p, nome };
}
const valor = (X, c, data) => X.p.evaluate(([c, data]) => { const [t, id] = c.split(':'); const r = dados.get(data || estado.data); return r?.[t]?.[id] ?? null; }, [c, data]);
const preencher = async (X, c, v) => { await X.p.fill(`input[data-campo="${c}"]`, String(v)); await X.p.evaluate(() => document.activeElement.blur()); };
const defs = async (X, aba) => { await X.p.click('.nav [data-tab="definicoes"]'); await X.p.evaluate(() => ['emails', 'leitores', 'admins', 'areas', 'enfermarias'].forEach(d => estado.dobrasAbertas.add(d))); await X.p.click(`[data-aba-def="${aba}"]`); };
const dialogo = X => X.p.evaluate(() => { const d = document.getElementById('modal'); return d.open ? d.innerText.replace(/\s+/g, ' ') : null; });
const esperarDialogo = (X, ms = 10000) => X.p.waitForFunction(() => document.getElementById('modal').open, null, { timeout: ms }).catch(() => {});
const semDialogo = async X => { if (await dialogo(X)) await responder(X, true); };
const responder = async (X, sim = true) => { await X.p.click(`#modal [data-r="${sim ? 1 : 0}"]`); await espera(300); };
async function descarregar(X, seletor, nome) {
  const [d] = await Promise.all([X.p.waitForEvent('download'), X.p.click(seletor)]);
  const destino = join(SAIDA, nome); await d.saveAs(destino); return destino;
}

/* ===================== 1. Modo local (sem Firebase) ===================== */
if (PARTE !== 'partilha') {
  const L = await pagina('local');
  verifica('áreas recolhidas por defeito', await L.p.isHidden('#corpo-A'));
  await L.p.click('[data-desenrolar="A"] .area-botao');
  verifica('expandir área com o botão do título', await L.p.isVisible('#corpo-A'));
  verifica('aria-expanded atualizado', (await L.p.getAttribute('[data-desenrolar="A"] .area-botao', 'aria-expanded')) === 'true');
  await L.p.keyboard.press('Enter'); // foco no botão: recolhe por teclado
  verifica('recolher por teclado (Enter)', await L.p.isHidden('#corpo-A'));
  await L.p.evaluate(() => { AREAS.forEach(a => estado.areasAbertas.add(a.id)); render(); });
  await preencher(L, 'enf:3B', 3); await preencher(L, 'ret:3B', 1); await preencher(L, 'fda:3B', 2);
  await preencher(L, 'enf:3C', 2);
  verifica('total do Serviço com dados parciais', (await L.p.textContent('#resumoTotal')) === '5');
  verifica('resumo indica registo incompleto (1 de 4 áreas completas)', /1 de 4 áreas completas/i.test(await L.p.textContent('#resumoSub')));
  verifica('calendário assinala dia incompleto', await L.p.evaluate(() => document.querySelector(`.cal-dia[data-dia="${estado.data}"]`).classList.contains('parcial')));
  // dia completo: as restantes áreas
  // a UCIMI não é necessária para o registo estar completo
  for (const id of ['1A', '1B', '1C', '1D', '2A', '2C', '2B', '2D', '2F']) await preencher(L, `enf:${id}`, 1);
  verifica('dia completo sem a UCIMI', await L.p.evaluate(() => !document.querySelector(`.cal-dia[data-dia="${estado.data}"]`).classList.contains('parcial')));
  verifica('resumo indica registo completo sem a UCIMI', /^Registo completo/.test(await L.p.textContent('#resumoSub')));
  verifica('resumo sem «última alteração»', !/última alteração/.test(await L.p.textContent('#resumoSub')));
  await preencher(L, 'enf:UCIMI', 1);
  verifica('dia completo deixa de estar assinalado', await L.p.evaluate(() => !document.querySelector(`.cal-dia[data-dia="${estado.data}"]`).classList.contains('parcial')));
  verifica('calendário mostra «retidas/fora de área»', (await L.p.textContent(`.cal-dia[aria-current="date"] .cal-arfa`)) === '1/2');
  verifica('calendário sem AR/FA nos dias sem esses valores', (await L.p.evaluate(() => [...document.querySelectorAll('.cal-dia .cal-arfa')].filter(e => e.textContent).length)) === 1);
  // barra de data compacta ao fazer scroll
  await L.p.evaluate(() => window.scrollTo(0, 0)); await espera(200);
  verifica('barra de data compacta oculta no topo', !(await L.p.evaluate(() => document.getElementById('dataFixa').classList.contains('visivel'))));
  await L.p.evaluate(() => window.scrollTo(0, 900)); await espera(200);
  verifica('barra de data compacta visível após scroll', await L.p.evaluate(() => document.getElementById('dataFixa').classList.contains('visivel')));
  const dAntes = await L.p.evaluate(() => estado.data);
  await L.p.click('#dataFixa [data-acao="dia-ant"]'); await espera(200);
  verifica('seta da barra compacta muda o dia', await L.p.evaluate(d => estado.data === somaDias(d, -1), dAntes));
  verifica('barra compacta continua visível após mudar o dia', await L.p.evaluate(() => document.getElementById('dataFixa').classList.contains('visivel')));
  await L.p.click('#dataFixa [data-acao="dia-seg"]'); await espera(200);
  await L.p.evaluate(() => window.scrollTo(0, 0)); await espera(200);
  verifica('rodapé «desenvolvido com Claude Code»', /desenvolvido com Claude Code/.test(await L.p.textContent('footer.copyright')));
  // soma incompleta versus divergência (B14)
  await L.p.check('input[data-manual-toggle="B"]', { force: true });
  await preencher(L, 'man:B', 9);
  verifica('divergência verdadeira assinalada', !(await L.p.isHidden('[data-aviso-mini="B"]')));
  await preencher(L, 'enf:1A', '');
  verifica('soma incompleta não é divergência', await L.p.isHidden('[data-aviso-mini="B"]'), await L.p.textContent('[data-origem-area="B"]'));
  // Observações por área (v1.8): uma linha de texto livre abaixo do total manual
  verifica('campo «Obs.» em cada área, abaixo do total manual', (await L.p.locator('.area .manual + .obs-linha input[data-campo^="obs:"]').count()) === 4);
  await L.p.fill('input[data-campo="obs:C"]', 'Processo 123456789');
  verifica('alerta suave PII em Obs. com 8–9 dígitos', !(await L.p.isHidden('[data-obs-aviso="C"]')));
  await preencher(L, 'obs:C', '  Duas altas  tardias  ');
  verifica('alerta suave PII oculta em texto normal', await L.p.isHidden('[data-obs-aviso="C"]'));
  verifica('observação guardada e aparada', (await valor(L, 'obs:C')) === 'Duas altas  tardias', JSON.stringify(await valor(L, 'obs:C')));
  verifica('indicador «Obs.» no resumo da área', !(await L.p.isHidden('[data-obs-mini="C"]')));
  await L.p.fill('input[data-campo="obs:D"]', 'x'.repeat(250)); await L.p.evaluate(() => document.activeElement.blur());
  verifica('observação limitada a 200 caracteres', (await valor(L, 'obs:D'))?.length === 200);
  await preencher(L, 'obs:D', '');
  verifica('observação apagada', (await valor(L, 'obs:D')) === null);
  // Área sem altas + Desfazer (v2.0)
  await L.p.click('[data-area-zero="A"]');
  verifica('«Área sem altas» pede confirmação quando há valores', /Área sem altas/.test(await dialogo(L) || ''));
  await responder(L, true);
  verifica('«Área sem altas» põe a Área A a 0', (await valor(L, 'enf:3B')) === 0 && (await valor(L, 'enf:3C')) === 0);
  verifica('toast de desfazer visível', await L.p.isVisible('[data-toast-acao="desfazer"]'));
  await L.p.click('[data-toast-acao="desfazer"]'); await espera(200);
  verifica('«Desfazer» restaura os valores anteriores da Área A', (await valor(L, 'enf:3B')) === 3 && (await valor(L, 'enf:3C')) === 2);
  // Dia sem altas (M7): todos os indicadores a 0, com confirmação
  await L.p.click('[data-acao="sem-altas"]');
  verifica('«Dia sem altas» pede confirmação quando há valores', /Dia sem altas/.test(await dialogo(L) || ''));
  await responder(L, true);
  verifica('«Dia sem altas» põe a 0 as altas, retidas e fora de área', (await valor(L, 'enf:3B')) === 0 && (await valor(L, 'ret:3B')) === 0 && (await valor(L, 'fda:2F')) === 0 && (await valor(L, 'man:B')) === null);
  verifica('«Dia sem altas» mantém as observações', (await valor(L, 'obs:C')) === 'Duas altas  tardias');
  // Desfazer depois de mudar de dia (v2.1.1): repõe o dia da ação e não toca no dia mostrado
  await L.p.evaluate(() => { const h = estado.data; editar(somaDias(h, -1), r => { r.enf['3B'] = 7; r.enf['3C'] = 8; }, true); editar(h, r => { r.enf['3B'] = 3; r.enf['3C'] = 2; }, true); render(); });
  await L.p.click('[data-acao="limpar-dia"]'); await responder(L, true);
  await L.p.click('.data-nav [data-acao="dia-ant"]');
  await L.p.evaluate(() => { const h = somaDias(estado.data, 1); editar(h, r => { r.enf['3C'] = 6; }, true); });
  await L.p.click('[data-toast-acao="desfazer"]'); await espera(200);
  const desf = await L.p.evaluate(() => { const o = estado.data, h = somaDias(o, 1); return [dados.get(o).enf['3B'], dados.get(o).enf['3C'], dados.get(h).enf['3B'], dados.get(h).enf['3C']].join(','); });
  verifica('«Desfazer» após mudar de dia repõe o dia certo e respeita edições posteriores', desf === '7,8,3,6', desf);
  verifica('«Desfazer» indica o dia reposto', /desfeita.*mantém-se/.test(await L.p.textContent('#toast')), await L.p.textContent('#toast'));
  await L.p.click('[data-acao="hoje"]');
  // Total manual: desligar pede confirmação em datas antigas e pode desfazer-se (v2.1.1)
  await L.p.evaluate(() => { const d = somaDias(hojeIso(), -60); editar(d, r => { r.man.A = 9; r.enf['3B'] = 1; }, true); estado.data = d; render(); });
  await L.p.click('label:has([data-manual-toggle="A"])');
  verifica('desligar total manual em data antiga pede confirmação', /Data antiga/.test(await dialogo(L) || ''));
  await responder(L, false);
  verifica('recusar mantém o total manual', (await valor(L, 'man:A')) === 9 && await L.p.isChecked('[data-manual-toggle="A"]'));
  await L.p.click('label:has([data-manual-toggle="A"])'); await responder(L, true);
  verifica('confirmar remove o total manual', (await valor(L, 'man:A')) === null);
  await L.p.click('[data-toast-acao="desfazer"]'); await espera(200);
  verifica('«Desfazer» repõe o total manual', (await valor(L, 'man:A')) === 9 && await L.p.isChecked('[data-manual-toggle="A"]'));
  await L.p.evaluate(() => editar(estado.data, r => { r.man = {}; r.enf = {}; }, true));
  // Dia sem altas com área e enfermaria arquivadas (v2.1.1)
  const arq = await L.p.evaluate(() => {
    const d = somaDias(hojeIso(), -2), d2 = somaDias(hojeIso(), -1);
    editar(d, r => { r.enf = { '3C': 5 }; }, true); editar(d2, r => { r.enf = {}; }, true);
    aplicarEstrutura({ areas: AREAS.map(a => ({ ...a, ativa: a.id !== 'D' })), enfermarias: ENF_LISTA.map(e => ({ ...e, ativa: e.id !== '3C' })) });
    estado.data = d; render(); return [d, d2];
  });
  await L.p.click('[data-acao="sem-altas"]'); await responder(L, true);
  verifica('«Dia sem altas» não preenche áreas arquivadas e dá total 0', (await valor(L, 'enf:2B', arq[0])) === null && (await valor(L, 'enf:3C', arq[0])) === 0 && (await L.p.textContent('#resumoTotal')) === '0' && !(await L.p.isVisible('[data-desenrolar="D"]')));
  await L.p.evaluate(ds => { aplicarEstrutura(null); ds.forEach(d => editar(d, r => { r.enf = {}; r.ret = {}; r.fda = {}; }, true)); }, arq);
  await L.p.click('[data-acao="hoje"]');
  await L.p.evaluate(() => editar(estado.data, r => { ORDEM_ENF.forEach(i => { r.enf[i] = 0; }); r.obs.C = 'Duas altas  tardias'; }, true));
  // Exportação com área personalizada arquivada, após recarregar (v2.1.1)
  {
    const X = await pagina('exportacao-arquivada');
    await X.p.evaluate(() => {
      aplicarEstrutura({ areas: [...AREAS.map(a => ({ ...a })), { id: 'E', nome: 'Contingência', cor: '#047857', ativa: false, ordem: 9 }], enfermarias: [...ENF_LISTA.map(e => ({ ...e })), { id: 'CONT1', nome: 'Cont 1', area: 'E', ativa: true, ordem: 99 }] }, true);
      editar(hojeIso(), r => { ORDEM_ENF.forEach(i => { r.enf[i] = 1; }); r.enf.CONT1 = 20; });
    });
    await espera(500); await X.p.reload(); await X.p.waitForSelector('.area');
    const t = await X.p.evaluate(() => { const x = construirTabela(estado.exp); return [x.rotTotal, x.somas.at(-1)]; });
    verifica('exportação inclui por defeito áreas arquivadas com valores', t[0] === 'Total do Serviço' && t[1] === 32, t.join(' '));
    await X.p.click('[data-tab="exportar"]');
    verifica('sem aviso quando nenhuma área fica de fora', (await X.p.locator('[data-areas-fora]').count()) === 0);
    await X.p.click('[data-toggle-area="E"]');
    verifica('aviso quando uma área com valores fica de fora', /Contingência/.test(await X.p.textContent('[data-areas-fora]')));
    await X.ctx.close();
  }
  // Data futura (B12)
  await L.p.click('.data-nav [data-acao="dia-seg"]');
  await L.p.fill('input[data-campo="enf:3B"]', '4');
  verifica('data futura pede confirmação', /Data futura/.test(await dialogo(L) || ''));
  await responder(L, false);
  verifica('recusar data futura não grava', (await valor(L, 'enf:3B')) === null);
  await L.p.click('[data-acao="hoje"]');
  // Mudança de dia (M3)
  const mudou = await L.p.evaluate(() => { const antes = hoje; hoje = somaDias(hoje, -1); verificarMudancaDia(); return hoje !== antes ? 'não' : 'sim'; });
  verifica('mudança de dia detetada', mudou === 'sim');
  // Histórico de 20 dias para vistas e exportações
  await L.p.evaluate(() => {
    for (let i = 1; i < 20; i++) editar(somaDias(hojeIso(), -i), r => { ORDEM_ENF.forEach((id, k) => { if (i % 4 === 0 && k > 6) return; r.enf[id] = (i + k) % 5; r.ret[id] = i % 2; r.fda[id] = (i + 1) % 3; }); }, true);
  });
  await L.p.click('[data-tab="totais"]');
  // Semana ISO (v1.8) + Ano (v2.0)
  const segs = await L.p.$$eval('[data-seg]', bs => bs.map(b => b.dataset.seg).join(','));
  verifica('totais: Dia, Semana, Mês, Ano (por esta ordem)', segs === 'dia,semana,mes,ano', segs);
  await L.p.click('[data-seg="semana"]');
  const sem = await L.p.evaluate(() => {
    const linhas = [...document.querySelectorAll('.tab tbody tr')].map(tr => tr.dataset.dia);
    return { linhas, seg: inicioSemana(estado.data), fim: somaDias(inicioSemana(estado.data), 6), titulo: document.querySelector('.cal-cab h2').textContent, w: [semanaIso('2026-12-13').n, semanaIso('2026-12-14').n, semanaIso('2027-01-01').n, semanaIso('2027-01-04').n, semanaIso('2026-01-01').n] };
  });
  verifica('semana começa à segunda-feira e tem até 7 dias', sem.linhas.length >= 1 && sem.linhas.length <= 7 && sem.linhas.every(d => d >= sem.seg && d <= sem.fim) && new Date(sem.seg + 'T12:00').getDay() === 1, sem.seg);
  verifica('número da semana ISO 8601', sem.w.join(',') === '50,51,53,1,1', sem.w.join(','));
  verifica('vista semanal com observações', /Observações da semana/.test(await L.p.textContent('main')) && /Duas altas/.test(await L.p.textContent('main')));
  await L.p.screenshot({ path: join(SAIDA, 'semana.png'), fullPage: true });
  const antesSem = await L.p.evaluate(() => estado.data);
  await L.p.click('[data-acao="sem-ant"]');
  verifica('navegar para a semana anterior', (await L.p.evaluate(() => estado.data)) === (await L.p.evaluate(d => somaDias(d, -7), antesSem)) && (await L.p.getAttribute('[data-seg="semana"]', 'aria-pressed')) === 'true');
  await L.p.click('[data-acao="sem-seg"]');
  await L.p.click('[data-seg="mes"]');
  await L.p.screenshot({ path: join(SAIDA, 'mes.png'), fullPage: true });
  verifica('vista mensal com área e enfermaria', (await L.p.locator('.tit-seccao', { hasText: 'Por área no mês' }).count()) === 1);
  const ponto = await L.p.evaluate(() => { const el = document.querySelector('.grelha-ind .ponto'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; });
  verifica('pontos de cor visíveis nos totais', !!ponto && ponto.w > 0 && ponto.h > 0, JSON.stringify(ponto));
  verifica('vista mensal marca dias incompletos', (await L.p.locator('.marca-inc').count()) > 0);
  verifica('vista mensal com gráfico SVG e dias úteis vs fds', (await L.p.locator('.grafico-svg').count()) === 1 && (await L.p.locator('.grelha-uteis').count()) === 1);
  // Médias só com dias completos, altas por cama e comparação homóloga (v2.4)
  verifica('sem registos homólogos, a app di-lo', /^Sem registos em .*para comparar\.$/.test(await L.p.textContent('[data-homologo]')));
  verifica('sem lotação, indica onde a definir', await L.p.isVisible('[data-sem-lotacao]'));
  const v24 = await L.p.evaluate(async () => {
    const espera = () => new Promise(r => setTimeout(r, 50));
    const texto = s => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() || '';
    const guardado = [...dados], cal = { ...estado.mesCal }, estr = ENF_LISTA.map(e => ({ ...e }));
    const rec = (data, enf) => dados.set(data, { data, enf, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, obs: {} });
    const todas = v => Object.fromEntries(ORDEM_ENF.map(i => [i, v]));
    dados.clear();
    rec('2025-03-10', todas(1)); rec('2025-03-11', { '3B': 0 });
    rec('2026-03-10', todas(2)); rec('2026-03-11', { '3B': 4 });
    aplicarEstrutura({ areas: AREAS.map(a => ({ ...a })), enfermarias: estr.map(e => (e.id === '3B' ? { ...e, lotacao: 12 } : e)) });
    estado.mesCal = { ano: 2026, mes: 2 }; render();
    const ler = () => [texto('.heroi .n'), texto('.heroi .sub'), texto('[data-homologo]'), texto('.graf-wrap figcaption')];
    const antes = ler(), camas = texto('[data-camas="3B"]');
    document.getElementById('soCompletos').click(); await espera();
    const depois = ler(), pref = localStorage.getItem('mediasCompletos');
    estado.vistaTotais = 'ano'; render();
    const ano = [texto('.heroi .sub'), texto('[data-homologo]')];
    document.getElementById('soCompletos').click(); await espera();
    dados.clear(); guardado.forEach(([k, v]) => dados.set(k, v));
    aplicarEstrutura(null); estado.mesCal = cal; estado.vistaTotais = 'mes'; render();
    return { antes, camas, depois, pref, ano };
  });
  verifica('comparação homóloga da média diária', /\+8,0 altas\/dia \(\+133%\) face a março de 2025 \(6,0\/dia\)/.test(v24.antes[2]) && /média de 14,0/.test(v24.antes[1]), v24.antes.join(' | '));
  verifica('médias só com dias completos, sem alterar o total', v24.antes[0] === '28' && v24.depois[0] === '28' && /média de 24,0 altas por dia completo \(1 dia incompleto excluído\)/.test(v24.depois[1]) && /\+12,0 .*\(12,0\/dia\)/.test(v24.depois[2]) && /24,0\/dia completo/.test(v24.depois[3]) && v24.pref === '1', v24.depois.join(' | '));
  verifica('vista anual: média e comparação homóloga', /média de 24,0/.test(v24.ano[0]) && /face a (igual período de )?2025/.test(v24.ano[1]), v24.ano.join(' | '));
  verifica('altas por cama', /12 ?2 ?6 ?0,50$/.test(v24.camas), v24.camas);
  await L.p.click('[data-seg="ano"]');
  verifica('vista anual renderiza evolução mensal', /Evolução mensal/.test(await L.p.textContent('main')) && (await L.p.locator('.grafico-svg').count()) === 1);
  await L.p.fill('#obsBusca', 'Duas altas');
  verifica('pesquisa de observações encontra resultado', /Área C/.test(await L.p.textContent('#obsResultados')));
  await L.p.evaluate(() => editar(hojeIso(), r => { r.obs.B = 'Reunião clínica'; }, true));
  await L.p.fill('#obsBusca', 'REUNIAO clinica');
  verifica('pesquisa de observações ignora acentos e maiúsculas', /Reunião clínica/.test(await L.p.textContent('#obsResultados')));
  verifica('listas e tabelas sem função de botão nos itens', (await L.p.locator('li[role="button"], tr[role="button"]').count()) === 0 && (await L.p.locator('#obsResultados li > button').count()) === 1);
  await L.p.focus('#obsResultados .obs-botao'); await L.p.keyboard.press('Enter');
  verifica('observação abre o dia pelo teclado', await L.p.evaluate(() => estado.vistaTotais === 'dia' && estado.data === hojeIso()));
  await L.p.evaluate(() => editar(hojeIso(), r => { delete r.obs.B; }, true));
  await L.p.click('[data-seg="mes"]');
  await L.p.focus('.tab .linha-botao >> nth=0'); await L.p.keyboard.press('Enter');
  verifica('linha da tabela abre o dia pelo teclado', await L.p.evaluate(() => estado.vistaTotais === 'dia'));
  await L.p.click('[data-seg="mes"]');
  verifica('segmentado com aria-pressed', (await L.p.getAttribute('[data-seg="mes"]', 'aria-pressed')) === 'true');
  // Média por coluna = soma ÷ dias com valor (M4)
  const medias = await L.p.evaluate(() => {
    const t = construirTabela({ ...estado.exp, de: somaDias(hojeIso(), -19), ate: hojeIso(), vazios: false }, 'alt');
    const i = t.colunas.findIndex(c => c.tipo === 'enf' && c.id === '2F');
    const vals = t.linhas.map(l => l.valores[i]).filter(v => v !== null);
    return [t.medias[i], Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 10) / 10];
  });
  verifica('média por coluna usa só dias com valor', medias[0] === medias[1], medias.join(' = '));
  // Exportações
  await L.p.click('[data-tab="exportar"]');
  // Atalhos de semana nas exportações (v1.8)
  await L.p.click('.chip[data-atalho]:text("Semana anterior")');
  const expSem = await L.p.evaluate(() => [estado.exp.de, estado.exp.ate, inicioSemana(hojeIso())]);
  verifica('exportação: atalho «Semana anterior» (segunda a domingo)', expSem[1] === (await L.p.evaluate(s => somaDias(s, -1), expSem[2])) && expSem[0] === (await L.p.evaluate(s => somaDias(s, -7), expSem[2])), expSem.join(' '));
  await L.p.click('.chip[data-atalho]:text("Esta semana")');
  verifica('exportação: atalho «Esta semana»', (await L.p.evaluate(() => estado.exp.de === inicioSemana(hojeIso()) && estado.exp.ate === hojeIso())));
  await L.p.evaluate(() => { estado.exp.de = somaDias(hojeIso(), -19); estado.exp.ate = hojeIso(); render(); });
  const csv = await readFile(await descarregar(L, '[data-exportar="csv"]', 'altas.csv'), 'utf8');
  verifica('CSV com coluna «Estado do registo»', csv.split('\r\n')[0].includes('Estado do registo'));
  verifica('CSV assinala incompletos', /Incompleto \(\d\/4 áreas\)/.test(csv));
  verifica('CSV com coluna «Observações»', csv.split('\r\n')[0].endsWith('Observações') && csv.includes('Área C: Duas altas  tardias'));
  await descarregar(L, '[data-exportar="xlsx"]', 'altas.xlsx');
  const pdf = await readFile(await descarregar(L, '[data-exportar="pdf"]', 'altas.pdf'));
  verifica('PDF gerado', pdf.subarray(0, 4).toString() === '%PDF' && pdf.length > 5000, `${pdf.length} bytes`);
  const xlsxVazios = await L.p.evaluate(async () => {
    const b = await gerarXLSX(estado.exp, construirTabelas(estado.exp));
    const wb = XLSX.read(await b.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets.Altas; const ref = XLSX.utils.decode_range(ws['!ref']);
    let textoVazio = 0;
    for (let r = 1; r <= ref.e.r; r++) for (let c = 3; c <= ref.e.c; c++) { const cel = ws[XLSX.utils.encode_cell({ r, c })]; if (cel && cel.t === 's' && cel.v === '') textoVazio++; }
    return textoVazio;
  });
  verifica('XLSX sem células de texto vazio (B3)', xlsxVazios === 0);
  const pdfObs = await L.p.evaluate(async () => { const b = await gerarPDF(estado.exp, construirTabelas(estado.exp)); return b.size; });
  verifica('PDF com observações gerado', pdfObs > 5000);
  const contraste = await L.p.evaluate(() => {
    const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const raiz = document.documentElement, antes = [raiz.dataset.tema, raiz.dataset.paleta];
    const est = document.createElement('style'); est.textContent = '* { transition: none !important }'; document.head.append(est);
    let pior = 99;
    for (const tema of ['claro', 'intermedio', 'escuro']) for (const paleta of ['petroleo', 'cinzento', 'marinho', 'verde', 'ameixa', 'castanho']) {
      raiz.dataset.tema = tema; raiz.dataset.paleta = paleta;
      document.querySelectorAll('.chip.ativo').forEach(el => { const s = getComputedStyle(el); const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x); pior = Math.min(pior, (a + 0.05) / (b + 0.05)); });
    }
    est.remove(); raiz.dataset.tema = antes[0] || ''; if (antes[1] === undefined) delete raiz.dataset.paleta; else raiz.dataset.paleta = antes[1];
    return Math.round(pior * 100) / 100;
  });
  verifica('contraste dos botões selecionados ≥ 4,5:1 em todos os temas', contraste >= 4.5, `${contraste}:1`);
  const muitas = await L.p.evaluate(async () => {
    aplicarEstrutura({ areas: [...AREAS.map(a => ({ ...a })), ...[5, 6, 7, 8, 9, 10].map(n => ({ id: `X${n}`, nome: `Área suplementar ${n}`, cor: '#047857', ativa: true, ordem: n }))], enfermarias: ENF_LISTA.map(e => ({ ...e })) });
    const f = { ...estado.exp, areas: new Set(AREAS.map(a => a.id)), aviso: 'teste de aviso' };
    const txt = new TextDecoder('latin1').decode(await (await gerarPDF(f, construirTabelas(f))).arrayBuffer());
    const csv = await gerarCSV(f, construirTabelas(f)).text();
    const antes = estadoRegisto(dados.get(estado.data)).N;
    editar(estado.data, r => zerarArea(r, AREA_POR_ID.X5), true);
    const res = { cab: txt.match(/\(Per[^\n]*?\) Tj/)?.[0] || '', dez: txt.includes('suplementar 10'), aviso: txt.includes('Aviso: teste de aviso') && csv.includes('Aviso: teste de aviso'), antes, x5: valorCampo(dados.get(estado.data), 'man_X5') };
    editar(estado.data, r => { PROPS_AREA.forEach(p => { delete r[p].X5; }); }, true);
    aplicarEstrutura(null, false); try { localStorage.removeItem('estruturaLocal'); } catch { /* ignora */ }
    render();
    return res;
  });
  verifica('PDF: lista de muitas áreas quebra em linhas', muitas.dez && muitas.cab.length > 0 && !muitas.cab.includes('suplementar 10'), muitas.cab.slice(0, 200));
  verifica('aviso de dados por confirmar consta do PDF e do CSV', muitas.aviso);
  verifica('«Área sem altas» numa área sem enfermarias usa o total manual', muitas.x5 === 0);
  await L.p.check('[data-exp="excluirIncompletos"]', { force: true });
  verifica('opção «Excluir dias com registo incompleto»', /incompletos? excluídos?/.test(await L.p.textContent('.cartao p.info >> nth=4').catch(() => '')) || /excluíd/.test(await L.p.textContent('main')));
  await L.p.evaluate(() => { estado.exp.de = '2015-01-01'; render(); });
  verifica('período superior a cinco anos recusado', /cinco anos/.test(await L.p.textContent('main')));
  await L.p.evaluate(() => { estado.exp.de = somaDias(hojeIso(), -19); render(); });
  verifica('separador Exportar só com exportação', (await L.p.locator('main [data-acao="backup-exp"], main .privacidade, main [data-tema-opcao]').count()) === 0);
  // Definições
  await defs(L, 'geral');
  const titulos = X => X.p.evaluate(() => [...document.querySelectorAll('main h2.tit-seccao')].map(h => h.textContent).join());
  verifica('Definições → Geral: aspeto e dados', (await titulos(L)) === 'Aspeto,Dados' && (await L.p.locator('[data-acao="backup-exp"]').count()) === 1 && (await L.p.locator('[data-tema-opcao]').count()) === 4, await titulos(L));
  verifica('sem registo partilhado, só há Geral e Acerca', (await L.p.locator('[data-aba-def]').count()) === 2 && (await L.p.getAttribute('[data-aba-def="geral"]', 'aria-pressed')) === 'true');
  await L.p.focus('[data-aba-def="acerca"]'); await L.p.keyboard.press('Enter');
  verifica('Definições → Acerca: versão, manual, instalação e privacidade', (await titulos(L)) === 'Acerca,Instalar a aplicação,Privacidade' && (await L.p.locator('.sobre a[href$="Manual_Registo_Altas.pdf"]').count()) === 1, await titulos(L));
  verifica('separador das Definições mantém o foco do teclado', (await L.p.evaluate(() => document.activeElement.dataset.abaDef)) === 'acerca');
  await L.p.click('[data-tab="registo"]'); await L.p.click('[data-tab="definicoes"]');
  verifica('Definições reabrem no último separador usado', await L.p.isVisible('.sobre'));
  const manual = await L.p.evaluate(async () => { const r = await fetch('docs/Manual_Registo_Altas.pdf'); const b = new Uint8Array(await r.arrayBuffer()); return r.ok && String.fromCharCode(...b.slice(0, 4)); });
  verifica('manual em PDF disponível na app', manual === '%PDF');
  // Dias em falta e plausibilidade (v2.3)
  await L.p.evaluate(() => { for (let i = 3; i <= 20; i++) editar(somaDias(hojeIso(), -i), r => { ORDEM_ENF.forEach(id => { r.enf[id] = 1; }); }, true); editar(somaDias(hojeIso(), -1), r => { PROPS_REC.forEach(p => { r[p] = {}; }); }, true); editar(somaDias(hojeIso(), -2), r => { PROPS_REC.forEach(p => { r[p] = {}; }); r.enf['3B'] = 1; }, true); estado.tab = 'registo'; estado.data = hojeIso(); render(); });
  const faltas = () => L.p.locator('.chip-falta').count();
  const nFaltas = await faltas();
  await L.p.click('.faltas summary');
  await L.p.locator('.chip-falta').first().click();
  const aberto = await L.p.evaluate(() => estado.data);
  verifica('dias em falta: abre o dia escolhido', nFaltas === 2 && await L.p.evaluate(d => d < hojeIso() && !estadoRegisto(dados.get(d)).completo, aberto), `${nFaltas} | ${aberto}`);
  await L.p.evaluate(() => { AREAS.forEach(a => estado.areasAbertas.add(a.id)); render(); ORDEM_ENF.forEach(id => editar(estado.data, r => { r.enf[id] = 1; }, true)); render(); });
  verifica('dias em falta: o dia completado sai da lista, que continua aberta', (await faltas()) === nFaltas - 1 && await L.p.evaluate(() => document.querySelector('.faltas')?.open !== false));
  await preencher(L, 'enf:3B', 60);
  verifica('valor muito acima do habitual: aviso que não bloqueia', /60 está muito acima do habitual/.test(await L.p.textContent('[data-plaus="A"]')) && (await valor(L, 'enf:3B')) === 60);
  await L.p.click('.ajuda-ind >> nth=0');
  verifica('definição dos indicadores acessível no registo', /já poderiam estar fora do hospital/.test(await dialogo(L)) && /residência fora da área/.test(await dialogo(L)));
  await L.p.screenshot({ path: join(SAIDA, 'definicoes.png') });
  await responder(L, true);
  await L.p.screenshot({ path: join(SAIDA, 'faltas.png'), fullPage: true });
  await preencher(L, 'enf:3B', 1);
  verifica('corrigido o valor, o aviso desaparece', await L.p.isHidden('[data-plaus="A"]'));
  await defs(L, 'geral');
  // Cópia de segurança (formato 3, com marcas temporais e estrutura)
  const copia = JSON.parse(await readFile(await descarregar(L, '[data-acao="backup-exp"]', 'copia.json'), 'utf8'));
  verifica('cópia de segurança no formato 3 com meta e estrutura', copia.formato === 3 && copia.estrutura.enfermarias.length === 12 && copia.dias.every(d => d.meta && d.meta.ts));
  await defs(L, 'acerca');
  verifica('secção de privacidade presente', (await L.p.locator('.privacidade').count()) === 1);
  const rodape = await L.p.evaluate(() => [document.querySelector('footer.copyright').textContent, VERSAO, DATA_VERSAO]);
  verifica('rodapé de copyright com o ano e o número da versão', rodape[0] === `© ${rodape[2].slice(0, 4)} Luís Santos Pinheiro · versão ${rodape[1]} · desenvolvido com Claude Code`, rodape[0]);
  // Modo intermédio e cores (v2.7)
  await defs(L, 'geral');
  verifica('Geral é a primeira aba', (await L.p.getAttribute('.abas-def button', 'data-aba-def')) === 'geral');
  await L.p.click('[data-tema-opcao="claro"]');
  const modos = [];
  for (let i = 0; i < 3; i++) { await L.p.click('#btnTema'); modos.push(await L.p.evaluate(() => `${document.documentElement.dataset.tema}/${document.querySelector('[data-tema-opcao].ativo').dataset.temaOpcao}`)); }
  verifica('o ícone do cabeçalho percorre os três modos', modos.join() === 'intermedio/intermedio,escuro/escuro,claro/claro', modos.join());
  const paletas = await L.p.evaluate(() => [...document.querySelectorAll('[data-paleta-opcao]')].map(b => b.dataset.paletaOpcao));
  const cores = new Set();
  for (const k of paletas) { await L.p.click(`[data-paleta-opcao="${k}"]`); cores.add(await L.p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primaria').trim() + document.querySelector('meta[name="theme-color"]').content)); }
  verifica('cada cor tem a sua paleta', paletas.length >= 4 && cores.size === paletas.length, `${cores.size}/${paletas.length}`);
  // No modo intermédio, o texto escrito diretamente sobre o fundo escuro tem de se ler.
  const piores = [];
  for (const k of paletas) {
    await L.p.evaluate(c => { localStorage.setItem('paleta', c); localStorage.setItem('tema', 'intermedio'); aplicarTemaPagina(); }, k);
    for (const [tab, sub] of [['registo'], ['totais', 'dia'], ['totais', 'semana'], ['totais', 'mes'], ['totais', 'ano'], ['exportar'], ['definicoes', 'geral'], ['definicoes', 'acerca']]) {
      piores.push(...await L.p.evaluate(([t, s]) => {
        estado.tab = t; if (t === 'totais') estado.vistaTotais = s; if (t === 'definicoes') estado.abaDef = s; render(false);
        const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const pagina = getComputedStyle(document.body).backgroundColor; const maus = [];
        for (const el of document.querySelectorAll('main *')) {
          if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !el.offsetParent) continue;
          let a = el; while (a !== document.body) { const e = getComputedStyle(a); if (e.backgroundColor !== 'rgba(0, 0, 0, 0)' || e.backgroundImage !== 'none') break; a = a.parentElement; }
          if (a !== document.body) continue;
          const [x, y] = [lum(getComputedStyle(el).color), lum(pagina)].sort((p, q) => q - p); const c = (x + 0.05) / (y + 0.05);
          if (c < 4.5) maus.push(`${t}/${s || ''} ${el.textContent.trim().slice(0, 30)} ${c.toFixed(1)}`);
        }
        return maus;
      }, [tab, sub]));
    }
  }
  verifica('modo intermédio: texto sobre o fundo com contraste de 4,5:1', piores.length === 0, piores.slice(0, 5).join(' | '));
  await L.p.evaluate(() => { localStorage.setItem('paleta', 'petroleo'); aplicarTemaPagina(); });
  await L.p.reload(); await L.p.waitForSelector('.area');
  verifica('modo intermédio mantém-se ao reabrir', (await L.p.evaluate(() => document.documentElement.dataset.tema)) === 'intermedio');
  await defs(L, 'geral');
  await L.p.click('[data-tema-opcao="escuro"]');
  await L.p.click('[data-tab="registo"]');
  await L.p.screenshot({ path: join(SAIDA, 'registo-escuro.png'), fullPage: true });
  await L.ctx.close();
}

/* ===================== 2. Registo partilhado (emuladores) ===================== */
const PROJ = 'demo-altas';
const emuladores = await fetch(`http://127.0.0.1:8080/`).then(() => true).catch(() => false);
if (PARTE === 'local') {
  console.log('\nPARTE=local: parte partilhada não executada.');
} else if (!emuladores) {
  console.log('\nEmuladores do Firebase não encontrados (127.0.0.1:8080): parte partilhada não executada.');
} else {
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJ}/accounts`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJ}/databases/(default)/documents`, { method: 'DELETE' });
  const cfg = { apiKey: 'demo-key', authDomain: `${PROJ}.firebaseapp.com`, projectId: PROJ, appId: '1:1:web:1' };
  const entrar = async (X, email) => { await X.p.waitForFunction(() => window.__entrarTeste); await X.p.evaluate(e => window.__entrarTeste(e), email); await espera(2500); };
  const acesso = X => X.p.evaluate(() => Sync.acesso);
  const titulosDef = X => X.p.evaluate(() => [...document.querySelectorAll('main h2.tit-seccao')].map(h => h.textContent).join());
  const abrirAreas = X => X.p.evaluate(() => { AREAS.forEach(a => estado.areasAbertas.add(a.id)); render(); });

  const A = await pagina('admin', { cfg });
  const B = await pagina('colega', { cfg, dev: { viewport: { width: 1200, height: 900 } } });
  const C = await pagina('intruso', { cfg });
  await abrirAreas(A); await abrirAreas(B);
  await preencher(A, 'enf:3B', 4);
  await entrar(A, 'admin@exemplo.pt');
  verifica('sem configuração de acesso', (await acesso(A)) === 'sem-config');
  await defs(A, 'conta'); await A.p.click('[data-acao="sync-admin"]'); await esperarDialogo(A);
  verifica('alterações sem sessão: pergunta se envia (M2)', /sem sessão/.test(await dialogo(A) || ''));
  await responder(A, true); await espera(2000);
  await A.p.evaluate(() => { estado.dobrasAbertas.clear(); render(); });
  verifica('listas de acesso recolhidas por defeito', (await A.p.locator('details.dobra').count()) === 3 && (await A.p.locator('details.dobra[open]').count()) === 0 && await A.p.isHidden('[data-form="add-emails"]'));
  await A.p.click('[data-dobra="emails"] summary'); await espera(200); await A.p.evaluate(() => render());
  verifica('lista aberta mantém-se aberta ao redesenhar', await A.p.isVisible('[data-form="add-emails"]') && await A.p.isHidden('[data-form="add-admins"]'));
  verifica('primeira conta fica administradora', (await A.p.evaluate(() => Sync.admin)) === true);
  await entrar(C, 'intruso@exemplo.pt');
  verifica('intruso sem acesso', (await acesso(C)) === 'sem-acesso');
  await entrar(B, 'colega@exemplo.pt');
  await semDialogo(A);
  await A.p.waitForSelector('[data-form="add-emails"] button');
  // Submissão direta do formulário: a página pode ser redesenhada por atualizações remotas durante o clique.
  await A.p.evaluate(() => { const f = document.querySelector('[data-form="add-emails"]'); f.email.value = 'Colega@Exemplo.pt'; f.nome.value = 'Dra. Ana Colega'; f.requestSubmit(); });
  await A.p.waitForFunction(() => Sync.config?.emails?.includes('colega@exemplo.pt'), null, { timeout: 10000 }).catch(() => {});
  await defs(B, 'conta'); await B.p.click('[data-acao="sync-verificar"]'); await espera(3000);
  await B.p.click('[data-tab="registo"]'); await A.p.click('[data-tab="registo"]');
  await abrirAreas(A); await abrirAreas(B);
  verifica('colega autorizado recebe os dados', (await acesso(B)) === 'autorizado' && (await valor(B, 'enf:3B')) === 4);
  // Nomes (v1.8): definido pelo administrador ao autorizar; mostrado no cabeçalho
  verifica('nome do utilizador no cabeçalho, à esquerda do botão claro/escuro', (await B.p.textContent('#nomeUtilizador')) === 'Dra. Ana Colega'
    && await B.p.evaluate(() => document.getElementById('nomeUtilizador').nextElementSibling.id === 'btnTema'));
  verifica('sem nome definido: cabeçalho usa o nome da conta Google', (await A.p.textContent('#nomeUtilizador')) === 'admin@exemplo.pt' && !(await A.p.isHidden('#nomeUtilizador')));
  verifica('intruso (sem acesso) também vê o próprio nome', (await C.p.textContent('#nomeUtilizador')) === 'intruso@exemplo.pt');
  await defs(B, 'conta');
  await B.p.click('[data-editar-nome="colega@exemplo.pt"]'); await esperarDialogo(B);
  await B.p.fill('#nomeNovo', 'Ana Colega'); await responder(B, true); await espera(2500);
  verifica('utilizador altera o próprio nome', (await B.p.textContent('#nomeUtilizador')) === 'Ana Colega' && (await A.p.evaluate(() => Sync.nomes['colega@exemplo.pt'])) === 'Ana Colega');
  const tentaOutro = await B.p.evaluate(async () => { try { await Sync.fb.setDoc(Sync.refConfig(), { nomes: { 'admin@exemplo.pt': 'Outro' } }, { merge: true }); return 'gravou'; } catch (e) { return e.code; } });
  verifica('utilizador não altera o nome de outro', tentaOutro === 'permission-denied', tentaOutro);
  await defs(A, 'conta');
  await A.p.click('[data-editar-nome="admin@exemplo.pt"]'); await esperarDialogo(A);
  await A.p.fill('#nomeNovo', 'Luís (admin)'); await responder(A, true); await espera(2500);
  verifica('lista de acessos mostra nome e e-mail', /Ana Colega/.test(await A.p.textContent('.admin-acesso')) && /colega@exemplo\.pt/.test(await A.p.textContent('.admin-acesso')) && (await A.p.textContent('#nomeUtilizador')) === 'Luís (admin)');
  await A.p.click('[data-tab="registo"]'); await B.p.click('[data-tab="registo"]');
  await abrirAreas(A); await abrirAreas(B);
  await preencher(B, 'obs:A', 'Enfermaria 3-B com obras'); await espera(2500);
  verifica('observação sincronizada entre utilizadores', (await valor(A, 'obs:A')) === 'Enfermaria 3-B com obras');
  verifica('notificação mostra o nome do autor', await A.p.evaluate(() => /Ana Colega/.test(document.getElementById('toast').textContent) || Notificacoes.recentes.some(a => a.c === 'obs_A')));
  await Promise.all([preencher(A, 'enf:1A', 2), preencher(B, 'enf:2B', 3)]); await espera(2500);
  verifica('edições simultâneas em campos diferentes', (await valor(A, 'enf:2B')) === 3 && (await valor(B, 'enf:1A')) === 2);
  const notifA = await A.p.evaluate(() => Notificacoes.recentes.map(a => `${a.por}|${a.c}|${Notificacoes.tipo(a)}`));
  const toastA = await A.p.textContent('#toast');
  verifica('notificação de alteração de outro utilizador (acrescentou)', notifA.includes('colega@exemplo.pt|enf_2B|acrescentou') && !notifA.some(x => x.startsWith('admin')) && /atualizou/.test(toastA), notifA.join(', '));
  await preencher(B, 'enf:2B', ''); await espera(2500);
  verifica('notificação de remoção de valor', await A.p.evaluate(() => Notificacoes.recentes[0] && Notificacoes.tipo(Notificacoes.recentes[0]) === 'removeu'));
  await defs(A, 'geral');
  verifica('lista de alterações recebidas em Definições', /Alterações recebidas nesta sessão \(\d+\)/.test(await A.p.textContent('main')) && (await A.p.locator('[data-notif="app"]').count()) === 1);
  await A.p.click('[data-tab="registo"]'); await abrirAreas(A);
  await preencher(A, 'enf:3C', 1); await espera(300); await preencher(B, 'enf:3C', 5); await espera(2500);
  verifica('mesmo campo: prevalece a edição mais recente', (await valor(A, 'enf:3C')) === 5);
  // Foco preservado durante atualização remota (B2)
  await A.p.focus('input[data-campo="fda:1B"]'); await A.p.keyboard.type('7');
  await preencher(B, 'enf:2D', 6); await espera(2500);
  const focoA = await A.p.evaluate(() => [document.activeElement?.dataset?.campo, document.activeElement?.value, document.querySelector('input[data-campo="enf:2D"]').value]);
  verifica('foco e valor mantidos com atualização remota; outros campos atualizados', focoA[0] === 'fda:1B' && focoA[1] === '7' && focoA[2] === '6', focoA.join(' | '));
  await A.p.evaluate(() => document.activeElement.blur());
  // Dia sem altas (36 campos → vários lotes de 6)
  await A.p.click('[data-acao="sem-altas"]'); await esperarDialogo(A); await responder(A, true); await espera(4000);
  const zeros = await B.p.evaluate(() => { const r = dados.get(estado.data); return ['enf', 'ret', 'fda'].every(p => ORDEM_ENF.every(id => r[p][id] === 0)); });
  verifica('«Dia sem altas» sincronizado (36 campos em lotes)', zeros);
  // Histórico do dia (S1)
  await B.p.click('[data-acao="historico-dia"]'); await espera(1500);
  const hist = await dialogo(B) || '';
  verifica('histórico do dia mostra alterações e autores (por nome)', /Histórico/.test(hist) && /Luís \(admin\)/.test(hist) && /Ana Colega/.test(hist) && /Enfermaria 3-B com obras/.test(hist));
  await responder(B, true);
  // Relógio atrasado 10 min (A1): a edição mais recente continua a prevalecer
  const D = await pagina('colega-relogio-atrasado', { cfg, desvioRelogio: -10 * 60000 });
  await entrar(D, 'colega@exemplo.pt'); await abrirAreas(D); await espera(1500);
  await preencher(A, 'enf:1C', 2); await espera(2000);
  await preencher(D, 'enf:1C', 8); await espera(3000);
  verifica('relógio atrasado: edição posterior prevalece (relógio lógico)', (await valor(A, 'enf:1C')) === 8 && (await valor(B, 'enf:1C')) === 8);
  // Relógio adiantado 10 min: o servidor recusa e o utilizador é avisado
  const E = await pagina('colega-relogio-adiantado', { cfg, desvioRelogio: 10 * 60000 });
  await entrar(E, 'colega@exemplo.pt'); await abrirAreas(E); await espera(1500);
  await preencher(E, 'enf:2A', 9); await espera(9000);
  verifica('relógio adiantado: escrita recusada e aviso ao utilizador', /relógio|data e a hora/.test(await E.p.evaluate(() => Sync.erro || '')) && (await valor(B, 'enf:2A')) !== 9);
  await D.ctx.close(); await E.ctx.close();
  // Importação de cópia (C1): valores antigos não substituem os atuais
  const dataHoje = await A.p.evaluate(() => estado.data);
  const antigo = Date.now() - 86400000;
  const copia = { app: 'registo-altas-mi', formato: 2, versao: 'teste', dias: [
    { data: dataHoje, enf: { '3C': 99 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, atualizado: new Date(antigo).toISOString(), meta: { ts: { enf_3C: antigo }, por: {} } },
    { data: '2026-01-15', enf: { '2F': 11 }, ret: {}, fda: {}, man: {}, mret: {}, mfda: {}, atualizado: new Date(antigo).toISOString(), meta: { ts: { enf_2F: antigo }, por: {} } },
  ] };
  await defs(A, 'geral');
  await A.p.setInputFiles('[data-ficheiro="backup"]', { name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)) });
  await esperarDialogo(A);
  const txtImp = await dialogo(A) || '';
  verifica('importação compara por campo (1 valor novo, 1 ignorado)', /1 valor mais recente/.test(txtImp) && /1 valor mais antigo/.test(txtImp), txtImp.slice(0, 140));
  if (txtImp) await responder(A, true);
  await espera(3000);
  verifica('importação não substitui valor mais recente', (await valor(B, 'enf:3C', dataHoje)) !== 99);
  await B.p.evaluate(() => Sync.garantirPeriodo('2026-01-01', '2026-01-31')); await espera(1000);
  verifica('valor importado sincronizado (mês antigo obtido a pedido)', (await valor(B, 'enf:2F', '2026-01-15')) === 11);
  // Exportação sem rede: avisa e só gera com confirmação
  await B.p.click('[data-tab="exportar"]'); await espera(500);
  verifica('com rede, período confirmado: sem aviso', (await B.p.evaluate(() => Sync.periodoPorConfirmar(hojeIso(), hojeIso()))) === false);
  await B.ctx.setOffline(true); await espera(500);
  await B.p.evaluate(() => { exportar('csv'); }); await esperarDialogo(B);
  const txtSemRede = await dialogo(B) || '';
  verifica('exportação sem rede pede confirmação', /podem faltar dias/.test(txtSemRede), txtSemRede.slice(0, 120));
  if (txtSemRede) {
    const [dl] = await Promise.all([B.p.waitForEvent('download'), responder(B, true)]);
    verifica('ficheiro gerado sem rede leva o aviso', /Aviso: Ficheiro gerado sem ligação/.test(await readFile(await dl.path(), 'utf8')));
  }
  await B.ctx.setOffline(false); await espera(2500);
  await B.p.click('[data-tab="registo"]');
  // Regressão 60 dias: recarregar com dia sincronizado >60 dias em meta (mas fora de Sync.remoto) não gera erro.
  await B.p.evaluate(() => { localStorage.setItem(Sync.chaveSincTotal(), '1'); });
  await B.p.reload(); await B.p.waitForSelector('.area'); await espera(3500);
  verifica('regressão 60 dias: recarregar não reenvia dias antigos nem mostra erro', (await B.p.evaluate(() => Sync.avisoRecusa)) === '' && (await B.p.evaluate(() => pendentesLocais.size)) === 0);
  // Fila de diálogos concorrentes
  const modalOk = await B.p.evaluate(async () => {
    const p1 = confirmar({ titulo: 'Primeiro', texto: '1', soFechar: true });
    const p2 = confirmar({ titulo: 'Segundo', texto: '2', soFechar: true });
    const t1 = document.getElementById('mTit')?.textContent;
    document.querySelector('#modal [data-r="1"]').click();
    await p1;
    await new Promise(r => setTimeout(r, 50));
    const t2 = document.getElementById('mTit')?.textContent;
    document.querySelector('#modal [data-r="1"]').click();
    await p2;
    return [t1, t2];
  });
  verifica('diálogos concorrentes ficam em fila sem colisão', modalOk[0] === 'Primeiro' && modalOk[1] === 'Segundo', modalOk.join(' -> '));
  // Colega não pode importar
  await defs(B, 'geral');
  await B.p.setInputFiles('[data-ficheiro="backup"]', { name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)) });
  await espera(800);
  verifica('só administradores importam no modo partilhado', /só os administradores/.test(await B.p.textContent('#toast')));
  // Gestão de Áreas pelo administrador (v2.1)
  await defs(A, 'estrutura');
  await A.p.fill('[data-form="add-area"] input[name="nome"]', 'Contingência');
  await A.p.fill('[data-form="add-area"] input[name="id"]', 'E');
  await A.p.click('[data-form="add-area"] button[type="submit"]');
  await espera(1500);
  verifica('admin cria área personalizada E', await A.p.isVisible('[data-area-editar="E"]'));
  await A.p.click('[data-area-editar="E"]');
  await esperarDialogo(A);
  await A.p.fill('#areaNomeNovo', 'Contingência Sul');
  await responder(A, true);
  await espera(1500);
  verifica('admin edita nome da área E', (await A.p.textContent('.lista-areas'))?.includes('Contingência Sul'));
  await A.p.fill('[data-form="add-area"] input[name="nome"]', 'Temporária');
  await A.p.fill('[data-form="add-area"] input[name="id"]', 'TMP');
  await A.p.click('[data-form="add-area"] button[type="submit"]');
  await espera(1500);
  verifica('admin pode remover área vazia TMP', await A.p.isVisible('[data-area-remover="TMP"]'));
  await A.p.click('[data-area-remover="TMP"]');
  await esperarDialogo(A);
  await responder(A, true);
  await espera(1500);
  verifica('área temporária TMP removida', !(await A.p.isVisible('[data-area-editar="TMP"]')));
  await A.p.click('[data-tab="registo"]');
  await A.p.evaluate(() => { estado.areasAbertas.add('E'); render(); });
  verifica('nova área E aparece no Registo', await A.p.isVisible('[data-desenrolar="E"]'));
  await preencher(A, 'obs:E', 'Abertura sazonal');
  await espera(1500);
  verifica('observação na área E guardada', (await valor(A, 'obs:E')) === 'Abertura sazonal');
  await defs(A, 'estrutura');
  await A.p.click('[data-area-toggle="E"]');
  await esperarDialogo(A);
  await responder(A, true);
  await espera(1500);
  verifica('admin arquiva área E preservando histórico', (await A.p.textContent('[data-area-toggle="E"]'))?.trim() === 'Reativar');
  // Estrutura e fecho (v2.1.1): sem rede nada fica em fila; alterações concorrentes não se sobrepõem
  await A.ctx.setOffline(true); await espera(300);
  const semRede = await A.p.evaluate(async () => [await Sync.definirFechoPeriodo('2026-01-31'), document.getElementById('toast').textContent, estadoEstrutura.fechadosAte]);
  verifica('fecho sem rede é recusado com aviso', semRede[0] === false && /ligação à rede/.test(semRede[1]) && semRede[2] === null, semRede[1]);
  await A.ctx.setOffline(false); await espera(1500);
  await A.p.evaluate(() => Sync.alterarLista('admins', 'admin2@exemplo.pt', true)); await espera(1000);
  const F = await pagina('admin2', { cfg }); await entrar(F, 'admin2@exemplo.pt');
  const conc = await Promise.all([
    F.p.evaluate(() => Sync.guardarEstrutura([...ENF_LISTA.map(e => ({ ...e })), { id: 'CONT2', nome: 'Cont 2', area: 'A', ativa: true, opcional: true, ordem: 99 }])),
    A.p.evaluate(() => Sync.definirFechoPeriodo('2026-01-31')),
  ]);
  await espera(2500);
  const fim = X => X.p.evaluate(() => [!!ENF.CONT2, !!AREA_POR_ID.E, estadoEstrutura.fechadosAte].join());
  verifica('fecho e nova enfermaria em simultâneo: ambos se mantêm', conc.every(Boolean) && (await fim(A)) === 'true,true,2026-01-31' && (await fim(F)) === 'true,true,2026-01-31', `${conc} | ${await fim(A)}`);
  const confl = await F.p.evaluate(async () => {
    // Cópia local desatualizada: simula uma alteração de outro administrador ainda não recebida.
    aplicarEstrutura({ areas: AREAS.map(a => ({ ...a })), enfermarias: ENF_LISTA.filter(e => e.id !== 'CONT2').map(e => ({ ...e })) });
    const r = await Sync.guardarEstrutura(ENF_LISTA.map(e => (e.id === '3B' ? { ...e, nome: 'Outro' } : { ...e })));
    return [r, !!ENF.CONT2, ENF['3B'].nome, document.getElementById('toast').textContent];
  });
  verifica('estrutura desatualizada não se sobrepõe à do servidor', confl[0] === false && confl[1] && confl[2] === 'Med. 3-B' && /Outro administrador/.test(confl[3]), confl.join(' | '));
  // Vigência, ordenação, remoção, histórico da administração e cópia completa (v2.2)
  await A.p.evaluate(() => Sync.definirFechoPeriodo(null)); await espera(800);
  const ontem = await A.p.evaluate(() => { const d = somaDias(hojeIso(), -1); editar(d, r => { r.enf['1D'] = 4; }); return d; }); await espera(1500);
  const totais = X => X.p.evaluate(d => [totalArea(dados.get(d), AREA_POR_ID.A), totalArea(dados.get(d), AREA_POR_ID.C), dados.get(d).enf['1D']].join(), ontem);
  const antesMover = await totais(A);
  await defs(A, 'estrutura');
  await A.p.click('[data-enf-editar="1D"]'); await esperarDialogo(A);
  await A.p.selectOption('#enfAreaNovo', 'A'); await responder(A, true); await espera(2000);
  verifica('mover enfermaria a partir de hoje mantém os totais de ontem (nos dois dispositivos)', (await totais(A)) === antesMover && (await totais(B)) === antesMover && (await B.p.evaluate(() => ENF['1D'].area.id)) === 'A', antesMover);
  verifica('a lista mostra a situação anterior', /até .*Área C, ativa/.test(await A.p.textContent('.est-area:has([data-enf-editar="1D"])')));
  await A.p.click('[data-enf-editar="1D"]'); await esperarDialogo(A);
  await A.p.selectOption('#enfAreaNovo', 'C'); await A.p.fill('#enfDesde', ''); await responder(A, true); await espera(2000);
  verifica('sem data, a correção abrange todo o histórico', (await A.p.evaluate(() => !ENF_LISTA.find(e => e.id === '1D').hist)) && (await totais(A)) === antesMover);
  await A.p.click('[data-enf-editar="2A"]'); await esperarDialogo(A); await A.p.fill('#enfLotacao', '20'); await responder(A, true); await espera(1500);
  verifica('lotação da enfermaria guardada e partilhada', (await B.p.evaluate(() => ENF_LISTA.find(e => e.id === '2A').lotacao)) === 20);
  await A.p.click('[data-mover="enf"][data-id="3C"][data-dir="-1"]'); await espera(1500);
  verifica('ordenar enfermarias', (await B.p.evaluate(() => ORDEM_ENF.slice(0, 2).join())) === '3C,3B');
  await A.p.click('[data-mover="enf"][data-id="3C"][data-dir="1"]'); await espera(1500);
  await A.p.click('[data-enf-remover="CONT2"]'); await esperarDialogo(A); await responder(A, true); await espera(1500);
  verifica('remover enfermaria sem valores', (await A.p.evaluate(() => !ENF.CONT2)) && (await B.p.evaluate(() => !ENF.CONT2)));
  await A.p.fill('[data-form="add-enf"] input[name="nome"]', 'Cont 3'); await A.p.click('[data-form="add-enf"] button[type="submit"]'); await espera(1500);
  verifica('enfermaria nova só conta a partir de hoje', await A.p.evaluate(d => !areasEm(d).some(a => a.enf.some(([id]) => id === 'CONT3')) && areasEm(hojeIso()).some(a => a.enf.some(([id]) => id === 'CONT3')), ontem));
  await B.p.evaluate(() => { editar(hojeIso(), r => { r.enf.CONT3 = 2; }); }); await espera(2500);
  verifica('enfermaria com valores não se pode remover', (await A.p.locator('[data-enf-remover="CONT3"]').count()) === 0 && (await A.p.evaluate(() => Sync.temValoresRemotos(['enf_CONT3']))) === true);
  await A.p.click('[data-acao="auditoria"]'); await esperarDialogo(A);
  const aud = (await dialogo(A)) || '';
  verifica('histórico da administração regista estrutura e acessos', /Cont 3 \(CONT3\): criada/.test(aud) && /CONT2\): removida/.test(aud) && /Área C → Área A/.test(aud) && /admin2@exemplo\.pt/.test(aud), aud.slice(0, 120));
  await A.p.screenshot({ path: join(SAIDA, 'auditoria.png') });
  await responder(A, true);
  await defs(A, 'geral');
  const copia22 = JSON.parse(await readFile(await descarregar(A, '[data-acao="backup-exp"]', 'copia22.json'), 'utf8'));
  verifica('cópia de segurança inclui a estrutura', copia22.formato === 3 && copia22.estrutura.enfermarias.some(e => e.id === 'CONT3' && e.hist?.length === 1) && copia22.estrutura.areas.some(a => a.id === 'E'));
  const G = await pagina('restauro');
  await defs(G, 'geral');
  await G.p.setInputFiles('[data-ficheiro="backup"]', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia22)) });
  await esperarDialogo(G); const dEst = await dialogo(G); await responder(G, true);
  await esperarDialogo(G); await responder(G, true); await espera(800);
  verifica('importar numa instalação nova repõe estrutura e valores personalizados', /Cont 3/.test(dEst) && (await G.p.evaluate(() => [dados.get(hojeIso())?.enf.CONT3, inicioDe(ENF_LISTA.find(e => e.id === 'CONT3')) === hojeIso()].join())) === '2,true', dEst);
  await G.ctx.close();
  const H = await pagina('restauro-antigo');
  await defs(H, 'geral');
  const { estrutura: _, ...antiga } = copia22;
  await H.p.setInputFiles('[data-ficheiro="backup"]', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(antiga)) });
  await esperarDialogo(H); const dAnt = await dialogo(H); await responder(H, false);
  verifica('cópia sem estrutura: avisa dos valores não reconhecidos', /não será importado|não serão importados/.test(dAnt) && /CONT3/.test(dAnt), dAnt);
  await H.ctx.close();
  await defs(A, 'estrutura');
  verifica('administrador: quatro separadores nas Definições', (await A.p.locator('[data-aba-def]').count()) === 4 && (await titulosDef(A)) === 'Estrutura do Serviço', await titulosDef(A));
  await A.p.screenshot({ path: join(SAIDA, 'estrutura.png'), fullPage: true });
  // Edição sem rede num dia entretanto fechado (v2.1.1)
  await B.ctx.setOffline(true); await espera(300);
  const diaF = await B.p.evaluate(() => { const d = somaDias(hojeIso(), -3); editar(d, r => { r.enf['3C'] = 5; }); return d; });
  await A.p.evaluate(d => Sync.definirFechoPeriodo(d), diaF);
  await B.ctx.setOffline(false);
  await B.p.waitForFunction(() => Sync.avisoRecusa, null, { timeout: 45000 }).catch(() => {});
  const recusa = await B.p.evaluate(() => Sync.avisoRecusa);
  verifica('recusa em período fechado indica a causa certa', /fechado/.test(recusa) && !/hora do dispositivo/.test(recusa), recusa);
  await A.p.evaluate(() => Sync.definirFechoPeriodo(null)); await espera(1000);
  await B.p.evaluate(() => Sync.sincronizarAgora()); await espera(2500);
  verifica('reaberto o período, a alteração é enviada', (await valor(A, 'enf:3C', diaF)) === 5 && (await B.p.evaluate(() => Sync.avisoRecusa + pendentesLocais.size)) === '0');
  // Troca de conta após sair sem rede (v2.1.1)
  await F.ctx.setOffline(true); await espera(300);
  await F.p.evaluate(() => { editar(hojeIso(), r => { r.enf['1A'] = 4; }); }); await espera(1200);
  await F.p.evaluate(() => Sync.sair(false)); await F.ctx.setOffline(false); await espera(500);
  await entrar(F, 'colega@exemplo.pt');
  await F.p.evaluate(() => { editar(hojeIso(), r => { r.enf['1B'] = 6; }); }); await espera(4000);
  const troca = await F.p.evaluate(() => [Sync.estado, pendentesLocais.size, Sync.pendentesProprios().length].join());
  verifica('troca de conta: a nova conta envia e fica sincronizada', (await valor(A, 'enf:1B')) === 6 && troca === 'sincronizado,1,0', troca);
  await defs(F, 'conta');
  verifica('troca de conta: aviso das alterações da outra conta', (await F.p.locator('[data-pend-outros]').count()) === 1);
  await F.p.evaluate(() => Sync.sair(false)); await entrar(F, 'admin2@exemplo.pt'); await espera(3000);
  verifica('a primeira conta, ao regressar, envia o que tinha pendente', (await valor(A, 'enf:1A')) === 4 && (await F.p.evaluate(() => pendentesLocais.size)) === 0);
  await F.ctx.close();
  await defs(A, 'conta');
  // Conta só de consulta (v2.5)
  await A.p.fill('[data-form="add-leitores"] input[name="nome"]', 'Rita Leitora');
  await A.p.fill('[data-form="add-leitores"] input[name="email"]', 'leitor@exemplo.pt');
  await A.p.click('[data-form="add-leitores"] button[type="submit"]'); await espera(1500);
  const R = await pagina('leitor', { cfg });
  await R.p.evaluate(() => { editar(hojeIso(), r => { r.enf['2F'] = 77; }); }); // valor local, antes de iniciar sessão
  await entrar(R, 'leitor@exemplo.pt'); await espera(3000);
  await R.p.evaluate(() => { AREAS.forEach(a => estado.areasAbertas.add(a.id)); render(); });
  verifica('leitor vê o registo partilhado e o aviso de consulta', (await valor(R, 'enf:1B')) === 6 && (await R.p.isVisible('[data-so-consulta]')) && (await acesso(R)) === 'autorizado');
  verifica('leitor: campos e ações de edição indisponíveis', await R.p.evaluate(() => [...document.querySelectorAll('input[data-campo]')].every(i => i.disabled) && !document.querySelector('[data-acao="sem-altas"],[data-acao="limpar-dia"],[data-area-zero],#diasFalta')));
  const lei = await R.p.evaluate(async () => {
    const antes = JSON.stringify(dados.get(hojeIso()));
    const mud = editar(hojeIso(), r => { r.enf['1B'] = 50; }).length;
    await new Promise(r => setTimeout(r, 1500));
    return [mud, antes === JSON.stringify(dados.get(hojeIso())), Sync.filaEnvio.size, Sync.estado].join();
  });
  verifica('leitor não altera nem envia', lei === '0,true,0,sincronizado' && (await valor(A, 'enf:1B')) === 6 && (await valor(A, 'enf:2F')) !== 77, lei);
  await defs(R, 'conta');
  verifica('leitor: valor local antigo assinalado e não enviado', (await R.p.isVisible('[data-leitor-locais]')) && (await R.p.locator('[data-papel]').count()) === 1 && (await R.p.locator('.admin-acesso').count()) === 0 && (await R.p.locator('[data-aba-def="estrutura"]').count()) === 0);
  await R.p.screenshot({ path: join(SAIDA, 'leitor-definicoes.png'), fullPage: true });
  await R.p.click('[data-acao="sync-repor-servidor"]'); await esperarDialogo(R); await responder(R, true); await espera(1500);
  verifica('leitor repõe os valores do servidor', (await valor(R, 'enf:2F')) !== 77 && (await R.p.evaluate(() => pendentesLocais.size)) === 0);
  await R.p.click('[data-tab="exportar"]');
  verifica('leitor exporta', (await readFile(await descarregar(R, '[data-exportar="csv"]', 'leitor.csv'), 'utf8')).includes('Total do período'));
  await R.p.click('[data-tab="registo"]');
  await A.p.fill('[data-form="add-emails"] input[name="email"]', 'leitor@exemplo.pt');
  await A.p.click('[data-form="add-emails"] button[type="submit"]'); await espera(2000);
  verifica('promoção a utilizador aplica-se com a app aberta', await R.p.evaluate(() => !Sync.leitor && ![...document.querySelectorAll('input[data-campo]')].some(i => i.disabled)) && (await A.p.evaluate(() => JSON.stringify(Sync.config.leitores))) === '[]');
  await R.p.evaluate(() => { editar(hojeIso(), r => { r.enf['1B'] = 8; }); }); await espera(2500);
  verifica('depois de promovido, regista', (await valor(A, 'enf:1B')) === 8);
  await A.p.fill('[data-form="add-leitores"] input[name="email"]', 'leitor@exemplo.pt');
  await A.p.click('[data-form="add-leitores"] button[type="submit"]'); await espera(2000);
  verifica('regresso a consulta aplica-se de imediato', await R.p.evaluate(() => Sync.leitor && !!document.querySelector('[data-so-consulta]')) && (await A.p.evaluate(() => !Sync.config.emails.includes('leitor@exemplo.pt') && Sync.nomes['leitor@exemplo.pt'] === 'Rita Leitora')));
  await R.ctx.close();
  // Cópia automática (v2.5): pasta real do navegador (OPFS) em vez do seletor de pastas
  await defs(A, 'geral');
  verifica('Geral: aspeto, notificações e dados, por esta ordem', (await titulosDef(A)) === 'Aspeto,Notificações,Dados', await titulosDef(A));
  await A.p.evaluate(() => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('copias', { create: true }); render(); });
  await A.p.click('[data-acao="copia-auto-pasta"]');
  await A.p.waitForSelector('[data-copia-auto="ativa"]', { timeout: 15000 }).catch(() => {});
  await A.p.waitForFunction(() => CopiaAuto.ultima > 0, null, { timeout: 15000 }).catch(() => {});
  const lerCopias = () => A.p.evaluate(async () => {
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('copias'); const res = {};
    for await (const [n, h] of d.entries()) res[n] = await (await h.getFile()).text();
    return res;
  });
  const cps = await lerCopias(); const nomeHoje = `copia_auto_registo_altas_${await A.p.evaluate(() => hojeIso())}.json`;
  const cHoje = JSON.parse(cps[nomeHoje] || '{}');
  verifica('cópia automática gravada e completa', Object.keys(cps).join() === nomeHoje && cHoje.formato === 3 && !cHoje.aviso && cHoje.dias.length === (await A.p.evaluate(() => dados.size)), Object.keys(cps).join());
  verifica('uma só cópia por dia', (await A.p.evaluate(() => CopiaAuto.verificar())) === false);
  await A.ctx.setOffline(true); await espera(300);
  const offl = await A.p.evaluate(async () => { localStorage.setItem('copiaAutoUltima', String(Date.now() - 2 * 86400000)); return CopiaAuto.verificar(); });
  await A.ctx.setOffline(false); await espera(1500);
  verifica('sem rede não substitui a cópia por outra incompleta', offl === false && (await lerCopias())[nomeHoje] === cps[nomeHoje]);
  verifica('com rede volta a copiar', (await A.p.evaluate(() => CopiaAuto.verificar())) === true);
  await A.p.screenshot({ path: join(SAIDA, 'copia-auto.png'), fullPage: true });
  await A.p.click('[data-acao="copia-auto-parar"]'); await esperarDialogo(A); await responder(A, true);
  verifica('desativar a cópia automática mantém os ficheiros', (await A.p.isVisible('[data-copia-auto="inativa"]')) && Object.keys(await lerCopias()).length === 1);
  await A.p.click('#btnNuvem');
  verifica('a nuvem do cabeçalho abre Conta e sincronização', await A.p.isVisible('.admin-acesso'));
  // App Check configurado, numa rede que bloqueia o reCAPTCHA (v2.5)
  const K = await pagina('app-check', { cfg, appCheck: 'chave-de-teste' }); await entrar(K, 'admin2@exemplo.pt');
  await K.p.waitForFunction(() => Sync.estado === 'sincronizado', null, { timeout: 30000 }).catch(() => {});
  const ac = await K.p.evaluate(() => [Sync.estado, Sync.appCheck].join());
  verifica('com o reCAPTCHA bloqueado, a app sincroniza e assinala a falha', ac === 'sincronizado,erro', ac);
  await K.ctx.close();
  // Revogação
  await A.p.click('[data-remover="emails"][data-email="colega@exemplo.pt"]'); await responder(A, true); await espera(3000);
  verifica('acesso retirado ao colega', (await acesso(B)) === 'sem-acesso');
  verifica('nome apagado ao retirar o acesso', (await A.p.evaluate(() => Sync.nomes['colega@exemplo.pt'])) === undefined);
  await A.p.screenshot({ path: join(SAIDA, 'partilha-admin.png'), fullPage: true });
}

verifica('sem erros de página nem violações de CSP', erros.length === 0, erros.join(' || '));
await browser.close(); servidor.close();
const falhas = resultados.filter(r => !r[1]);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} verificações cumpridas.`);
process.exit(falhas.length ? 1 : 0);
