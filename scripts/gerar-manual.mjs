// Gera o manual do utilizador (docs/Manual_Registo_Altas.pdf) a partir de docs/manual/manual.html.
// 1) Captura os ecrãs da aplicação com dados de demonstração (docs/manual/img/), com os emuladores
//    do Firebase para as vistas partilhadas; 2) imprime a capa e o corpo com o Chromium; 3) junta-os
//    e acrescenta o rodapé numerado (pdf-lib).
// Uso: npm run manual   (ou, sem nova captura de ecrãs: node scripts/gerar-manual.mjs --sem-capturas)
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const DIR = join(RAIZ, 'docs/manual');
const IMG = join(DIR, 'img');
await mkdir(IMG, { recursive: true });
const FONTE_APP = await readFile(join(RAIZ, 'app.js'), 'utf8');
const VERSAO = FONTE_APP.match(/(?:const|var)\s+VERSAO\s*=\s*['"]([^'"]+)['"]/)[1];
const DATA_VERSAO = FONTE_APP.match(/(?:const|var)\s+DATA_VERSAO\s*=\s*['"]([^'"]+)['"]/)[1];
const ANO = DATA_VERSAO.slice(0, 4);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DATA_CAPA = `${MESES[+DATA_VERSAO.slice(5, 7) - 1]} de ${ANO}`;
const COPYRIGHT = `© ${ANO} Luís Santos Pinheiro · versão ${VERSAO} · desenvolvido com Claude Code`;

const TIPOS = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.pdf': 'application/pdf' };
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
const BASE = `http://localhost:${servidor.address().port}/`;
const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/opt/pw-browsers/chromium'].find(existsSync);
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const espera = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 1. Capturas de ecrã ---------- */
async function capturas() {
  const PROJ = 'demo-altas';
  const emu = await fetch('http://127.0.0.1:8080/').then(() => true).catch(() => false);
  if (!emu) throw new Error('Emuladores do Firebase não encontrados: use «npm run manual».');
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJ}/accounts`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJ}/databases/(default)/documents`, { method: 'DELETE' });
  const cfg = { apiKey: 'demo-key', authDomain: `${PROJ}.firebaseapp.com`, projectId: PROJ, appId: '1:1:web:1' };
  async function pagina(largura = 390, altura = 844) {
    const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2, isMobile: largura < 600, hasTouch: largura < 600, locale: 'pt-PT', serviceWorkers: 'block' });
    await ctx.route('**/firebase-config.js', r => r.fulfill({ body: `window.FIREBASE_CONFIG=${JSON.stringify(cfg)};`, contentType: 'application/javascript' }));
    // O botão «Instalar» não aparece na app instalada: oculta-se nas capturas.
    await ctx.addInitScript(() => { const s = document.createElement('style'); s.textContent = '#btnInstalar{display:none!important}#toast{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s)); });
    const p = await ctx.newPage();
    await p.goto(`${BASE}?emulador=1`);
    await p.waitForSelector('.area');
    return { ctx, p };
  }
  const entrar = async (p, email) => { await p.waitForFunction(() => window.__entrarTeste); await p.evaluate(e => window.__entrarTeste(e), email); await espera(2500); };

  const A = await pagina();
  await entrar(A.p, 'luis@exemplo.pt');
  await A.p.evaluate(async () => {
    await Sync.fb.setDoc(Sync.refConfig(), { admins: ['luis@exemplo.pt'], emails: [] });
    await Sync.fb.setDoc(Sync.refConfig(), { admins: ['luis@exemplo.pt'], emails: ['ana.colega@exemplo.pt', 'rui.interno@exemplo.pt', 'marta.enf@exemplo.pt'], nomes: { 'luis@exemplo.pt': 'Luís Pinheiro', 'ana.colega@exemplo.pt': 'Ana Colega', 'rui.interno@exemplo.pt': 'Rui Interno' } });
  });
  await espera(2500);
  // Dados de demonstração: 24 dias anteriores completos (exceto alguns incompletos) e hoje parcial.
  await A.p.evaluate(() => {
    const h = hojeIso();
    for (let i = 1; i <= 24; i++) {
      editar(somaDias(h, -i), r => {
        ORDEM_ENF.forEach((id, k) => { if (i % 6 === 0 && k > 8) return; r.enf[id] = (i * 3 + k * 2) % 5; r.ret[id] = (i + k) % 3 === 0 ? 1 : 0; r.fda[id] = (i + k) % 4 === 0 ? 1 : 0; });
        if (i === 2) r.obs.C = 'UCIMI encerrada à tarde para desinfeção';
        if (i === 4) r.obs.A = 'Med. 3-B com 4 camas bloqueadas (obras)';
      }, true);
    }
    editar(h, r => { ['3B', '3C', '1A', '1B', '1C', '1D', '2A', '2C', 'UCIMI'].forEach((id, k) => { r.enf[id] = (k * 3) % 5; r.ret[id] = k % 3 === 0 ? 1 : 0; r.fda[id] = k % 4 === 0 ? 1 : 0; }); r.obs.C = 'Duas altas adiadas para amanhã (transporte)'; }, true);
    Sync.enviarAgora();
  });
  await espera(4000);
  const corte = async (sel, nome, opc = {}) => { await A.p.locator(sel).first().screenshot({ path: join(IMG, nome), ...opc }); };
  const ecran = async (nome, p = A.p) => { await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: join(IMG, nome) }); };

  // Registo: ecrã inicial
  await A.p.evaluate(() => { estado.tab = 'registo'; render(false); });
  await ecran('registo.png');
  await corte('.topo', 'cabecalho.png');
  // Área C expandida com observação
  await A.p.evaluate(() => { estado.areasAbertas.clear(); estado.areasAbertas.add('C'); render(); });
  await corte('section.area >> nth=2', 'area.png');
  // Total manual na Área A e ações do dia
  await A.p.evaluate(() => { estado.areasAbertas.clear(); estado.areasAbertas.add('A'); render(); });
  await A.p.check('input[data-manual-toggle="A"]', { force: true });
  await A.p.fill('input[data-campo="man:A"]', '3'); await A.p.evaluate(() => document.activeElement.blur());
  await corte('section.area >> nth=0', 'manual.png');
  await A.p.evaluate(() => { editar(estado.data, r => { delete r.man.A; }, true); estado.manualAberto.clear(); estado.areasAbertas.clear(); render(); });
  await corte('.acoes-dia', 'acoes.png');
  // Totais: dia, semana e mês
  await A.p.evaluate(() => { estado.tab = 'totais'; estado.vistaTotais = 'semana'; estado.data = somaDias(hojeIso(), -1); render(false); });
  await ecran('totais-semana.png');
  await A.p.evaluate(() => { estado.vistaTotais = 'mes'; render(false); });
  await ecran('totais-mes.png');
  await A.p.evaluate(() => { estado.data = hojeIso(); estado.tab = 'exportar'; render(false); });
  await ecran('exportar.png');
  await corte('.botoes-exp', 'exportar-botoes.png');
  // Histórico do dia (com alterações de outro utilizador)
  const B = await pagina();
  await entrar(B.p, 'ana.colega@exemplo.pt');
  await espera(2000);
  await B.p.evaluate(() => { estado.tab = 'registo'; AREAS.forEach(a => estado.areasAbertas.add(a.id)); render(); });
  await B.p.fill('input[data-campo="enf:2B"]', '3'); await B.p.evaluate(() => document.activeElement.blur());
  await B.p.fill('input[data-campo="enf:2D"]', '1'); await B.p.evaluate(() => document.activeElement.blur());
  await espera(3000);
  await A.p.evaluate(() => { estado.tab = 'registo'; render(false); });
  await A.p.click('[data-acao="historico-dia"]'); await espera(2000);
  await A.p.locator('#modal').screenshot({ path: join(IMG, 'historico.png') });
  await A.p.click('#modal [data-r="1"]');
  // Definições: conta e gestão de acessos (administrador)
  await A.p.evaluate(() => { ['emails', 'leitores', 'admins'].forEach(d => estado.dobrasAbertas.add(d)); estado.tab = 'definicoes'; estado.abaDef = 'conta'; render(false); });
  await corte('.admin-acesso', 'acessos.png', { style: '.topo, .topo ~ nav, nav { visibility: hidden !important; } .admin-acesso { padding: 0 10px; }' });
  await B.p.evaluate(() => { estado.tab = 'definicoes'; estado.abaDef = 'conta'; render(false); });
  await B.p.locator('#seccaoSync + .cartao').screenshot({ path: join(IMG, 'conta.png') });
  // Capa: ecrã do registo para a moldura de telemóvel
  await A.p.evaluate(() => { estado.tab = 'registo'; estado.areasAbertas.clear(); render(false); });
  await ecran('capa.png');
  // Antes de iniciar sessão
  const C = await pagina();
  await C.p.evaluate(() => { estado.tab = 'definicoes'; estado.abaDef = 'conta'; render(false); });
  await espera(1000);
  await C.p.locator('#seccaoSync + .cartao').screenshot({ path: join(IMG, 'entrar.png') });
  for (const X of [A, B, C]) await X.ctx.close();
}

/* ---------- 2. Impressão e montagem ---------- */
async function imprimir() {
  const html = (await readFile(join(DIR, 'manual.html'), 'utf8')).replaceAll('{{VERSAO}}', VERSAO).replaceAll('{{DATA}}', DATA_CAPA).replaceAll('{{COPYRIGHT}}', COPYRIGHT);
  const tmp = join(DIR, '.manual-tmp.html');
  await writeFile(tmp, html);
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(`${BASE}docs/manual/.manual-tmp.html`);
  await p.evaluate(() => document.fonts.ready);
  await espera(500);
  const capa = await p.pdf({ format: 'A4', printBackground: true, pageRanges: '1', preferCSSPageSize: true });
  const corpo = await p.pdf({ format: 'A4', printBackground: true, pageRanges: '2-', preferCSSPageSize: true });
  await ctx.close();
  const final = await PDFDocument.create();
  for (const b of [capa, corpo]) {
    const d = await PDFDocument.load(b);
    (await final.copyPages(d, d.getPageIndices())).forEach(pg => final.addPage(pg));
  }
  const fonte = await final.embedFont(StandardFonts.Helvetica);
  const n = final.getPageCount();
  final.getPages().forEach((pg, i) => {
    if (i === 0) return;
    const { width } = pg.getSize();
    const cor = rgb(0.45, 0.5, 0.52);
    const t1 = 'Registo de Altas · Manual do utilizador';
    const t2 = COPYRIGHT;
    const t3 = `${i + 1}/${n}`;
    pg.drawText(t1, { x: 48, y: 26, size: 7.5, font: fonte, color: cor });
    pg.drawText(t2, { x: (width - fonte.widthOfTextAtSize(t2, 7.5)) / 2 + 30, y: 26, size: 7.5, font: fonte, color: cor });
    pg.drawText(t3, { x: width - 48 - fonte.widthOfTextAtSize(t3, 7.5), y: 26, size: 7.5, font: fonte, color: cor });
  });
  final.setTitle(`Registo de Altas — Manual do utilizador (versão ${VERSAO})`);
  final.setAuthor('Luís Santos Pinheiro');
  final.setLanguage('pt-PT');
  final.setProducer('Registo de Altas');
  final.setCreator('scripts/gerar-manual.mjs');
  await writeFile(join(RAIZ, 'docs/Manual_Registo_Altas.pdf'), await final.save());
  console.log(`Manual gerado: docs/Manual_Registo_Altas.pdf (${n} páginas, versão ${VERSAO}).`);
}

try {
  if (!process.argv.includes('--sem-capturas')) await capturas();
  await imprimir();
} finally {
  await browser.close(); servidor.close();
}
