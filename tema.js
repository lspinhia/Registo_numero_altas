// Aplica o tema antes de desenhar a página (evita o «piscar» ao abrir).
// Ficheiro separado (e não código embutido no HTML) para cumprir a política de segurança de conteúdos.
(function () {
  var t = localStorage.getItem('tema') || 'auto';
  var escuro = t === 'escuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  var paleta = localStorage.getItem('paleta') || 'petroleo';
  document.documentElement.setAttribute('data-tema', escuro ? 'escuro' : 'claro');
  document.documentElement.setAttribute('data-paleta', paleta);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', paleta === 'cinzento' ? (escuro ? '#26282b' : '#2f343b') : (escuro ? '#0b2a31' : '#0b4f5c'));
  }
})();
