/* ---------- Datas ---------- */
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const DIAS_ABREV = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
export const INICIAIS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
export const MAX_DIAS_PERIODO = 5 * 366;

export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const deIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const hojeIso = () => iso(new Date());
export const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const fmtCurta = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
export const fmtLonga = s => { const d = deIso(s); return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
export const diaSemana = s => DIAS_SEMANA[deIso(s).getDay()];
export const diaAbrev = s => DIAS_ABREV[deIso(s).getDay()];
export const nomeMes = (ano, mes) => `${MESES[mes]} de ${ano}`;
export const ultimoDiaMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();
export const maiusc = t => t.charAt(0).toUpperCase() + t.slice(1);
export const utcMs = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const periodoValido = f => (utcMs(f.ate) - utcMs(f.de)) / 86400000 < MAX_DIAS_PERIODO;

// Semana ISO 8601: de segunda-feira a domingo; a semana 1 é a que contém a primeira quinta-feira do ano.
export const inicioSemana = s => somaDias(s, -((deIso(s).getDay() + 6) % 7));
export function semanaIso(s) {
  const qui = deIso(somaDias(inicioSemana(s), 3));
  const ano = qui.getFullYear();
  const n = Math.round((qui - new Date(ano, 0, 1)) / 86400000) / 7;
  return { ano, n: Math.floor(n) + 1 };
}
export function rotuloSemana(s) {
  const de = inicioSemana(s), ate = somaDias(de, 6);
  const d1 = deIso(de), d2 = deIso(ate);
  const intervalo = d1.getMonth() === d2.getMonth()
    ? `${d1.getDate()} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}`
    : d1.getFullYear() === d2.getFullYear()
      ? `${d1.getDate()} de ${MESES[d1.getMonth()]} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}`
      : `${d1.getDate()} de ${MESES[d1.getMonth()]} de ${d1.getFullYear()} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}`;
  const w = semanaIso(s);
  return { de, ate, titulo: `Semana ${w.n} de ${w.ano}`, intervalo };
}

export function lerDataTexto(t) {
  t = (t || '').trim();
  let y, m, d;
  let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (r) { [y, m, d] = [+r[1], +r[2], +r[3]]; }
  else {
    r = t.match(/^(\d{1,2})[\/\-. ](\d{1,2})(?:[\/\-. ](\d{2}|\d{4}))?$/);
    if (r) { d = +r[1]; m = +r[2]; y = r[3] ? +r[3] : new Date().getFullYear(); if (y < 100) y += 2000; }
    else {
      r = t.match(/^(\d{2})(\d{2})(\d{4})$/); // 12122026
      if (!r) return null;
      d = +r[1]; m = +r[2]; y = +r[3];
    }
  }
  if (y < 2000 || y > 2099) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return iso(dt);
}

/* ---------- Feriados nacionais (Código do Trabalho, art. 234.º) e municipal de Lisboa ---------- */
export function pascoa(ano) { // algoritmo de Meeus/Jones/Butcher
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${ano}-${pad(Math.floor(n / 31))}-${pad((n % 31) + 1)}`;
}
const FERIADOS_FIXOS = {
  '01-01': 'Ano Novo', '04-25': 'Dia da Liberdade', '05-01': 'Dia do Trabalhador', '06-10': 'Dia de Portugal',
  '06-13': 'Santo António (feriado municipal de Lisboa)',
  '08-15': 'Assunção de Nossa Senhora', '10-05': 'Implantação da República', '11-01': 'Todos os Santos',
  '12-01': 'Restauração da Independência', '12-08': 'Imaculada Conceição', '12-25': 'Natal',
};
const cacheFeriados = new Map();
// Nome do feriado nessa data, ou null.
export function feriado(s) {
  const ano = Number(s.slice(0, 4));
  if (!cacheFeriados.has(ano)) {
    const p = pascoa(ano);
    cacheFeriados.set(ano, { [somaDias(p, -2)]: 'Sexta-feira Santa', [p]: 'Páscoa', [somaDias(p, 60)]: 'Corpo de Deus' });
  }
  return FERIADOS_FIXOS[s.slice(5)] || cacheFeriados.get(ano)[s] || null;
}
export const ehFimSemana = s => [0, 6].includes(deIso(s).getDay());

export function rotuloRelativo(s) {
  const h = hojeIso();
  if (s === h) return 'Hoje';
  if (s === somaDias(h, -1)) return 'Ontem';
  if (s === somaDias(h, 1)) return 'Amanhã';
  if (s > h) return 'Data futura';
  return '';
}
