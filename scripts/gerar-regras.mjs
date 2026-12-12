// Gera firestore.rules a partir da estrutura de áreas/enfermarias (node scripts/gerar-regras.mjs).
import { writeFileSync } from 'node:fs';

const ENF = ['3B', '3C', '1A', '1B', '1C', '1D', '2A', '2C', 'UCIMI', '2B', '2D', '2F'];
const AREAS = ['A', 'B', 'C', 'D'];
const CAMPOS = [
  ...['enf', 'ret', 'fda'].flatMap(p => ENF.map(e => `${p}_${e}`)),
  ...['man', 'mret', 'mfda'].flatMap(p => AREAS.map(a => `${p}_${a}`)),
];
const MAX_CAMPOS = 6; // tem de coincidir com MAX_CAMPOS_ENVIO em app.js
const lista = CAMPOS.map(c => `'${c}'`).join(', ');
// As regras não têm ciclos: a aplicação indica em «alt» a lista dos campos alterados em cada escrita
// (no máximo MAX_CAMPOS), as regras confirmam que coincide com os campos de facto alterados e validam
// cada posição da lista com uma chamada explícita.
const chamadas = Array.from({ length: MAX_CAMPOS }, (_, i) => `(l.size() <= ${i} || campoOk(n, o, l[${i}], lim, em))`).join('\n        && ');
const regras = `rules_version = '2';
// Regras de segurança do Firestore para o Registo de Altas (registo partilhado do Serviço), v1.5.
// FICHEIRO GERADO por scripts/gerar-regras.mjs: altere o gerador e volte a executá-lo.
//
// • Só contas Google com e-mail verificado e incluídas em servicos/mi/config/acesso
//   (listas «emails» e «admins») podem ler e escrever; só os administradores alteram as listas.
// • Enquanto a configuração não existir, a primeira conta que a criar fica como administradora.
// • Cada dia é servicos/mi/dias/{AAAA-MM-DD} = { data, alt, campos: { <campo>: { v, ts, por } } },
//   em que «alt» lista os campos alterados na última escrita (no máximo ${MAX_CAMPOS}).
//   Em cada campo alterado: v nulo ou inteiro 0–999; ts inteiro (ms), posterior ao anterior e
//   não mais de 5 minutos adiantado em relação ao servidor; por = e-mail de quem escreve.
//   Não é possível remover campos nem apagar dias (apagar um valor = v nulo).
// • servicos/mi/historico: registo de alterações, só de acrescento.
service cloud.firestore {
  match /databases/{database}/documents {
    function verificado() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.firebase.sign_in_provider == 'google.com';
    }
    function email() { return request.auth.token.email.lower(); }
    function acesso() {
      return get(/databases/$(database)/documents/servicos/mi/config/acesso).data;
    }
    function admin() { return verificado() && email() in acesso().admins; }
    function autorizado() {
      return verificado() && (email() in acesso().emails || email() in acesso().admins);
    }
    function campos() { return [${lista}]; }
    function dataValida(d) { return d is string && d.matches('^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'); }
    function valorOk(v) { return v == null || (v is int && v >= 0 && v <= 999); }

    // Alteração válida do campo k: novo mapa n face ao mapa antigo o (escrita de forma compacta,
    // por causa do limite de expressões avaliadas em cada pedido).
    function campoOk(n, o, k, lim, em) {
      let f = n[k];
      let p = o.get(k, null);
      return f.size() == 3 && f.keys().hasAll(['v', 'ts', 'por'])
        && (f.v == null || (f.v is int && f.v >= 0 && f.v <= 999))
        && f.ts is int && f.ts <= lim
        && (p == null || !(p.ts is int) || f.ts > p.ts)
        && f.por == em;
    }
    function camposOk(n, o, l, lim, em) {
      return ${chamadas};
    }
    function diaOk(dia, novo, antigo) {
      let l = novo.alt;
      return dataValida(dia)
        && novo.keys().hasOnly(['data', 'campos', 'alt'])
        && novo.data == dia
        && novo.campos.keys().hasOnly(campos())
        && novo.campos.keys().hasAll(antigo.keys())
        && l is list && l.size() <= ${MAX_CAMPOS}
        && l.toSet() == novo.campos.diff(antigo).affectedKeys()
        && camposOk(novo.campos, antigo, l, request.time.toMillis() + 300000, email());
    }

    match /servicos/mi/config/acesso {
      allow get: if verificado() && (resource == null || autorizado());
      allow create: if verificado()
        && request.resource.data.keys().hasOnly(['admins', 'emails'])
        && request.resource.data.admins == [email()]
        && request.resource.data.emails == [];
      allow update: if admin()
        && request.resource.data.keys().hasOnly(['admins', 'emails'])
        && request.resource.data.admins is list
        && request.resource.data.admins.size() > 0 && request.resource.data.admins.size() <= 20
        && request.resource.data.emails is list && request.resource.data.emails.size() <= 300;
      allow delete: if false;
    }

    match /servicos/mi/dias/{dia} {
      allow read: if autorizado();
      allow create, update: if autorizado()
        && diaOk(dia, request.resource.data, resource == null ? {} : resource.data.get('campos', {}));
      allow delete: if false;
    }

    match /servicos/mi/historico/{id} {
      allow read: if autorizado();
      allow create: if autorizado()
        && request.resource.data.keys().hasOnly(['data', 'campo', 'v', 'ts', 'por'])
        && request.resource.data.keys().hasAll(['data', 'campo', 'v', 'ts', 'por'])
        && dataValida(request.resource.data.data)
        && request.resource.data.campo in campos()
        && valorOk(request.resource.data.v)
        && request.resource.data.ts is int
        && request.resource.data.ts <= request.time.toMillis() + 300000
        && request.resource.data.por == email();
      allow update, delete: if false;
    }
  }
}
`;
writeFileSync(new URL('../firestore.rules', import.meta.url), regras);
console.log(`firestore.rules gerado (${CAMPOS.length} campos).`);
