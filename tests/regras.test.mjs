// Testes das regras do Firestore contra o emulador (npm run emuladores; depois npm run test:regras).
// Usa o SDK cliente do Firebase com contas Google simuladas pelo emulador de autenticação.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider, signInAnonymously } from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc,
  collection, addDoc, writeBatch, query, where, deleteField, terminate, serverTimestamp,
} from 'firebase/firestore';

const PROJ = 'demo-altas';
const HOST = '127.0.0.1';
await fetch(`http://${HOST}:9099/emulator/v1/projects/${PROJ}/accounts`, { method: 'DELETE' });
await fetch(`http://${HOST}:8080/emulator/v1/projects/${PROJ}/databases/(default)/documents`, { method: 'DELETE' });

let n = 0;
async function cliente(email, { anonimo = false, verificado = true } = {}) {
  const app = initializeApp({ apiKey: 'demo', projectId: PROJ, authDomain: 'localhost' }, `c${n++}`);
  const auth = getAuth(app); connectAuthEmulator(auth, `http://${HOST}:9099`, { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, HOST, 8080);
  if (anonimo) await signInAnonymously(auth);
  else if (email) await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: verificado, name: email })));
  return { app, db, email };
}
const resultados = [];
async function caso(nome, esperado, fn) {
  let ok;
  try { await fn(); ok = true; } catch (e) { ok = false; if (e.code !== 'permission-denied') { console.error(nome, e); } }
  const passou = ok === esperado;
  resultados.push([nome, passou]);
  console.log(`${passou ? 'OK ' : 'FALHOU'} ${esperado ? 'permitido' : 'recusado '} — ${nome}`);
}
const agora = () => Date.now();
const C = (v, ts, por) => ({ v, ts, por });
// Escrita de um dia como a aplicação a faz: com «alt» = campos alterados (salvo se o teste o fixar).
const comAlt = corpo => ('alt' in corpo ? corpo : { ...corpo, alt: Object.keys(corpo.campos || {}) });
const escrever = (ref, corpo, opc) => (opc ? setDoc(ref, comAlt(corpo), opc) : setDoc(ref, comAlt(corpo)));
const dia = (db, d) => doc(db, 'servicos', 'mi', 'dias', d);
const acesso = db => doc(db, 'servicos', 'mi', 'config', 'acesso');

const adm = await cliente('admin@exemplo.pt');
const col = await cliente('colega@exemplo.pt');
const intr = await cliente('intruso@exemplo.pt');
const anon = await cliente(null, { anonimo: true });
const naoVer = await cliente('naoverificado@exemplo.pt', { verificado: false });

// Configuração do acesso
await caso('anónimo cria configuração', false, () => setDoc(acesso(anon.db), { admins: ['x'], emails: [] }));
await caso('intruso cria configuração com outro administrador', false, () => setDoc(acesso(intr.db), { admins: ['admin@exemplo.pt'], emails: [] }));
await caso('e-mail não verificado cria configuração', false, () => setDoc(acesso(naoVer.db), { admins: ['naoverificado@exemplo.pt'], emails: [] }));
await caso('primeira conta torna-se administradora', true, () => setDoc(acesso(adm.db), { admins: ['admin@exemplo.pt'], emails: [] }));
await caso('intruso lê configuração', false, () => getDoc(acesso(intr.db)));
await caso('intruso acrescenta-se à lista', false, () => updateDoc(acesso(intr.db), { emails: ['intruso@exemplo.pt'] }));
await caso('administrador autoriza colega', true, () => updateDoc(acesso(adm.db), { emails: ['colega@exemplo.pt'] }));
await caso('colega (não administrador) altera lista', false, () => updateDoc(acesso(col.db), { emails: ['colega@exemplo.pt', 'intruso@exemplo.pt'] }));
await caso('administrador deixa lista sem administradores', false, () => updateDoc(acesso(adm.db), { admins: [] }));
await caso('administrador acrescenta campo estranho', false, () => updateDoc(acesso(adm.db), { outro: 1 }));
await caso('administrador apaga configuração', false, () => deleteDoc(acesso(adm.db)));
await caso('colega lê configuração', true, () => getDoc(acesso(col.db)));
// Nomes dos utilizadores (v1.8)
await caso('administrador define nome de colega', true, () => setDoc(acesso(adm.db), { nomes: { 'colega@exemplo.pt': 'Ana Colega' } }, { merge: true }));
await caso('colega define o próprio nome', true, () => setDoc(acesso(col.db), { nomes: { 'colega@exemplo.pt': 'Ana' } }, { merge: true }));
await caso('colega altera o nome de outro', false, () => setDoc(acesso(col.db), { nomes: { 'admin@exemplo.pt': 'X' } }, { merge: true }));
await caso('colega altera o próprio nome e a lista', false, () => setDoc(acesso(col.db), { emails: ['colega@exemplo.pt', 'intruso@exemplo.pt'], nomes: { 'colega@exemplo.pt': 'Ana' } }, { merge: true }));
await caso('colega usa nome com mais de 60 caracteres', false, () => setDoc(acesso(col.db), { nomes: { 'colega@exemplo.pt': 'x'.repeat(61) } }, { merge: true }));
await caso('colega usa nome só com espaços', false, () => setDoc(acesso(col.db), { nomes: { 'colega@exemplo.pt': '   ' } }, { merge: true }));
await caso('colega usa nome numérico', false, () => setDoc(acesso(col.db), { nomes: { 'colega@exemplo.pt': 5 } }, { merge: true }));
await caso('colega retira o próprio nome', true, () => setDoc(acesso(col.db), { nomes: { 'colega@exemplo.pt': deleteField() } }, { merge: true }));
await caso('intruso define o próprio nome', false, () => setDoc(acesso(intr.db), { nomes: { 'intruso@exemplo.pt': 'Intruso' } }, { merge: true }));
await caso('administrador define o próprio nome', true, () => setDoc(acesso(adm.db), { nomes: { 'admin@exemplo.pt': 'Luís' } }, { merge: true }));

// Dias
const D = '2026-12-01';
await caso('colega cria dia válido', true, () => escrever(dia(col.db, D), { data: D, campos: { enf_3B: C(4, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('intruso lê dia', false, () => getDoc(dia(intr.db, D)));
await caso('intruso escreve dia', false, () => escrever(dia(intr.db, D), { data: D, campos: { enf_3C: C(1, agora(), 'intruso@exemplo.pt') } }, { merge: true }));
await caso('anónimo escreve dia', false, () => escrever(dia(anon.db, D), { data: D, campos: {} }, { merge: true }));
await caso('colega lista dias (consulta por data)', true, () => getDocs(query(collection(col.db, 'servicos', 'mi', 'dias'), where('data', '>=', '2026-01-01'))));
await caso('identificador de dia inválido', false, () => escrever(dia(col.db, 'lixo'), { data: 'lixo', campos: {} }));
await caso('data impossível (29 fev não bissexto)', false, () => escrever(dia(col.db, '2026-02-29'), { data: '2026-02-29', campos: {} }));
await caso('data impossível (31 fev)', false, () => escrever(dia(col.db, '2026-02-31'), { data: '2026-02-31', campos: {} }));
await caso('data impossível (31 abr)', false, () => escrever(dia(col.db, '2026-04-31'), { data: '2026-04-31', campos: {} }));
await caso('data bissexta válida (29 fev 2028)', true, () => escrever(dia(col.db, '2028-02-29'), { data: '2028-02-29', campos: { enf_3B: C(1, agora(), 'colega@exemplo.pt') } }));
await caso('data diferente do identificador', false, () => escrever(dia(col.db, '2026-12-02'), { data: '2026-12-03', campos: {} }));
await caso('chave de topo estranha', false, () => escrever(dia(col.db, D), { extra: 1 }, { merge: true }));
await caso('campo desconhecido', false, () => escrever(dia(col.db, D), { campos: { enf_9Z: C(1, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('valor negativo', false, () => escrever(dia(col.db, D), { campos: { enf_3C: C(-1, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('valor acima de 999', false, () => escrever(dia(col.db, D), { campos: { enf_3C: C(1000, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('valor decimal', false, () => escrever(dia(col.db, D), { campos: { enf_3C: C(1.5, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('valor em texto', false, () => escrever(dia(col.db, D), { campos: { enf_3C: C('3', agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('autoria falsa (por ≠ quem escreve)', false, () => escrever(dia(col.db, D), { campos: { enf_3C: C(2, agora(), 'admin@exemplo.pt') } }, { merge: true }));
await caso('marca temporal 10 min no futuro', false, () => escrever(dia(col.db, D), { campos: { enf_3C: C(2, agora() + 600000, 'colega@exemplo.pt') } }, { merge: true }));
await caso('marca temporal 4 min no futuro (tolerância)', true, () => escrever(dia(col.db, D), { campos: { enf_1A: C(2, agora() + 240000, 'colega@exemplo.pt') } }, { merge: true }));
await caso('marca temporal em texto', false, () => escrever(dia(col.db, D), { campos: { enf_3C: C(2, new Date().toISOString(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('marca temporal zero', false, () => escrever(dia(col.db, '2026-12-07'), { data: '2026-12-07', campos: { enf_3C: C(2, 0, 'colega@exemplo.pt') } }));
await caso('marca temporal negativa', false, () => escrever(dia(col.db, '2026-12-07'), { data: '2026-12-07', campos: { enf_3C: C(2, -1000, 'colega@exemplo.pt') } }));
await caso('marca temporal mais antiga do que a existente', false, () => escrever(dia(adm.db, D), { campos: { enf_3B: C(9, agora() - 3600000, 'admin@exemplo.pt') } }, { merge: true }));
await caso('administrador corrige campo do colega (mais recente)', true, () => escrever(dia(adm.db, D), { campos: { enf_3B: C(5, agora() + 1000, 'admin@exemplo.pt') } }, { merge: true }));
await caso('apagar valor com v nulo', true, () => escrever(dia(col.db, D), { campos: { enf_3B: C(null, agora() + 2000, 'colega@exemplo.pt') } }, { merge: true }));
await caso('remover campo do mapa', false, () => updateDoc(dia(col.db, D), { 'campos.enf_3B': deleteField() }));
await caso('apagar documento do dia', false, () => deleteDoc(dia(adm.db, D)));
await caso('substituir dia sem merge (perde campos)', false, () => escrever(dia(col.db, D), { data: D, campos: { enf_3C: C(1, agora() + 3000, 'colega@exemplo.pt') } }));
await caso('«alt» omite um campo alterado (validação contornada)', false, () => escrever(dia(col.db, D), { alt: ['enf_3C'], campos: { enf_3C: C(1, agora() + 3000, 'colega@exemplo.pt'), enf_2B: C(-5, agora() + 3000, 'colega@exemplo.pt') } }, { merge: true }));
await caso('«alt» com campo não alterado', false, () => escrever(dia(col.db, D), { alt: ['enf_3C', 'enf_1A'], campos: { enf_3C: C(1, agora() + 3000, 'colega@exemplo.pt') } }, { merge: true }));
// Observações por área (v1.8)
await caso('observação de área (texto)', true, () => escrever(dia(col.db, D), { campos: { obs_C: C('Obras na 2-A', agora() + 3000, 'colega@exemplo.pt') } }, { merge: true }));
await caso('observação com mais de 200 caracteres', false, () => escrever(dia(col.db, D), { campos: { obs_C: C('x'.repeat(201), agora() + 3100, 'colega@exemplo.pt') } }, { merge: true }));
await caso('observação vazia (usar null)', false, () => escrever(dia(col.db, D), { campos: { obs_C: C('', agora() + 3100, 'colega@exemplo.pt') } }, { merge: true }));
await caso('observação só com espaços', false, () => escrever(dia(col.db, D), { campos: { obs_C: C('   ', agora() + 3100, 'colega@exemplo.pt') } }, { merge: true }));
await caso('observação com valor inteiro', false, () => escrever(dia(col.db, D), { campos: { obs_A: C(42, agora() + 3100, 'colega@exemplo.pt') } }, { merge: true }));
await caso('observação apagada (null)', true, () => escrever(dia(col.db, D), { campos: { obs_C: C(null, agora() + 3200, 'colega@exemplo.pt') } }, { merge: true }));
await caso('observação de área inexistente', false, () => escrever(dia(col.db, D), { campos: { obs_E: C('x', agora() + 3300, 'colega@exemplo.pt') } }, { merge: true }));
await caso('texto num campo numérico', false, () => escrever(dia(col.db, D), { campos: { man_C: C('x', agora() + 3300, 'colega@exemplo.pt') } }, { merge: true }));
await caso('campo com chave a mais', false, () => escrever(dia(col.db, D), { campos: { enf_3C: { v: 1, ts: agora() + 3000, por: 'colega@exemplo.pt', x: 1 } } }, { merge: true }));
{
  // Escritas grandes: até 6 campos por escrita (limite de avaliação das regras); a aplicação divide os envios.
  const todos = [];
  for (const p of ['enf', 'ret', 'fda']) for (const e of ['3B', '3C', '1A', '1B', '1C', '1D', '2A', '2C', 'UCIMI', '2B', '2D', '2F']) todos.push(`${p}_${e}`);
  for (const p of ['man', 'mret', 'mfda']) for (const a of ['A', 'B', 'C', 'D']) todos.push(`${p}_${a}`);
  for (const a of ['A', 'B', 'C', 'D']) todos.push(`obs_${a}`);
  let ts = agora() + 5000;
  const bloco = (lista, v, t) => Object.fromEntries(lista.map(k => [k, C(k.startsWith('obs_') ? `obs ${v}` : v, t, 'colega@exemplo.pt')]));
  await caso('7 campos numa só escrita (acima do limite)', false, () => escrever(dia(col.db, '2026-12-04'), { data: '2026-12-04', campos: bloco(todos.slice(0, 7), 1, ts) }, { merge: true }));
  for (let i = 0; i < 52; i += 6) {
    await caso(`dia novo, campos ${i + 1}–${i + 6} (lote com histórico)`, true, () => {
      const b = writeBatch(col.db);
      const lista = todos.slice(i, i + 6);
      b.set(dia(col.db, '2026-12-05'), comAlt({ data: '2026-12-05', campos: bloco(lista, 1, ts) }), { merge: true });
      for (const k of lista) b.set(doc(collection(col.db, 'servicos', 'mi', 'historico')), { data: '2026-12-05', campo: k, v: k.startsWith('obs_') ? 'obs 1' : 1, ts, por: 'colega@exemplo.pt' });
      return b.commit();
    });
  }
  ts += 10;
  for (let i = 0; i < 52; i += 6) await caso(`reescrita dos campos ${i + 1}–${i + 6}`, true, () => escrever(dia(col.db, '2026-12-05'), { data: '2026-12-05', campos: bloco(todos.slice(i, i + 6), 3, ts) }, { merge: true }));
  await caso('dia com 52 campos: alteração de 1 campo', true, () => escrever(dia(adm.db, '2026-12-05'), { campos: { fda_2F: C(0, ts + 10, 'admin@exemplo.pt') } }, { merge: true }));
  await caso('dia com 52 campos: valor inválido num campo', false, () => escrever(dia(adm.db, '2026-12-05'), { campos: { fda_2F: C(-3, ts + 20, 'admin@exemplo.pt') } }, { merge: true }));
}
// Dia antigo com marcas temporais em texto (formato até à v1.4) pode ser corrigido.
await caso('administrador cria dia no formato antigo? (texto recusado)', false, () => escrever(dia(adm.db, '2026-11-01'), { data: '2026-11-01', campos: { enf_3B: C(1, '2026-11-01T10:00:00Z', 'admin@exemplo.pt') } }));

// Histórico
const H = db => collection(db, 'servicos', 'mi', 'historico');
await caso('colega acrescenta ao histórico', true, () => addDoc(H(col.db), { data: D, campo: 'enf_3B', v: 3, ts: agora(), por: 'colega@exemplo.pt' }));
await caso('histórico com autoria falsa', false, () => addDoc(H(col.db), { data: D, campo: 'enf_3B', v: 3, ts: agora(), por: 'admin@exemplo.pt' }));
await caso('histórico de observação (texto)', true, () => addDoc(H(col.db), { data: D, campo: 'obs_A', v: 'Obras', ts: agora(), por: 'colega@exemplo.pt' }));
await caso('histórico de observação com inteiro', false, () => addDoc(H(col.db), { data: D, campo: 'obs_A', v: 7, ts: agora(), por: 'colega@exemplo.pt' }));
await caso('histórico com marca temporal zero', false, () => addDoc(H(col.db), { data: D, campo: 'enf_3B', v: 1, ts: 0, por: 'colega@exemplo.pt' }));
await caso('histórico com marca temporal negativa', false, () => addDoc(H(col.db), { data: D, campo: 'enf_3B', v: 1, ts: -500, por: 'colega@exemplo.pt' }));
await caso('histórico com texto em campo numérico', false, () => addDoc(H(col.db), { data: D, campo: 'enf_3B', v: 'x', ts: agora(), por: 'colega@exemplo.pt' }));
await caso('histórico com campo desconhecido', false, () => addDoc(H(col.db), { data: D, campo: 'xx', v: 3, ts: agora(), por: 'colega@exemplo.pt' }));
await caso('intruso acrescenta ao histórico', false, () => addDoc(H(intr.db), { data: D, campo: 'enf_3B', v: 3, ts: agora(), por: 'intruso@exemplo.pt' }));
await caso('colega lê histórico do dia', true, () => getDocs(query(H(col.db), where('data', '==', D))));
await caso('intruso lê histórico', false, () => getDocs(query(H(intr.db), where('data', '==', D))));
{
  const s = await getDocs(query(H(col.db), where('data', '==', D)));
  const id = s.docs[0].id;
  await caso('colega altera entrada do histórico', false, () => updateDoc(doc(H(col.db), id), { v: 0 }));
  await caso('administrador apaga entrada do histórico', false, () => deleteDoc(doc(H(adm.db), id)));
}
// Lote atómico (dia + histórico), como faz a aplicação
await caso('lote dia + histórico', true, () => {
  const b = writeBatch(col.db); const ts = agora() + 20000;
  b.set(dia(col.db, '2026-12-06'), comAlt({ data: '2026-12-06', campos: { enf_2F: C(7, ts, 'colega@exemplo.pt') } }), { merge: true });
  b.set(doc(H(col.db)), { data: '2026-12-06', campo: 'enf_2F', v: 7, ts, por: 'colega@exemplo.pt' });
  return b.commit();
});
// Revogação e estrutura dinâmica / fecho de período (v2.0)
const estruturaRef = db => doc(db, 'servicos', 'mi', 'config', 'estrutura');
await caso('colega (não admin) altera estrutura', false, () => setDoc(estruturaRef(col.db), { enfermarias: [], enfIds: ['CONT1'], fechadosAte: null }));
await caso('administrador cria estrutura com enfermaria de contingência', true, () => setDoc(estruturaRef(adm.db), { enfermarias: [{ id: 'CONT1', nome: 'Contingência 1', area: 'A', ativa: true, opcional: true, ordem: 12 }], enfIds: ['CONT1'], fechadosAte: '2026-11-15' }));
await caso('colega lê estrutura', true, () => getDoc(estruturaRef(col.db)));
await caso('colega escreve enfermaria de contingência autorizada', true, () => escrever(dia(col.db, '2026-12-10'), { data: '2026-12-10', campos: { enf_CONT1: C(2, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('colega escreve enfermaria não configurada', false, () => escrever(dia(col.db, '2026-12-10'), { campos: { enf_CONT2: C(2, agora() + 1000, 'colega@exemplo.pt') } }, { merge: true }));
await caso('colega escreve em período fechado', false, () => escrever(dia(col.db, '2026-11-10'), { data: '2026-11-10', campos: { enf_3B: C(1, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('administrador corrige dia em período fechado', true, () => escrever(dia(adm.db, '2026-11-10'), { data: '2026-11-10', campos: { enf_3B: C(1, agora(), 'admin@exemplo.pt') } }, { merge: true }));
await caso('colega altera histórico em período fechado', false, () => addDoc(H(col.db), { data: '2026-11-10', campo: 'enf_3B', v: 1, ts: agora(), por: 'colega@exemplo.pt' }));
// Áreas configuráveis (v2.1)
await caso('administrador guarda estrutura com área personalizada E', true, () => setDoc(estruturaRef(adm.db), {
  areas: [
    { id: 'A', nome: 'Área A', cor: '#0e7490', ativa: true, ordem: 0 },
    { id: 'E', nome: 'Contingência', cor: '#047857', ativa: true, ordem: 1 },
  ],
  areaIds: ['E'],
  enfermarias: [{ id: 'CONT1', nome: 'Contingência 1', area: 'E', ativa: true, opcional: true, ordem: 12 }],
  enfIds: ['CONT1'],
  fechadosAte: '2026-11-15',
}));
await caso('colega escreve total manual e obs em área personalizada E', true, () => escrever(dia(col.db, '2026-12-11'), {
  data: '2026-12-11',
  campos: { man_E: C(4, agora(), 'colega@exemplo.pt'), obs_E: C('Nota contingência', agora(), 'colega@exemplo.pt') },
}, { merge: true }));
await caso('colega escreve em área não configurada Z', false, () => escrever(dia(col.db, '2026-12-11'), {
  campos: { man_Z: C(2, agora() + 1000, 'colega@exemplo.pt') },
}, { merge: true }));
await caso('colega regista obs_E no histórico', true, () => addDoc(H(col.db), { data: '2026-12-11', campo: 'obs_E', v: 'Nota contingência', ts: agora(), por: 'colega@exemplo.pt' }));
await caso('obs_E com mais de 200 caracteres recusada', false, () => addDoc(H(col.db), { data: '2026-12-11', campo: 'obs_E', v: 'x'.repeat(201), ts: agora(), por: 'colega@exemplo.pt' }));
await caso('lote de 6 campos mistos (base + enf extra + área extra)', true, () => {
  const ts = agora() + 5000;
  return escrever(dia(col.db, '2026-12-12'), {
    data: '2026-12-12',
    campos: {
      enf_3B: C(1, ts, 'colega@exemplo.pt'),
      ret_3B: C(0, ts, 'colega@exemplo.pt'),
      fda_3B: C(0, ts, 'colega@exemplo.pt'),
      enf_CONT1: C(2, ts, 'colega@exemplo.pt'),
      man_E: C(2, ts, 'colega@exemplo.pt'),
      obs_E: C('Lote misto ok', ts, 'colega@exemplo.pt'),
    },
  }, { merge: true });
});
// Histórico da administração e estrutura com vigência (v2.2)
const audCol = db => collection(db, 'servicos', 'mi', 'auditoria');
const audId = () => doc(audCol(adm.db)).id;
const entrada = (por, tipo = 'estrutura', extra = {}) => ({ quando: serverTimestamp(), por, tipo, txt: 'Alteração de teste', ...extra });
const estrutura2 = (aud, extra = {}) => ({ esquema: 2, aud, areas: [], areaIds: ['E'], enfermarias: [{ id: 'CONT1', nome: 'Contingência 1', area: 'E', ativa: true, opcional: true, ordem: 12, hist: [{ ate: '2026-11-30', area: 'A', ativa: true, opcional: true }] }], enfIds: ['CONT1'], fechadosAte: null, ...extra });
const gravarE2 = (c, id, { comEntrada = true, tipo = 'estrutura', extra = {} } = {}) => {
  const l = writeBatch(c.db);
  l.set(estruturaRef(c.db), estrutura2(id, extra));
  if (comEntrada) l.set(doc(audCol(c.db), id), entrada(c.email, tipo));
  return l.commit();
};
const id1 = audId();
await caso('estrutura v2.2 sem entrada no histórico da administração', false, () => gravarE2(adm, audId(), { comEntrada: false }));
await caso('estrutura v2.2 com entrada de outro tipo', false, () => gravarE2(adm, audId(), { tipo: 'nome' }));
await caso('colega grava estrutura v2.2', false, () => gravarE2(col, audId()));
await caso('administrador grava estrutura v2.2 com a sua entrada', true, () => gravarE2(adm, id1));
await caso('nova gravação que reutiliza a entrada anterior', false, () => setDoc(estruturaRef(adm.db), estrutura2(id1, { fechadosAte: '2026-11-30' })));
await caso('versão antiga (sem esquema) altera a estrutura v2.2', false, () => setDoc(estruturaRef(adm.db), { enfermarias: [], enfIds: [], fechadosAte: null }));
await caso('segunda gravação v2.2 com nova entrada', true, () => gravarE2(adm, audId()));
await caso('colega escreve em enfermaria personalizada depois da v2.2', true, () => escrever(dia(col.db, '2026-12-13'), { data: '2026-12-13', campos: { enf_CONT1: C(2, agora(), 'colega@exemplo.pt') } }, { merge: true }));
await caso('administrador lê o histórico da administração', true, () => getDocs(audCol(adm.db)));
await caso('colega lê o histórico da administração', false, () => getDocs(audCol(col.db)));
await caso('colega regista mudança do próprio nome', true, () => addDoc(audCol(col.db), entrada('colega@exemplo.pt', 'nome')));
await caso('colega regista entrada de acesso', false, () => addDoc(audCol(col.db), entrada('colega@exemplo.pt', 'acesso')));
await caso('intruso regista entrada', false, () => addDoc(audCol(intr.db), entrada('intruso@exemplo.pt', 'nome')));
await caso('entrada em nome de outro', false, () => addDoc(audCol(adm.db), entrada('colega@exemplo.pt', 'acesso')));
await caso('entrada com data forjada', false, () => addDoc(audCol(adm.db), entrada('admin@exemplo.pt', 'acesso', { quando: new Date('2026-01-01') })));
await caso('entrada com tipo desconhecido', false, () => addDoc(audCol(adm.db), entrada('admin@exemplo.pt', 'outro')));
await caso('entrada demasiado longa', false, () => addDoc(audCol(adm.db), entrada('admin@exemplo.pt', 'acesso', { txt: 'x'.repeat(1501) })));
await caso('administrador altera entrada existente', false, () => updateDoc(doc(audCol(adm.db), id1), { txt: 'outra' }));
await caso('administrador apaga entrada existente', false, () => deleteDoc(doc(audCol(adm.db), id1)));
// Contas só de consulta (v2.5)
const lei = await cliente('leitor@exemplo.pt');
await caso('leitor ainda sem acesso lê dia', false, () => getDoc(dia(lei.db, D)));
await caso('colega acrescenta conta de consulta', false, () => setDoc(acesso(col.db), { leitores: ['leitor@exemplo.pt'] }, { merge: true }));
await caso('lista de consulta que não é lista', false, () => setDoc(acesso(adm.db), { leitores: 'leitor@exemplo.pt' }, { merge: true }));
await caso('administrador acrescenta conta de consulta', true, () => setDoc(acesso(adm.db), { leitores: ['leitor@exemplo.pt'] }, { merge: true }));
await caso('leitor lê configuração', true, () => getDoc(acesso(lei.db)));
await caso('leitor lê estrutura', true, () => getDoc(estruturaRef(lei.db)));
await caso('leitor lê dia', true, () => getDoc(dia(lei.db, D)));
await caso('leitor lista dias', true, () => getDocs(query(collection(lei.db, 'servicos', 'mi', 'dias'), where('data', '>=', '2026-01-01'))));
await caso('leitor lê histórico do dia', true, () => getDocs(query(collection(lei.db, 'servicos', 'mi', 'historico'), where('data', '==', D))));
await caso('leitor cria dia', false, () => escrever(dia(lei.db, '2026-12-14'), { data: '2026-12-14', campos: { enf_3B: C(1, agora(), 'leitor@exemplo.pt') } }, { merge: true }));
await caso('leitor altera dia existente', false, () => escrever(dia(lei.db, D), { campos: { enf_2F: C(1, agora() + 5000, 'leitor@exemplo.pt') } }, { merge: true }));
await caso('leitor escreve no histórico', false, () => addDoc(collection(lei.db, 'servicos', 'mi', 'historico'), { data: D, campo: 'enf_3B', v: 1, ts: agora(), por: 'leitor@exemplo.pt' }));
await caso('leitor promove-se a utilizador', false, () => setDoc(acesso(lei.db), { emails: ['colega@exemplo.pt', 'leitor@exemplo.pt'] }, { merge: true }));
await caso('leitor grava estrutura', false, () => gravarE2(lei, audId()));
await caso('leitor lê o histórico da administração', false, () => getDocs(audCol(lei.db)));
await caso('leitor define o próprio nome', true, () => setDoc(acesso(lei.db), { nomes: { 'leitor@exemplo.pt': 'Rita' } }, { merge: true }));
await caso('leitor define o nome de outro', false, () => setDoc(acesso(lei.db), { nomes: { 'colega@exemplo.pt': 'X' } }, { merge: true }));
await caso('administrador (v2.4, sem «leitores») altera utilizadores', true, () => setDoc(acesso(adm.db), { emails: ['colega@exemplo.pt', 'outro@exemplo.pt'] }, { merge: true }));
await caso('leitor promovido a utilizador escreve dia', true, async () => {
  await setDoc(acesso(adm.db), { emails: ['colega@exemplo.pt', 'leitor@exemplo.pt'], leitores: [] }, { merge: true });
  await escrever(dia(lei.db, '2026-12-14'), { data: '2026-12-14', campos: { enf_3B: C(1, agora(), 'leitor@exemplo.pt') } }, { merge: true });
});

await caso('administrador retira colega', true, () => updateDoc(acesso(adm.db), { emails: [] }));
await caso('colega revogado lê dia', false, () => getDoc(dia(col.db, D)));

for (const c of [adm, col, intr, anon, naoVer, lei]) { await terminate(c.db); await deleteApp(c.app); }
const falhas = resultados.filter(r => !r[1]);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} casos conforme esperado.`);
process.exit(falhas.length ? 1 : 0);
