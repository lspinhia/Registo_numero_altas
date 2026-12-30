import { VERSAO, COPYRIGHT } from '../versao.js';
import {
  AREAS, AREA_BASE_IDS, CORES_AREA, ENF_LISTA, MAX_NOME, estadoEstrutura,
  AREA_POR_ID, ENF_BASE_IDS, estiloCorArea, areasAtivas, temValorArea, temValorEnf, textoVigencia, areasDaEnf,
} from '../estrutura.js';
import { esc, limparNome, pl } from '../calculos.js';
import { dados, pendentesLocais } from '../bd.js';
import { estado, getHoje } from '../estado.js';
import { Sync } from '../sync.js';
import { blocoNotificacoes } from '../notificacoes.js';
import { CopiaAuto, MAX_COPIAS_DIARIAS } from '../copia-auto.js';

export const ROTULOS_SYNC = {
  'desligado': ['Sem sessão iniciada', 'off'],
  'a-ligar': ['A ligar…', 'pend'],
  'sincronizado': ['Sincronizado', 'ok'],
  'pendente': ['A enviar alterações…', 'pend'],
  'sem-rede': ['Sem rede · as alterações serão enviadas quando houver ligação', 'off'],
  'erro': ['Erro de sincronização', 'erro'],
  'sem-acesso': ['Conta sem acesso', 'erro'],
};

export function chaveEstadoSync() {
  if (!Sync.user) return 'desligado';
  if (Sync.acesso === 'sem-acesso' || Sync.acesso === 'sem-config') return 'sem-acesso';
  return Sync.estado;
}

export const preferenciaTema = () => localStorage.getItem('tema') || 'auto';
// [identificador (data-paleta, em app.css e tema.js), nome, amostra]
export const PALETAS = [
  ['petroleo', 'Azul petróleo', '#12808f'], ['cinzento', 'Cinzento', '#6b7280'], ['marinho', 'Azul-marinho', '#3b66b0'],
  ['verde', 'Verde-floresta', '#2f8058'], ['ameixa', 'Ameixa', '#8d4c96'], ['castanho', 'Castanho', '#946639'],
];
export const preferenciaPaleta = () => localStorage.getItem('paleta') || 'petroleo';

export const instalada = () => matchMedia('(display-mode: standalone)').matches
  || matchMedia('(display-mode: window-controls-overlay)').matches
  || navigator.standalone === true;

export function plataforma() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const nav = /Edg|EdgiOS|EdgA/.test(ua) ? 'edge' : /CriOS|Chrome|Chromium/.test(ua) ? 'chrome' : /FxiOS|Firefox/.test(ua) ? 'firefox' : /Safari/.test(ua) ? 'safari' : 'outro';
  const so = ios ? 'ios' : /Android/.test(ua) ? 'android' : /Macintosh|Mac OS X/.test(ua) ? 'macos' : /Windows/.test(ua) ? 'windows' : 'outro';
  return { so, nav };
}

export function passosInstalacao() {
  const { so, nav } = plataforma();
  const T = t => `<span class="tecla">${t}</span>`;
  if (so === 'ios') return {
    titulo: 'iPhone / iPad',
    passos: nav === 'safari' || nav === 'outro'
      ? [`Toque em ${T('Partilhar')} (o quadrado com a seta, na barra do Safari).`, `Escolha ${T('Adicionar ao ecrã principal')} e confirme em ${T('Adicionar')}.`, 'Abra a app a partir do ícone «Altas MI».']
      : [`Toque em ${T('Partilhar')} (na barra de endereço ou no menu ⋯ do navegador).`, `Escolha ${T('Adicionar ao ecrã principal')}. Se a opção não aparecer, abra este endereço no Safari.`, 'Abra a app a partir do ícone «Altas MI».'],
  };
  if (so === 'android') return {
    titulo: 'Android',
    passos: nav === 'firefox'
      ? [`No menu ${T('⋮')}, escolha ${T('Instalar')} ou ${T('Adicionar ao ecrã principal')}.`]
      : [`Toque em ${T('Instalar')} no cabeçalho da app ou, no menu ${T('⋮')} do Chrome, em ${T('Instalar aplicação')} / ${T('Adicionar ao ecrã principal')}.`, 'Abra a app a partir do ícone «Altas MI».'],
  };
  if (so === 'macos' && nav === 'safari') return {
    titulo: 'Mac (Safari)',
    passos: [`No menu ${T('Ficheiro')}, escolha ${T('Adicionar à Dock…')} (macOS Sonoma 14 ou posterior).`, 'A app passa a abrir a partir da Dock e do Launchpad, numa janela própria.'],
  };
  if (nav === 'firefox') return {
    titulo: so === 'macos' ? 'Mac (Firefox)' : 'Computador (Firefox)',
    passos: ['O Firefox para computador pode não permitir instalar aplicações web.', `Abra este endereço no ${so === 'macos' ? 'Safari, Chrome ou Edge' : 'Chrome ou Edge'} e siga as instruções que aí surgem. Pode também usar a app no Firefox, sem a instalar.`],
  };
  return {
    titulo: so === 'macos' ? 'Mac (Chrome / Edge)' : so === 'windows' ? 'Windows (Chrome / Edge)' : 'Computador',
    passos: [`Clique em ${T('Instalar')} no cabeçalho da app ou no ícone de instalação à direita da barra de endereço.`, `Em alternativa, no menu do navegador: ${nav === 'edge' ? `${T('Aplicações')} → ${T('Instalar este site como uma aplicação')}` : `${T('Transmitir, guardar e partilhar')} → ${T('Instalar página como app')}`}.`, `A app abre numa janela própria e fica disponível no menu ${so === 'macos' ? 'Aplicações / Launchpad' : 'Iniciar'}.`],
  };
}

let getPedidoInstalacao = () => null;
export function configurarVistaDefinicoes({ pedidoInstalacao }) { getPedidoInstalacao = pedidoInstalacao; }

// Secção colapsável; o estado (aberta ou recolhida) mantém-se quando a página é redesenhada.
const dobra = (id, titulo, n, corpo, classe = '') => `<details class="dobra ${classe}" data-dobra="${id}" ${estado.dobrasAbertas.has(id) ? 'open' : ''}>
    <summary><h3>${titulo}</h3><span class="dobra-n">${n}</span></summary>${corpo}</details>`;

function listaEmails(lista, rotulo) {
  const itens = Sync.config?.[lista] || [];
  return dobra(lista, rotulo, itens.length, `
    ${itens.length ? `<ul>${itens.map(e => {
      const nome = limparNome(Sync.nomes[String(e).toLowerCase()]);
      return `<li><span class="ua"><span class="ua-nome ${nome ? '' : 'sem'}">${nome ? esc(nome) : 'Sem nome'}</span><span class="ua-email">${esc(e)}</span></span>
        <span class="ua-acoes"><button class="link" data-editar-nome="${esc(e)}" aria-label="Alterar o nome de ${esc(e)}">Nome</button>${lista === 'admins' && itens.length === 1 ? '' : `<button class="link perigo-link" data-remover="${lista}" data-email="${esc(e)}" aria-label="Retirar ${esc(e)}">Retirar</button>`}</span></li>`;
    }).join('')}</ul>` : '<p class="info">Nenhum.</p>'}
    <form class="linha-add" data-form="add-${lista}" autocomplete="off">
      <input type="text" name="nome" maxlength="${MAX_NOME}" placeholder="Nome (p. ex. Dr. Luís Pinheiro)" aria-label="Nome do utilizador a adicionar">
      <input type="email" name="email" placeholder="nome@gmail.com" required aria-label="E-mail a adicionar">
      <button class="btn sec pequeno" type="submit">Adicionar</button>
    </form>`, 'lista-acesso');
}

function blocoSincronizacao() {
  if (!Sync.disponivel) return '';
  const [rot, cls] = ROTULOS_SYNC[chaveEstadoSync()];
  const erro = Sync.erro ? `<div class="aviso">${esc(Sync.erro)}</div>` : '';
  const quem = Sync.user ? `<p class="info" style="margin-top:0">Sessão iniciada como <b>${esc(Sync.nomeProprio || 'utilizador')}</b>${Sync.nomeProprio !== Sync.email ? ` (${esc(Sync.email)})` : ''}.${Sync.acesso === 'autorizado' ? ` <button class="link" data-editar-nome="${esc(Sync.email)}">Alterar o meu nome</button>` : ''}</p>` : '';
  const sair = '<div class="botoes-linha"><button class="btn sec" data-acao="sync-sair">Terminar sessão</button></div>';
  let corpo;
  if (!Sync.pronto) corpo = '<p class="info">A preparar a sincronização…</p>';
  else if (!Sync.user) {
    corpo = `<p class="info" style="margin-top:0">Inicie sessão com uma conta Google autorizada para partilhar o registo do Serviço com os restantes utilizadores e aceder-lhe a partir de qualquer dispositivo. Sem sessão, os dados ficam apenas neste dispositivo.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-google">Entrar com Google</button></div>`;
  } else if (Sync.acesso === 'desconhecido') {
    corpo = `${quem}<p class="info">A verificar o acesso…</p>${erro}`;
  } else if (Sync.acesso === 'sem-config') {
    corpo = `${quem}<p class="info">O acesso partilhado ainda não foi configurado. Se é o responsável pelo registo, torne-se administrador: poderá depois autorizar as contas Google dos restantes utilizadores.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-admin">Tornar-me administrador</button></div>${sair}`;
  } else if (Sync.acesso === 'sem-acesso') {
    corpo = `${quem}<div class="aviso">Esta conta não está autorizada a aceder ao registo partilhado. Peça ao administrador que adicione o e-mail ${esc(Sync.email)}.</div>
      <div class="botoes-linha"><button class="btn" data-acao="sync-verificar">Verificar novamente</button></div>${sair}`;
  } else {
    const nProprios = Sync.pendentesProprios().length;
    const nPend = Sync.porEnviar();
    const nOutros = pendentesLocais.size - nProprios;
    const botoesDiag = Sync.leitor
      ? (nProprios ? '<div class="botoes-linha"><button class="btn perigo pequeno" data-acao="sync-repor-servidor">Repor valores do servidor</button></div>' : '')
      : (nPend || Sync.falhasDia.size)
      ? `<div class="botoes-linha">${nPend ? `<button class="btn sec pequeno" data-acao="sync-agora">Sincronizar agora (${nPend})</button>` : ''}${Sync.falhasDia.size ? '<button class="btn perigo pequeno" data-acao="sync-repor-servidor">Repor valores do servidor</button>' : ''}</div>`
      : '';
    const notaPend = (Sync.leitor && nProprios ? `<p class="info" data-leitor-locais>⚠ Este dispositivo tem ${pl(nProprios, 'valor introduzido', 'valores introduzidos')} que não ${nProprios === 1 ? 'está' : 'estão'} no registo partilhado. Uma conta de consulta não ${nProprios === 1 ? 'o' : 'os'} pode enviar.</p>` : '') + (nPend ? `<p class="info">${pl(nPend, 'alteração pendente', 'alterações pendentes')} de envio neste dispositivo.</p>` : '')
      + (nOutros ? `<p class="info" data-pend-outros>⚠ Neste dispositivo há ${pl(nOutros, 'alteração', 'alterações')} de outra conta por enviar, ainda não ${nOutros === 1 ? 'partilhada' : 'partilhadas'}. ${nOutros === 1 ? 'Será enviada' : 'Serão enviadas'} quando essa conta voltar a iniciar sessão aqui.</p>` : '');
    corpo = `${quem}${Sync.leitor ? '<p class="info" data-papel><b>Conta só de consulta:</b> pode ver e exportar, mas não alterar o registo.</p>' : ''}<p class="info">O registo é partilhado pelas contas autorizadas. Em cada enfermaria e em cada total de área prevalece a edição mais recente.</p>
      <p class="estado-sync ${cls}"><i></i><span id="estadoSync">${rot}</span>${Sync.ultimaSinc ? ` <small>· ${Sync.ultimaSinc.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</small>` : ''}</p>
      ${notaPend}${erro}${botoesDiag}${sair}`;
    if (Sync.admin) {
      corpo += `<div class="admin-acesso"><h3 class="tit" style="margin-top:14px">Gestão de acessos</h3>
        <p class="info" style="margin-top:0">Apenas as contas destas listas têm acesso ao registo. As de consulta podem ver e exportar, mas não alterar; para mudar o papel de uma conta, adicione-a à outra lista. Os administradores podem também gerir as listas e os nomes. Cada utilizador pode alterar o próprio nome.</p>
        ${listaEmails('emails', 'Utilizadores autorizados')}
        ${listaEmails('leitores', 'Só consulta')}
        ${listaEmails('admins', 'Administradores')}
        <p class="info" data-appcheck>Firebase App Check: ${{ ok: 'ativo neste dispositivo', erro: '⚠ configurado, mas a verificação falhou neste dispositivo', 'a-verificar': 'a verificar…' }[Sync.appCheck] || 'por configurar'}.</p></div>`;
    }
  }
  return `<h2 class="tit-seccao" id="seccaoSync">Conta e sincronização</h2><section class="cartao">${corpo}</section>`;
}

const botoesMover = (tipo, x, i, n) => ['cima', 'baixo'].map((dir, k) => {
  const limite = k ? i === n - 1 : i === 0;
  return `<button type="button" class="link btn-mover" data-mover="${tipo}" data-id="${esc(x.id)}" data-dir="${k ? 1 : -1}" aria-label="Mover ${esc(x.nome)} para ${dir}" title="Mover para ${dir}" ${limite ? 'disabled' : ''}>${k ? '↓' : '↑'}</button>`;
}).join('');
const notaVigencia = x => {
  const t = textoVigencia(x, id => AREA_POR_ID[id]?.nome || id);
  return t ? `<small class="vigencia">${esc(t)}</small>` : '';
};
const campoDesde = rot => `<label class="campo campo-desde">Em funcionamento desde<input type="date" name="desde" value="${getHoje()}" max="${getHoje()}" aria-label="${rot} em funcionamento desde"></label>`;

function blocoEstrutura() {
  if (!Sync.ativo || !Sync.admin) return '';
  const nAtivas = areasAtivas().length;
  const listaAreas = AREAS.map((a, i) => {
    const nEnf = ENF_LISTA.filter(e => e.area === a.id && e.ativa).length;
    const totalEnf = ENF_LISTA.filter(e => areasDaEnf(e).has(a.id)).length;
    const podeRemover = !AREA_BASE_IDS.has(a.id) && totalEnf === 0 && ![...dados.values()].some(r => temValorArea(r, a));
    const podeArquivar = !(a.ativa && nAtivas <= 1);
    return `<li class="enf-item${a.ativa ? '' : ' enf-arq'}">
      <span class="area-item-rot"><i class="ponto-area" style="background:${a.cor}"></i><b>${esc(a.nome)}</b> <small class="ua-email">(${esc(a.id)} · ${pl(nEnf, 'enf.', 'enf.')})</small>${a.ativa ? '' : ' <span class="badge-arq">arquivada</span>'}${notaVigencia(a)}</span>
      <span class="ua-acoes">
        ${botoesMover('area', a, i, AREAS.length)}
        <button type="button" class="link" data-area-editar="${esc(a.id)}">Editar</button>
        ${podeArquivar ? `<button type="button" class="link${a.ativa ? ' perigo-link' : ''}" data-area-toggle="${esc(a.id)}">${a.ativa ? 'Arquivar' : 'Reativar'}</button>` : ''}
        ${podeRemover ? `<button type="button" class="link perigo-link" data-area-remover="${esc(a.id)}">Remover</button>` : ''}
      </span>
    </li>`;
  }).join('');
  const porArea = AREAS.filter(a => a.ativa || ENF_LISTA.some(e => e.area === a.id)).map(a => {
    const itens = ENF_LISTA.filter(e => e.area === a.id);
    return `<div class="est-area" style="${estiloCorArea(a)}">
      <h3>${esc(a.nome)}${a.ativa ? '' : ' <span class="badge-arq">arquivada</span>'}</h3>
      ${itens.length ? `<ul class="lista-enf">${itens.map((e, i) => `<li class="enf-item${e.ativa ? '' : ' enf-arq'}">
        <span><b>${esc(e.nome)}</b> <small class="ua-email">(${esc(e.id)})</small>${e.opcional ? ' <span class="badge-opt">opcional</span>' : ''}${e.ativa ? '' : ' <span class="badge-arq">arquivada</span>'}${notaVigencia(e)}</span>
        <span class="ua-acoes">
          ${botoesMover('enf', e, i, itens.length)}
          <button type="button" class="link" data-enf-editar="${esc(e.id)}">Editar</button>
          <button type="button" class="link${e.ativa ? ' perigo-link' : ''}" data-enf-toggle="${esc(e.id)}">${e.ativa ? 'Arquivar' : 'Reativar'}</button>
          ${!ENF_BASE_IDS.has(e.id) && ![...dados.values()].some(r => temValorEnf(r, e.id)) ? `<button type="button" class="link perigo-link" data-enf-remover="${esc(e.id)}">Remover</button>` : ''}
        </span>
      </li>`).join('')}</ul>` : '<p class="info" style="margin:2px 0 6px">Sem enfermarias nesta área.</p>'}
    </div>`;
  }).join('');
  const optsAreas = areasAtivas().map(a => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join('');
  return `<h2 class="tit-seccao">Estrutura do Serviço</h2>
    <section class="cartao">
      <p class="info" style="margin-top:0">Crie, edite, ordene, arquive ou remova áreas e enfermarias (por exemplo, contingências). Mudar uma enfermaria de área, arquivá-la ou torná-la facultativa vale a partir da data que indicar: os dias anteriores mantêm os totais e a completude que tinham. Só pode remover o que foi criado por si e não tem valores registados.</p>
      ${dobra('areas', 'Áreas', nAtivas, `<ul class="lista-enf lista-areas">${listaAreas}</ul>
      <form class="form-enf form-area" data-form="add-area" autocomplete="off">
        <input type="text" name="nome" maxlength="32" placeholder="Nome (ex.: Contingência)" required aria-label="Nome da nova área">
        <input type="text" name="id" maxlength="12" placeholder="Código (opcional, ex.: E)" aria-label="Código da nova área">
        <select name="cor" aria-label="Cor da nova área">
          ${CORES_AREA.map(c => `<option value="${c.cor}">${c.nome}</option>`).join('')}
        </select>
        ${campoDesde('Nova área')}
        <button type="submit" class="btn sec pequeno">Adicionar área</button>
      </form>`)}
      ${dobra('enfermarias', 'Enfermarias', ENF_LISTA.filter(e => e.ativa).length, `${porArea}
      <form class="form-enf" data-form="add-enf" autocomplete="off">
        <input type="text" name="nome" maxlength="32" placeholder="Nome (ex.: Contingência 1)" required aria-label="Nome da nova enfermaria">
        <input type="text" name="id" maxlength="12" placeholder="Código (opcional, ex.: CONT1)" aria-label="Código da nova enfermaria">
        <select name="area" aria-label="Área">
          ${optsAreas}
        </select>
        ${campoDesde('Nova enfermaria')}
        <label class="interruptor"><input type="checkbox" name="opcional"><span class="pista"></span><span>Facultativa (não afeta a completude)</span></label>
        <button type="submit" class="btn sec pequeno">Adicionar enfermaria</button>
      </form>`)}
      <div class="fecho-periodo">
        <h3 class="tit" style="margin:14px 0 6px">Fecho de período</h3>
        <p class="info" style="margin-top:0">Bloqueia a edição de registos até à data selecionada (inclusive) para utilizadores não administradores. Deixe vazio para manter todos os dias abertos.</p>
        <form class="linha-add" data-form="fecho-periodo">
          <input type="date" name="fechadosAte" value="${estadoEstrutura.fechadosAte || ''}" aria-label="Fechar registos até à data">
          <button type="submit" class="btn sec pequeno">Guardar</button>
          ${estadoEstrutura.fechadosAte ? '<button type="button" class="link perigo-link" data-acao="limpar-fecho">Reabrir</button>' : ''}
        </form>
      </div>
      <h3 class="tit" style="margin:14px 0 6px">Histórico da administração</h3>
      <p class="info" style="margin-top:0">Quem alterou a estrutura, o fecho de período, os acessos e os nomes, e quando (desde a versão 2.2).</p>
      <button type="button" class="btn sec pequeno" data-acao="auditoria">Ver histórico</button>
    </section>`;
}

function blocoCopiaAuto() {
  if (!CopiaAuto.disponivel) return '';
  const tit = '<h2 class="tit" style="margin-top:16px">Cópia automática</h2>';
  if (!CopiaAuto.suportada) return `${tit}<p class="info" style="margin-top:0" data-copia-auto="indisponivel">Disponível no Chrome e no Edge, em computador. Neste navegador, exporte a cópia manualmente.</p>`;
  if (!CopiaAuto.daConta) {
    return `${tit}<p class="info" style="margin-top:0" data-copia-auto="inativa">Escolha uma pasta deste computador e a app guarda aí uma cópia por dia, quando estiver aberta e com rede. Ficam as ${MAX_COPIAS_DIARIAS} cópias mais recentes e a primeira de cada mês. A cópia inclui os e-mails de quem registou: escolha uma pasta de acesso reservado.</p>
      <div class="botoes-linha"><button class="btn sec" data-acao="copia-auto-pasta">Escolher pasta</button></div>`;
  }
  const parada = CopiaAuto.permissao !== 'granted';
  const quando = CopiaAuto.ultima ? new Date(CopiaAuto.ultima).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'ainda nenhuma';
  return `${tit}<p class="info" style="margin-top:0" data-copia-auto="${parada ? 'parada' : 'ativa'}">Uma cópia por dia na pasta <b>${esc(CopiaAuto.pasta.handle.name || 'escolhida')}</b>. Última: ${quando}.</p>
    ${parada ? '<div class="aviso">O navegador deixou de autorizar o acesso à pasta. Autorize-o de novo e, se surgir a opção, escolha «Permitir em todas as visitas».</div>' : ''}
    ${CopiaAuto.erro ? `<div class="aviso">${esc(CopiaAuto.erro)}</div>` : ''}
    <div class="botoes-linha">${parada ? '<button class="btn" data-acao="copia-auto-autorizar">Autorizar</button>' : '<button class="btn sec" data-acao="copia-auto-agora">Copiar agora</button>'}
      <button class="btn sec" data-acao="copia-auto-pasta">Mudar de pasta</button><button class="btn sec" data-acao="copia-auto-parar">Desativar</button></div>`;
}

function blocoInstalar() {
  if (instalada()) return '';
  const p = passosInstalacao();
  return `<h2 class="tit-seccao">Instalar a aplicação</h2>
    <section class="cartao instalar">
      <p class="info" style="margin-top:0">Instalada, a app abre a partir de um ícone próprio, numa janela sem barras do navegador, e funciona sem rede. Disponível em Windows, macOS, Android, iPhone e iPad.</p>
      <h3 class="inst-tit">${esc(p.titulo)}</h3>
      <ol class="inst-passos">${p.passos.map(x => `<li>${x}</li>`).join('')}</ol>
      ${getPedidoInstalacao() ? '<button class="btn" data-acao="instalar">Instalar agora</button>' : ''}
    </section>`;
}

const vistaGeral = () => `<h2 class="tit-seccao">Aspeto</h2>
    <section class="cartao">
      <div class="segmentado modos" role="group" aria-label="Modo" style="margin:0;box-shadow:none;background:var(--fundo)">
        ${[['auto', 'Automático'], ['claro', 'Claro'], ['intermedio', 'Intermédio'], ['escuro', 'Escuro']].map(([k, r]) => `<button data-tema-opcao="${k}" class="${preferenciaTema() === k ? 'ativo' : ''}">${r}</button>`).join('')}
      </div>
      <p class="info">«Automático» segue a definição do telemóvel ou do computador (claro ou escuro). «Intermédio» mantém as caixas claras sobre um fundo escuro. O botão no cabeçalho percorre os três modos.</p>
      <p class="info" style="margin-bottom:6px;font-weight:600">Cor</p>
      <div class="chips paletas" role="group" aria-label="Cor">
        ${PALETAS.map(([k, r, cor]) => `<button class="chip ${preferenciaPaleta() === k ? 'ativo' : ''}" data-paleta-opcao="${k}"><i style="background:${cor}"></i>${r}</button>`).join('')}
      </div>
    </section>
    ${blocoNotificacoes()}
    <h2 class="tit-seccao">Dados</h2>
    <section class="cartao">
      <h2 class="tit">Cópia de segurança</h2>
      <p class="info" style="margin-top:0">${Sync.user ? 'Os dados estão sincronizados na nuvem. Pode, ainda assim, exportar uma cópia (ficheiro .json) para arquivo próprio.' : 'Sem sessão iniciada, os dados ficam guardados apenas neste dispositivo. Exporte periodicamente uma cópia (ficheiro .json) para a poder restaurar noutro dispositivo ou após reinstalar a app.'} A cópia inclui os registos, as áreas e enfermarias, as respetivas datas de vigência e o fecho de período; não inclui a lista de contas autorizadas.</p>
      <div class="botoes-linha">
        <button class="btn sec" data-acao="backup-exp">Exportar cópia</button>
        <label class="btn sec">Importar cópia<input type="file" accept="application/json,.json" data-ficheiro="backup" hidden></label>
      </div>
      ${blocoCopiaAuto()}
      <p class="info">${pl(dados.size, 'dia de registo', 'dias de registo')} no total.</p>
    </section>
    <section class="cartao" ${Sync.user ? 'hidden' : ''}>
      <h2 class="tit">Apagar todos os dados</h2>
      <p class="info" style="margin-top:0">Elimina definitivamente todos os registos deste dispositivo.</p>
      <button class="btn perigo" data-acao="apagar-tudo">Apagar todos os dados</button>
    </section>`;

const vistaAcerca = () => `<h2 class="tit-seccao">Acerca</h2>
    <section class="cartao sobre">
      <p style="margin-top:0"><b>Registo de Altas</b> · versão ${VERSAO}</p>
      <p class="info">Registo diário de altas, altas retidas e altas fora de área por enfermaria e por área do Serviço de Medicina Interna. Sem dados de doentes: apenas contagens diárias${Sync.user ? ', partilhadas pelas contas autorizadas' : ', guardadas no dispositivo'}.</p>
      <div class="botoes-linha">
        <a class="btn sec" href="docs/Manual_Registo_Altas.pdf" target="_blank" rel="noopener">Manual de utilização (PDF)</a>
      </div>
      <p class="info">${COPYRIGHT}. Todos os direitos reservados.</p>
    </section>
    ${blocoInstalar()}
    <h2 class="tit-seccao">Privacidade</h2>
    <section class="cartao privacidade">
      <p style="margin-top:0">A aplicação regista apenas contagens diárias agregadas por enfermaria e por área. <b>Não introduza dados de doentes</b> (nomes, números de processo ou outros elementos identificativos) em nenhum campo.</p>
      <details><summary>Que dados são tratados e onde ficam</summary>
        <ul>
          <li>No dispositivo: os registos, as preferências de aspeto e, com sessão iniciada, uma cópia local da sessão Google (IndexedDB e armazenamento local do navegador).</li>
          <li>Com o registo partilhado: os registos, o endereço de e-mail de quem fez cada alteração (histórico de alterações) e as listas de contas autorizadas ficam no Google Firebase (Cloud Firestore), num projeto gerido pelo responsável do registo. A autenticação é feita pela Google.</li>
          <li>O endereço de e-mail de cada utilizador é visível aos restantes utilizadores autorizados (autoria das alterações e, para administradores, listas de acesso).</li>
          ${window.FIREBASE_APPCHECK_SITE_KEY ? '<li>Para impedir acessos por programas estranhos à app, é usado o Google reCAPTCHA, sujeito à <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de Privacidade</a> e aos <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Termos de Serviço</a> da Google.</li>' : ''}
          <li>Num computador partilhado, termine a sessão e escolha «Apagar também os dados guardados neste dispositivo».</li>
        </ul>
      </details>
    </section>`;

/* Separadores das Definições: [id, nome completo, nome curto (ecrãs estreitos), vista]. A estrutura só surge aos administradores. */
const ABAS_DEF = [
  ['geral', 'Geral', 'Geral', vistaGeral, () => true],
  ['conta', 'Conta e sincronização', 'Conta', blocoSincronizacao, () => Sync.disponivel],
  ['estrutura', 'Estrutura do Serviço', 'Estrutura', blocoEstrutura, () => Sync.ativo && Sync.admin],
  ['acerca', 'Acerca', 'Acerca', vistaAcerca, () => true],
];
export const IDS_ABAS_DEF = ABAS_DEF.map(([id]) => id);

export function vistaDefinicoes() {
  const abas = ABAS_DEF.filter(([, , , , visivel]) => visivel());
  // Um separador que deixou de estar disponível (por exemplo, ao terminar a sessão) dá lugar ao primeiro.
  const atual = abas.find(([id]) => id === estado.abaDef) || abas[0];
  return `<div class="segmentado abas-def" role="group" aria-label="Secções das definições">
      ${abas.map(([id, nome, curto]) => `<button data-aba-def="${id}" class="${id === atual[0] ? 'ativo' : ''}" aria-label="${nome}"><span class="longo">${nome}</span><span class="curto">${curto}</span></button>`).join('')}
    </div>
    ${atual[3]()}`;
}
