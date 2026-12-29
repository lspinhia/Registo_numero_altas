import { esc, fmtNum, rotuloCampo } from './calculos.js';
import { fmtCurta } from './datas.js';
import { estado, toast } from './estado.js';

let hooks = {
  disponivel: () => false,
  nomeDe: e => e,
  plataforma: () => ({ so: 'outro', nav: 'outro' }),
  instalada: () => false,
  render: () => {},
  renderRemoto: () => {},
};
export function configurarNotificacoes(h) { hooks = { ...hooks, ...h }; }

export const Notificacoes = {
  recentes: [], // alterações recebidas nesta sessão (mais recentes primeiro)
  get app() { return localStorage.getItem('notifApp') !== '0'; },
  get sistema() { return localStorage.getItem('notifSistema') === '1' && 'Notification' in window && Notification.permission === 'granted'; },
  suportaSistema() { return 'Notification' in window && 'serviceWorker' in navigator; },
  tipo(a) { return a.anterior === null || a.anterior === undefined ? 'acrescentou' : a.v === null ? 'removeu' : 'alterou'; },
  descrever(a) {
    const t = this.tipo(a);
    return t === 'acrescentou' ? `${rotuloCampo(a.c)}: ${fmtNum(a.v)}`
      : t === 'removeu' ? `${rotuloCampo(a.c)}: ${fmtNum(a.anterior)} removido`
      : `${rotuloCampo(a.c)}: ${fmtNum(a.anterior)} → ${fmtNum(a.v)}`;
  },
  resumo(lista) {
    const autores = [...new Set(lista.map(a => a.por))];
    const dias = [...new Set(lista.map(a => a.data))].sort();
    const quem = autores.length === 1 ? hooks.nomeDe(autores[0]) : `${autores.length} utilizadores`;
    const onde = dias.length === 1 ? `o dia ${fmtCurta(dias[0])}` : `${dias.length} dias`;
    return { titulo: `${quem} atualizou ${onde}`, corpo: lista.slice(0, 4).map(a => this.descrever(a)).join('\n') + (lista.length > 4 ? `\n(e mais ${lista.length - 4})` : ''), dias };
  },
  registar(lista) {
    const momento = Date.now();
    lista.forEach(a => this.recentes.unshift({ ...a, recebido: momento }));
    this.recentes.length = Math.min(this.recentes.length, 50);
    const r = this.resumo(lista);
    if (document.visibilityState === 'visible') {
      if (this.app && !lista.avisoProprio) toast(`${r.titulo}: ${r.corpo.split('\n')[0]}${lista.length > 1 ? ` (+${lista.length - 1})` : ''}`, 5000);
    } else if (this.sistema) {
      this.mostrarSistema(r);
    }
    if (estado.tab === 'definicoes') hooks.renderRemoto();
  },
  async mostrarSistema(r) {
    const opcoes = { body: r.corpo, tag: `altas-${r.dias[0]}`, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', data: { dia: r.dias[0] } };
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.showNotification(r.titulo, opcoes);
      else new Notification(r.titulo, opcoes);
    } catch (e) { console.warn('Notificação não mostrada', e); }
  },
  async ativarSistema(ligar) {
    if (!ligar) { localStorage.setItem('notifSistema', '0'); hooks.render(); return; }
    if (!this.suportaSistema()) { toast('Este navegador não permite notificações do sistema'); hooks.render(); return; }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission().catch(() => 'denied');
    if (perm === 'granted') { localStorage.setItem('notifSistema', '1'); toast('Notificações do sistema ativadas'); }
    else { localStorage.setItem('notifSistema', '0'); toast('O navegador recusou as notificações. Pode autorizá-las nas definições do navegador para este endereço.', 6000); }
    hooks.render();
  },
};

export function blocoNotificacoes() {
  if (!hooks.disponivel()) return '';
  const n = Notificacoes;
  const plat = hooks.plataforma();
  const negadas = 'Notification' in window && Notification.permission === 'denied';
  const notaIos = plat.so === 'ios' && !hooks.instalada() ? '<p class="info">No iPhone e no iPad, as notificações do sistema só estão disponíveis com a aplicação instalada no ecrã principal (iOS 16.4 ou posterior).</p>' : '';
  const lista = n.recentes.slice(0, 15).map(a => `<li><span class="notif-quando">${new Date(a.recebido).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</span> <b>${esc(hooks.nomeDe(a.por))}</b> ${n.tipo(a)} ${esc(fmtCurta(a.data))} · ${esc(n.descrever(a))}</li>`).join('');
  return `<h2 class="tit-seccao">Notificações</h2>
    <section class="cartao">
      <label class="interruptor"><input type="checkbox" data-notif="app" ${n.app ? 'checked' : ''}><span class="pista"></span><span>Avisar na aplicação quando outro utilizador acrescenta, altera ou remove valores</span></label>
      ${n.suportaSistema() ? `<label class="interruptor" style="margin-top:10px"><input type="checkbox" data-notif="sistema" ${n.sistema ? 'checked' : ''}><span class="pista"></span><span>Notificações do sistema com a aplicação em segundo plano</span></label>` : ''}
      <p class="info">Os avisos surgem enquanto a aplicação estiver aberta (incluindo noutra janela ou separador, com as notificações do sistema ativas). Com a aplicação fechada não há avisos; as alterações aparecem ao reabri-la.${negadas ? ' <b>O navegador bloqueou as notificações deste endereço</b>: autorize-as nas definições do navegador.' : ''}</p>
      ${notaIos}
      <details class="notif-lista"><summary>Alterações recebidas nesta sessão (${n.recentes.length})</summary>
        ${lista ? `<ul>${lista}</ul>` : '<p class="info">Ainda não chegaram alterações de outros utilizadores desde que abriu a aplicação.</p>'}
      </details>
    </section>`;
}
