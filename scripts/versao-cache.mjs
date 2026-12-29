// Atualiza o nome da cache do service worker (sw.js) com a versão da aplicação e uma impressão
// digital (SHA-256) dos ficheiros em cache. Assim, qualquer alteração a um ficheiro cria uma cache
// nova e chega aos dispositivos, mesmo que a versão não tenha sido alterada. Uso: npm run versao
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const raiz = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', raiz), 'utf8');
const lista = JSON.parse(sw.match(/const FICHEIROS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
const versao = readFileSync(new URL('app.js', raiz), 'utf8').match(/(?:const|var)\s+VERSAO\s*=\s*['"]([^'"]+)['"]/)[1];
const h = createHash('sha256');
for (const f of lista) {
  if (f === './') continue;
  let b = readFileSync(new URL(f, raiz));
  if (!/\.png$/i.test(f)) b = Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'));
  h.update(f); h.update(b);
}
const nome = `registo-altas-v${versao}-${h.digest('hex').slice(0, 10)}`;
writeFileSync(new URL('sw.js', raiz), sw.replace(/const CACHE = '[^']*';/, `const CACHE = '${nome}';`));
console.log(`sw.js: CACHE = ${nome}`);
