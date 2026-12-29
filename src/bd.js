import { registoVazio, valorCampo } from './calculos.js';
import { TODOS_CAMPOS } from './estrutura.js';

export const tsNum = x => typeof x === 'number' ? x : (Date.parse(x) || 0);

let ultimoTsVisto = 0;
export function relogio() { const t = Math.max(Date.now(), ultimoTsVisto + 1); ultimoTsVisto = t; return t; }
export function verTs(t) { if (t > ultimoTsVisto && t <= Date.now() + 10 * 60000) ultimoTsVisto = t; }

/* ---------- Base de dados local (IndexedDB v3) ---------- */
export const BD = {
  db: null,
  abrir() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('registo-altas-mi', 3);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('dias')) db.createObjectStore('dias', { keyPath: 'data' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'data' });
        if (!db.objectStoreNames.contains('pendentes')) db.createObjectStore('pendentes', { keyPath: 'chave' });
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

export const dados = new Map(); // data ISO -> { data, enf, ret, fda, man, mret, mfda, obs, atualizado }
export const meta = new Map(); // data -> { ts: {campo: ms}, por: {campo: e-mail} }
export const pendentesLocais = new Map(); // "${data}|${campo}" -> { chave, data, c, v, ts, por }

export const chavePendente = (data, c) => `${data}|${c}`;

let onErroGravacao = e => { console.error(e); };
export function setErroGravacaoHandler(fn) { onErroGravacao = fn; }
export function erroGravacao(e) { onErroGravacao(e); }

export const canal = 'BroadcastChannel' in window ? new BroadcastChannel('registo-altas-mi') : null;

export function marcarPendente(data, c, v, ts, por) {
  const chave = chavePendente(data, c);
  const item = { chave, data, c, v, ts, por };
  pendentesLocais.set(chave, item);
  if (BD.db) BD.gravar(item, 'pendentes').catch(erroGravacao);
}

export function limparPendentes(itens) {
  for (const it of itens) {
    const chave = chavePendente(it.data, it.c);
    const cur = pendentesLocais.get(chave);
    if (!cur || cur.ts !== it.ts) continue;
    pendentesLocais.delete(chave);
    if (BD.db) BD.apagar(chave, 'pendentes').catch(erroGravacao);
  }
}

export function obterMeta(data) {
  const m = meta.get(data);
  return m ? { ts: { ...m.ts }, por: { ...m.por } } : { ts: {}, por: {} };
}

export function guardarMeta(data, m) {
  meta.set(data, m);
  if (BD.db) BD.gravar({ data, ts: m.ts, por: m.por }, 'meta').then(() => canal?.postMessage({ tipo: 'dia', data })).catch(erroGravacao);
}

export function gravarLocal(rec) {
  if (registoVazio(rec)) {
    dados.delete(rec.data);
    if (BD.db) BD.apagar(rec.data).then(() => canal?.postMessage({ tipo: 'dia', data: rec.data })).catch(erroGravacao);
  } else {
    dados.set(rec.data, rec);
    if (BD.db) BD.gravar(rec).then(() => canal?.postMessage({ tipo: 'dia', data: rec.data })).catch(erroGravacao);
  }
}

// Registos anteriores à versão 1.2: cria metadados a partir da data de atualização do dia.
export function migrarMeta() {
  for (const rec of dados.values()) {
    if (meta.has(rec.data)) continue;
    const ts = tsNum(rec.atualizado) || Date.now();
    const m = { ts: {}, por: {} };
    TODOS_CAMPOS.forEach(c => { if (valorCampo(rec, c) !== null) m.ts[c] = ts; });
    guardarMeta(rec.data, m);
  }
}
