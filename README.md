# Registo de Altas — Serviço de Medicina Interna

Aplicação web instalável (PWA) para registar diariamente o número de altas do Serviço de Medicina Interna, por enfermaria e por área, com totais diários e mensais e exportação em CSV, XLSX e PDF.

**Endereço:** https://lspinhia.github.io/Registo_numero_altas/

## Estrutura

| Área | Enfermarias |
|---|---|
| Área A | Med. 3-B, Med. 3-C |
| Área B | Med. 1-A, Med. 1-B, Med. 1-C |
| Área C | Med. 1-D, Med. 2-A, Med. 2-C, UCIMI |
| Área D | Med. 2-B, Med. 2-D, Med. 2-F |

## Indicadores

Para cada enfermaria e para o total de cada área registam-se três contagens independentes: **Altas**, **Altas retidas** e **Fora de área**. As duas últimas não somam ao total de altas. Cada área tem ainda, por dia, um campo **Obs.** (uma linha de texto livre, até 200 caracteres), sincronizado e incluído nas exportações (coluna «Observações» no CSV e no XLSX; tabela própria no PDF). Um dia só com observações conta como «sem registo» para a completude e os totais.

## Regras de cálculo

- Campo vazio («—») significa enfermaria não registada; 0 significa ausência de altas.
- Em cada indicador, o total de cada área é a soma das enfermarias registadas, salvo se for introduzido um total manual, que prevalece; havendo divergência face à soma, a app assinala-a.
- O total do Serviço é a soma dos totais das áreas.
- Quando o total manual difere da soma porque faltam enfermarias, a app indica «soma incompleta» e não uma divergência.
- **Completude:** uma área está completa quando tem total manual de altas ou todas as enfermarias registadas (a UCIMI é facultativa: conta para os totais, mas não para a completude); um dia está completo quando as quatro áreas o estão. Os dias incompletos são assinalados no calendário, na vista mensal e nas exportações (coluna «Estado do registo»; † no PDF), e podem ser excluídos da exportação.
- **Médias diárias:** em cada coluna, soma ÷ número de dias com valor nessa coluna.
- **Totais:** vistas Dia, Semana, Mês e Ano. A semana é a semana ISO 8601 (segunda-feira a domingo; semana 1 = a que contém a primeira quinta-feira do ano) que contém a data selecionada. Inclui comparações entre períodos, médias de **dias úteis** e de **fins de semana e feriados**, gráficos SVG de evolução e pesquisa de observações. Na exportação, os atalhos «Esta semana» (de segunda-feira até hoje) e «Semana anterior» (segunda-feira a domingo).
- **Novidades v2.0.x / v2.1.0:** arquitetura modular em `src/` (empacotada para `app.js` com `npm run build:app`), estrutura de **áreas** e **enfermarias** configurável pelos administradores (`servicos/mi/config/estrutura`, permitindo criar, editar, mover enfermarias entre áreas, arquivar/reativar preservando histórico e remover áreas personalizadas sem dados), fecho opcional de período (`fechadosAte`), botão **«Área sem altas (0)»** com aviso **Desfazer (10 s)**, aviso suave ao editar dias com mais de 14 dias e em observações com possíveis números identificativos (8–9 dígitos), exportação CSV do histórico de alterações, atualização do SheetJS para `0.20.3` e endurecimento da CSP de produção.
- **Novidades v2.1.1 (correções):** «Desfazer» fica ligado ao dia da ação e não anula edições posteriores; a estrutura e o fecho de período gravam-se por transação (exigem rede e não se sobrepõem a alterações de outro administrador); a troca de conta após uma saída sem rede já não bloqueia o envio; a comparação entre períodos usa a **média diária** e, num período em curso, igual número de dias; a exportação inclui por defeito as áreas arquivadas com valores; «Dia sem altas» não preenche áreas arquivadas; remover o total manual pede confirmação em datas antigas ou fechadas e pode desfazer-se; a recusa por período fechado indica a causa.
- **Novidades v2.2.0:** as áreas e enfermarias têm **datas de vigência** (`hist`: situações anteriores, cada uma até ao dia `ate`), pelo que mudar uma enfermaria de área, arquivá-la ou criá-la não altera os totais por área nem a completude dos dias anteriores; ordenação e remoção de enfermarias acrescentadas e sem valores; **histórico da administração** (`servicos/mi/auditoria`: estrutura, fecho, acessos e nomes); **cópia de segurança completa** (formato 3, com a estrutura e o fecho de período) e aviso, na importação, dos valores não reconhecidos. **Exige a publicação das regras v2.2** antes de publicar a app; são compatíveis com a v2.1.1, que deixa de poder alterar a estrutura (mas continua a registar) depois da primeira gravação pela v2.2.
- **Novidades v2.3.0:** lista de **dias em falta** (sem registo ou incompletos, últimos 60 dias) com ligação a cada dia; **definição dos indicadores** na app, no XLSX e no PDF; as médias separam os **dias úteis** dos **fins de semana e feriados** (nacionais, com os móveis calculados, e municipal de Lisboa, 13 de junho; ver `feriado` em `src/datas.js`); **avisos de plausibilidade** não bloqueantes (valor acima da **lotação** da enfermaria, opcional, ou muito acima do habitual nos 60 dias anteriores). Sem alterações às regras do Firestore.
- **Novidades v2.3.1 (correções):** uma área em vigor **sem enfermarias** só fica completa com o total manual; a **exportação e a cópia de segurança sem rede** pedem confirmação e levam um aviso no ficheiro (`Sync.periodoPorConfirmar`); o cabeçalho do PDF quebra a lista de áreas; os gráficos distinguem **0 altas** de dia sem registo; a pesquisa de observações ignora os acentos; contraste mínimo de 4,5:1 nos botões selecionados; botões verdadeiros nas listas e tabelas (leitores de ecrã). `overrides` em `package.json` força o `tar` corrigido nas ferramentas de desenvolvimento; o `firebase-tools` 16 exige Java 25 (só para correr os testes com emuladores). Sem alterações às regras do Firestore.
- **Novidades v2.4.0:** **altas por cama** por enfermaria (altas registadas ÷ lotação atual) nas vistas Semana, Mês e Ano e no resumo do XLSX e do PDF; opção **«Médias só com dias completos»** nos Totais (preferência de cada dispositivo; não altera os totais); **comparação homóloga** da média diária nas vistas Mês e Ano (`diasHomologos`; num período em curso, até ao mesmo dia do ano anterior). A lotação não tem vigência: a atual aplica-se a todas as datas. Sem alterações às regras do Firestore.
- **Novidades v2.5.0:** **contas só de consulta** (lista `leitores`: veem e exportam, mas não alteram; verificado pelas regras); **cópia de segurança automática** diária para uma pasta escolhida por um administrador (`src/copia-auto.js`); preparação do **Firebase App Check** com reCAPTCHA Enterprise (inativo enquanto não houver chave). **Exige a publicação prévia das regras v2.5** na consola do Firebase; estas aceitam os clientes 2.4.
- **Novidades v2.6.0:** as Definições dividem-se em quatro separadores (`ABAS_DEF` em `src/ui/definicoes.js`); reabrem no último usado. Sem alterações às regras do Firestore.
- **Novidades v2.7.0:** modo **Intermédio**, também no botão do cabeçalho; novas cores azul-marinho, verde-floresta, ameixa e castanho; «Geral» passa a primeira aba das Definições; listas de contas, áreas e enfermarias colapsáveis (`dobra` em `src/ui/definicoes.js`). Sem alterações às regras do Firestore.
- O registo em datas futuras pede confirmação; a exportação está limitada a períodos de cinco anos.
- Tema claro, intermédio (caixas claras sobre fundo escuro), escuro ou automático (segue o sistema), escolhido no cabeçalho ou em **Definições → Geral**, onde se escolhe também uma de seis cores (`PALETAS` em `src/ui/definicoes.js`, `app.css` e `tema.js`).
- Separadores: Registo, Totais, Exportar (apenas exportação) e Definições (subdivididas em **Geral**, com aspeto, notificações e dados, **Conta e sincronização**, **Estrutura do Serviço**, só para administradores, e **Acerca**, com a instalação, a privacidade e o manual em `docs/Manual_Registo_Altas.pdf`).
- **Notificações (registo partilhado):** com a app aberta, aviso quando outro utilizador acrescenta, altera ou remove valores; opcionalmente, notificações do sistema com a app em segundo plano (o toque abre o dia alterado). Não há notificações com a app fechada (exigiria Cloud Functions e o plano Blaze).

## Instalação (Windows, macOS, Android, iPhone/iPad)

A app é uma aplicação web instalável (PWA): instala-se a partir do navegador, sem loja de aplicações, e funciona sem rede. A própria app mostra, em **Definições → Acerca** (e no botão **Instalar** do cabeçalho), os passos adequados ao dispositivo em uso.

| Sistema | Navegador | Como instalar |
|---|---|---|
| Windows | Chrome ou Edge | Botão **Instalar** da app ou ícone de instalação na barra de endereço; a app fica no menu Iniciar. |
| macOS | Safari (macOS 14+) | **Ficheiro → Adicionar à Dock…** |
| macOS | Chrome ou Edge | Botão **Instalar** ou ícone de instalação na barra de endereço; a app fica no Launchpad. |
| Android | Chrome | Botão **Instalar** ou menu ⋮ → **Instalar aplicação**. |
| iPhone / iPad | Safari (ou Chrome/Edge no iOS 16.4+) | **Partilhar → Adicionar ao ecrã principal**. |

O Firefox para computador pode não permitir a instalação; a app funciona nele, mas sem ícone próprio.

## Privacidade e dados

A app regista apenas contagens diárias agregadas; **não devem ser introduzidos dados de doentes**. Sem sessão, os dados ficam só no navegador do dispositivo (IndexedDB). Com o registo partilhado, os registos, o e-mail do autor de cada alteração (histórico), as listas de contas autorizadas e a configuração opcional da estrutura ficam no Cloud Firestore do projeto Firebase do Serviço (localização na UE), e a autenticação é feita pela Google. O e-mail de cada utilizador é visível aos restantes utilizadores autorizados. Ao terminar sessão num computador partilhado, pode apagar-se também a cópia local. A página aplica uma política de segurança de conteúdos (CSP) endurecida para produção (sem origens `localhost`) que só permite código próprio e os serviços Google necessários à autenticação e ao Firebase.

## Registo partilhado e sincronização

Com sessão iniciada com uma conta Google autorizada, o registo do Serviço é partilhado por todos os utilizadores e sincronizado através do Cloud Firestore (`servicos/mi/dias/{AAAA-MM-DD}`). Cada campo (indicador de uma enfermaria ou total manual de área) guarda o valor, a marca temporal da edição (milissegundos, com relógio lógico híbrido, de modo que uma edição posterior prevalece mesmo que o relógio do dispositivo esteja ligeiramente atrasado) e o autor; em cada campo prevalece a edição mais recente. Edições simultâneas de campos diferentes nunca se perdem e os apagamentos também se propagam. Sem rede, as alterações ficam em fila e são enviadas depois. Cada alteração é também acrescentada a `servicos/mi/historico` (só de acrescento), visível em **Registo → Histórico de alterações do dia**. Os dispositivos escutam continuamente os últimos 60 dias; os meses anteriores são obtidos a pedido (calendário, vista mensal, exportação).

O acesso é controlado pela lista de e-mails em `servicos/mi/config/acesso` (listas `emails`, `leitores` (só consulta) e `admins`, e o mapa opcional `nomes` = { e-mail: nome }), gerida pelos administradores na própria app (**Definições → Conta e sincronização**). A primeira conta a configurar o acesso fica como administradora. Os administradores definem o nome de cada utilizador; cada utilizador autorizado pode alterar apenas o próprio nome (as regras verificam-no). O nome de quem tem a sessão iniciada aparece no cabeçalho (na falta dele, o nome da conta Google) e os nomes substituem os e-mails nas notificações e no histórico. No modo partilhado, só os administradores podem importar cópias de segurança; a importação funde campo a campo e só aplica valores mais recentes do que os atuais.

As regras de segurança ([`firestore.rules`](firestore.rules)) são **geradas** por `scripts/gerar-regras.mjs` (`npm run regras`, v2.5). Exigem conta Google com e-mail verificado e autorizada; validam o identificador do dia, os campos base e eventuais áreas e enfermarias adicionais definidas em `servicos/mi/config/estrutura`, o fecho opcional de período (`fechadosAte`, contornável apenas por administradores), valores inteiros 0–999 (nas observações, `obs_*`, texto com 1 a 200 caracteres), os nomes (texto até 60 caracteres), marcas temporais crescentes e não mais de cinco minutos adiantadas face ao servidor, e a autoria (`por` = e-mail de quem escreve); impedem remover campos, apagar dias e alterar o histórico. Cada alteração da estrutura tem de ser gravada juntamente com a sua entrada em `servicos/mi/auditoria`, que só os administradores leem e ninguém pode alterar ou apagar. Por limite de avaliação das regras, cada escrita altera no máximo 6 campos, indicados em `alt`; a app divide automaticamente os envios maiores.

### Cópia de segurança automática

Em **Definições → Geral → Cópia automática**, um administrador escolhe uma pasta do computador (Chrome ou Edge em Windows, macOS ou Linux). Uma vez por dia, com a app aberta e com rede, é gravado `copia_auto_registo_altas_AAAA-MM-DD.json`, no formato da cópia manual, e o ficheiro é relido para confirmação. Ficam as 30 cópias mais recentes e a primeira de cada mês; a app só apaga ficheiros com este padrão de nome. Sem confirmação dos dados com o servidor não há cópia, para que uma versão incompleta não substitua outra. O ficheiro contém os e-mails dos autores das alterações: a pasta deve ser privada. Não há cópias com a app fechada (exigiria Cloud Functions e o plano Blaze).

### Configuração do projeto Firebase

1. Em https://console.firebase.google.com, criar um projeto (por exemplo, «registo-altas»); o Google Analytics é dispensável.
2. **Authentication → Começar → Sign-in method:** ativar **Google**.
3. **Authentication → Definições → Domínios autorizados:** adicionar `lspinhia.github.io`.
4. **Firestore Database → Criar base de dados:** escolher uma localização na UE (por exemplo, `eur3` ou `europe-southwest1`, Madrid) e o modo de produção. A localização não pode ser alterada depois.
5. **Firestore Database → Regras:** substituir todo o conteúdo pelo de `firestore.rules` e publicar (só depois de todos os dispositivos usarem a versão 1.5.0 ou posterior). As regras v1.8 aceitam os clientes 1.5 a 1.7 e são necessárias para as observações e os nomes da versão 1.8: publicá-las antes de atualizar a app (ou em simultâneo).
6. **Definições do projeto → As suas apps → Web (`</>`):** registar a app (sem Firebase Hosting) e copiar o objeto `firebaseConfig` para `firebase-config.js`.

A biblioteca Firebase está incluída em `lib/firebase-bundle.js`, gerada a partir de `src/firebase-entry.js` (`npm run build:firebase`).

### Proteções recomendadas na consola

- **Google Cloud → APIs e serviços → Credenciais:** restringir a chave de API a referenciadores `https://lspinhia.github.io/*` e `https://registo-altas.firebaseapp.com/*` (janela de início de sessão da Google) e às APIs Identity Toolkit, Token Service, Cloud Firestore, Firebase App Check e Firebase Management. Testar a seguir o início de sessão numa janela privada.
- **Firebase → App Check:** criar no Google Cloud (reCAPTCHA Enterprise) uma chave **Web** baseada em pontuação, sem caixa de verificação, para o domínio `lspinhia.github.io`; registar a app no App Check com essa chave; colocá-la (é pública) em `window.FIREBASE_APPCHECK_SITE_KEY`, em `firebase-config.js`, e publicar. Ativar a imposição no Firestore só depois de as métricas mostrarem praticamente todos os pedidos verificados: antes disso, bloquearia os dispositivos desatualizados ou em redes que bloqueiem o reCAPTCHA. O estado surge em **Definições → Conta e sincronização**.
- **Google Cloud → Faturação → Orçamentos e alertas:** definir um alerta de baixo valor.

## Desenvolvimento e testes

```
npm ci
npm run build:app         # empacota os módulos ES em src/ para app.js (esbuild)
npm run test:unit         # testes unitários da lógica pura (sem navegador nem Java)
npm run emuladores        # noutro terminal: emuladores de autenticação e Firestore (requer Java 25 ou superior)
npm run test:regras       # 152 casos das regras de segurança
npm run test:app          # testes de ponta a ponta (Playwright) em modo local e partilhado
npm run versao            # atualiza o nome da cache do service worker (impressão digital dos ficheiros)
npm run manual            # gera docs/Manual_Registo_Altas.pdf a partir de docs/manual/manual.html (capturas com os emuladores)
```

O fluxo `.github/workflows/testes.yml` executa os mesmos testes em cada pull request e antes de cada publicação (`deploy.yml` só publica se passarem). A publicação limpa para GitHub Pages (apenas ficheiros de execução em `_site/`, excluindo `tests/`, `scripts/`, `src/`, `firestore.rules`, `package*.json`) é feita por `.github/workflows/deploy.yml`, e a geração do manual pode ser disparada manualmente por `.github/workflows/manual.yml`. Antes de publicar, executar `npm run versao`, para que a atualização chegue a todos os dispositivos.

## Licença e componentes de terceiros

© 2026 Luís Santos Pinheiro. Todos os direitos reservados (ver [`LICENSE`](LICENSE)). As bibliotecas incluídas em `lib/` (SheetJS 0.20.3, jsPDF 4.2.1, jsPDF-AutoTable 5.0.9 e Firebase JS SDK 13.5.0) mantêm as suas licenças: ver [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
