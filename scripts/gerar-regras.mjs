// Gera firestore.rules a partir da estrutura de áreas/enfermarias (node scripts/gerar-regras.mjs).
import { writeFileSync } from 'node:fs';

const ENF = ['3B', '3C', '1A', '1B', '1C', '1D', '2A', '2C', 'UCIMI', '2B', '2D', '2F'];
const AREAS = ['A', 'B', 'C', 'D'];
const CAMPOS = [
  ...['enf', 'ret', 'fda'].flatMap(p => ENF.map(e => `${p}_${e}`)),
  ...['man', 'mret', 'mfda'].flatMap(p => AREAS.map(a => `${p}_${a}`)),
  ...AREAS.map(a => `obs_${a}`),
];
const MAX_OBS = 200; // tem de coincidir com MAX_OBS em app.js
const MAX_NOME = 60; // tem de coincidir com MAX_NOME em app.js
const MAX_CAMPOS = 6; // tem de coincidir com MAX_CAMPOS_ENVIO em app.js
const lista = CAMPOS.map(c => `'${c}'`).join(', ');
// As regras não têm ciclos: a aplicação indica em «alt» a lista dos campos alterados em cada escrita
// (no máximo MAX_CAMPOS), as regras confirmam que coincide com os campos de facto alterados e validam
// cada posição da lista com uma chamada explícita.
const chamadas = Array.from({ length: MAX_CAMPOS }, (_, i) => `(l.size() <= ${i} || campoOk(n, o, l[${i}], lim, em, enfExtras, areaExtras))`).join('\n        && ');
const regras = `rules_version = '2';
// Registo de Altas - regras v2.5 (ficheiro gerado por scripts/gerar-regras.mjs; ver README).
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
    // Contas que registam e contas so de consulta (leitores: veem e exportam, mas nao alteram o registo).
    function editor() {
      return verificado() && (email() in acesso().emails || email() in acesso().admins);
    }
    function autorizado() {
      return editor() || (verificado() && email() in acesso().get('leitores', []));
    }
    function estruturaData() {
      let ref = /databases/$(database)/documents/servicos/mi/config/estrutura;
      return exists(ref) ? get(ref).data : {};
    }
    function campoBase(k) {
      return k.matches('^((enf|ret|fda)_(3[BC]|1[ABCD]|2[ABCDF]|UCIMI)|(man|mret|mfda|obs)_[A-D])$');
    }
    function campoValido(k, enfExtras, areaExtras) {
      return campoBase(k)
        || (enfExtras.size() > 0 && k.matches('^(enf|ret|fda)_[A-Z0-9]{1,12}$') && k.split('_')[1] in enfExtras)
        || (areaExtras.size() > 0 && k.matches('^(man|mret|mfda|obs)_[A-Z0-9]{1,12}$') && k.split('_')[1] in areaExtras);
    }
    function diaAberto(dia, est) {
      let fecho = est.get('fechadosAte', '');
      return !(fecho is string) || fecho == '' || dia > fecho;
    }
    function dataValida(d) {
      return d is string
        && d.matches('^20[0-9]{2}-(((0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01]))|((0[469]|11)-(0[1-9]|[12][0-9]|30))|(02-(0[1-9]|[12][0-9])))$')
        && !d.matches('^20([02468][1235679]|[13579][01345789])-02-29$');
    }
    function valorOk(k, v) {
      return v == null
        || (k.matches('^obs_[A-Z0-9]{1,12}$')
          ? (v is string && v.trim().size() > 0 && v.size() <= ${MAX_OBS})
          : (v is int && v >= 0 && v <= 999));
    }
    function nomeOk(v) { return v is string && v.trim().size() > 0 && v.size() <= ${MAX_NOME}; }
    function nomesAntes() { return resource.data.get('nomes', {}); }
    function nomesDepois() { return request.resource.data.get('nomes', {}); }

    function campoOk(n, o, k, lim, em, enfExtras, areaExtras) {
      let f = n[k];
      let p = o.get(k, null);
      return campoValido(k, enfExtras, areaExtras)
        && f.size() == 3 && f.keys().hasAll(['v', 'ts', 'por'])
        && valorOk(k, f.v)
        && f.ts is int && f.ts > 0 && f.ts <= lim
        && (p == null || !(p.ts is int) || f.ts > p.ts)
        && f.por == em;
    }
    function camposOk(n, o, l, lim, em, enfExtras, areaExtras) {
      return ${chamadas};
    }
    function diaOk(dia, novo, antigo) {
      let est = estruturaData();
      let l = novo.alt;
      return (diaAberto(dia, est) || admin())
        && dataValida(dia)
        && novo.keys().hasOnly(['data', 'campos', 'alt'])
        && novo.data == dia
        && novo.campos.keys().hasAll(antigo.keys())
        && l is list && l.size() <= ${MAX_CAMPOS}
        && l.toSet() == novo.campos.diff(antigo).affectedKeys()
        && camposOk(novo.campos, antigo, l, request.time.toMillis() + 300000, email(), est.get('enfIds', []), est.get('areaIds', []));
    }
    function histOk(h) {
      let est = estruturaData();
      return h.keys().hasOnly(['data', 'campo', 'v', 'ts', 'por'])
        && h.keys().hasAll(['data', 'campo', 'v', 'ts', 'por'])
        && dataValida(h.data)
        && valorOk(h.campo, h.v)
        && h.ts is int
        && h.ts > 0
        && h.ts <= request.time.toMillis() + 300000
        && h.por == email()
        && (diaAberto(h.data, est) || admin())
        && campoValido(h.campo, est.get('enfIds', []), est.get('areaIds', []));
    }

    match /servicos/mi/config/acesso {
      allow get: if verificado() && (resource == null || autorizado());
      allow create: if verificado()
        && request.resource.data.keys().hasOnly(['admins', 'emails', 'nomes'])
        && request.resource.data.admins == [email()]
        && request.resource.data.emails == []
        && nomesDepois().keys().hasOnly([email()])
        && (nomesDepois().size() == 0 || nomeOk(nomesDepois()[email()]));
      allow update: if admin()
        && request.resource.data.keys().hasOnly(['admins', 'emails', 'leitores', 'nomes'])
        && request.resource.data.get('leitores', []) is list && request.resource.data.get('leitores', []).size() <= 300
        && request.resource.data.admins is list
        && request.resource.data.admins.size() > 0 && request.resource.data.admins.size() <= 20
        && request.resource.data.emails is list && request.resource.data.emails.size() <= 300
        && nomesDepois() is map && nomesDepois().size() <= 620;
      allow update: if autorizado()
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['nomes'])
        && nomesDepois() is map
        && nomesDepois().diff(nomesAntes()).affectedKeys().hasOnly([email()])
        && (!(email() in nomesDepois()) || nomeOk(nomesDepois()[email()]));
      allow delete: if false;
    }

    // Depois da primeira gravacao pela v2.2 (esquema 2, com datas de vigencia), as versoes anteriores deixam de
    // poder alterar a estrutura, e cada alteracao tem de ser acompanhada da sua entrada em 'auditoria'.
    function esquemaOk(n) {
      let ant = resource == null ? {} : resource.data;
      return n.get('esquema', 1) == 2
        ? n.aud is string && n.aud.matches('^[A-Za-z0-9]{20}$') && n.aud != ant.get('aud', '')
          && !exists(/databases/$(database)/documents/servicos/mi/auditoria/$(n.aud))
          && getAfter(/databases/$(database)/documents/servicos/mi/auditoria/$(n.aud)).data.tipo == 'estrutura'
        : !('esquema' in ant) && !('esquema' in n) && !('aud' in n);
    }

    match /servicos/mi/config/estrutura {
      allow get: if autorizado();
      allow create, update: if admin()
        && esquemaOk(request.resource.data)
        && request.resource.data.keys().hasOnly(['areas', 'areaIds', 'enfermarias', 'enfIds', 'fechadosAte', 'esquema', 'aud'])
        && request.resource.data.get('areas', []) is list
        && request.resource.data.get('areas', []).size() <= 16
        && request.resource.data.get('areaIds', []) is list
        && request.resource.data.get('areaIds', []).size() <= 16
        && request.resource.data.get('enfermarias', []) is list
        && request.resource.data.get('enfermarias', []).size() <= 40
        && request.resource.data.get('enfIds', []) is list
        && request.resource.data.get('enfIds', []).size() <= 40
        && (request.resource.data.get('fechadosAte', null) == null || dataValida(request.resource.data.get('fechadosAte', '')));
      allow delete: if false;
    }

    match /servicos/mi/dias/{dia} {
      allow read: if autorizado();
      allow create, update: if editor()
        && diaOk(dia, request.resource.data, resource == null ? {} : resource.data.get('campos', {}));
      allow delete: if false;
    }

    // Historico da administracao: estrutura, fecho de periodo, acessos e nomes. So se acrescenta.
    match /servicos/mi/auditoria/{id} {
      allow read: if admin();
      allow create: if autorizado()
        && request.resource.data.keys().hasOnly(['quando', 'por', 'tipo', 'txt'])
        && request.resource.data.quando == request.time
        && request.resource.data.por == email()
        && (request.resource.data.tipo == 'nome' || (request.resource.data.tipo in ['estrutura', 'acesso'] && admin()))
        && request.resource.data.txt is string && request.resource.data.txt.size() > 0 && request.resource.data.txt.size() <= 1500;
      allow update, delete: if false;
    }

    match /servicos/mi/historico/{id} {
      allow read: if autorizado();
      allow create: if editor() && histOk(request.resource.data);
      allow update, delete: if false;
    }
  }
}
`;
// A consola do Firebase já recusou regras com caracteres acentuados («unknown error»).
if (/[^\x00-\x7F]/.test(regras)) throw new Error('As regras só podem conter caracteres ASCII');
writeFileSync(new URL('../firestore.rules', import.meta.url), regras);
console.log(`firestore.rules gerado (${CAMPOS.length} campos).`);
