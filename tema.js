// Aplica o tema antes de desenhar a página (evita o «piscar» ao abrir).
// Ficheiro separado (e não código embutido no HTML) para cumprir a política de segurança de conteúdos.
(function () {
  var t = localStorage.getItem('tema') || 'auto';
  var escuro = t === 'escuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-tema', escuro ? 'escuro' : 'claro');
  document.documentElement.setAttribute('data-paleta', localStorage.getItem('paleta') || 'petroleo');
})();
