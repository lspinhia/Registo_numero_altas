// Aplica o tema antes de desenhar a página (evita o «piscar» ao abrir) e sempre que a preferência muda (app.js).
// Ficheiro separado (e não código embutido no HTML) para cumprir a política de segurança de conteúdos.
(function () {
  // Cor da barra do sistema em cada paleta: [claro e intermédio, escuro].
  var BARRA = {
    petroleo: ['#0b4f5c', '#0b2a31'], cinzento: ['#2f343b', '#26282b'], marinho: ['#1b3768', '#14264a'],
    verde: ['#194a30', '#123523'], ameixa: ['#532659', '#3b1b40'], castanho: ['#583a20', '#3f2a17'],
  };
  window.aplicarTemaPagina = function () {
    var t = localStorage.getItem('tema') || 'auto';
    if (t !== 'claro' && t !== 'intermedio' && t !== 'escuro') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
    var paleta = localStorage.getItem('paleta');
    if (!Object.prototype.hasOwnProperty.call(BARRA, paleta)) paleta = 'petroleo';
    document.documentElement.setAttribute('data-tema', t);
    document.documentElement.setAttribute('data-paleta', paleta);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', BARRA[paleta][t === 'escuro' ? 1 : 0]);
    return t;
  };
  window.aplicarTemaPagina();
})();
