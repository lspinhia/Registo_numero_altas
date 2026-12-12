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

Para cada enfermaria e para o total de cada área registam-se três contagens independentes: **Altas**, **Altas retidas** e **Fora de área**. As duas últimas não somam ao total de altas.

## Regras de cálculo

- Campo vazio («—») significa enfermaria não registada; 0 significa ausência de altas.
- Em cada indicador, o total de cada área é a soma das enfermarias registadas, salvo se for introduzido um total manual, que prevalece; havendo divergência face à soma, a app assinala-a.
- O total do Serviço é a soma dos totais das áreas.
- Tema claro, escuro ou automático (segue o sistema), escolhido no cabeçalho ou em **Exportar → Aspeto**.

## Instalação no Android

1. Abrir o endereço acima no Chrome.
2. Tocar em **Instalar** (no cabeçalho) ou, no menu ⋮, em **Adicionar ao ecrã principal** / **Instalar app**.
3. A app passa a abrir a partir do ícone «Altas MI» e funciona sem ligação à rede.

## Privacidade e dados

Não há dados de doentes: apenas contagens diárias, guardadas no navegador do dispositivo (IndexedDB). Use **Exportar → Cópia de segurança** para guardar ou transferir os dados.

## Registo partilhado e sincronização

Com sessão iniciada com uma conta Google autorizada, o registo do Serviço é partilhado por todos os utilizadores e sincronizado através do Firebase Firestore (`servicos/mi/dias/{AAAA-MM-DD}`). Cada campo (indicador de uma enfermaria ou total manual de área) guarda o valor, a data da edição e o autor; em cada campo prevalece a edição mais recente, pelo que edições simultâneas de campos diferentes nunca se perdem e os apagamentos também se propagam. A app continua a funcionar sem rede: as alterações ficam em fila e são enviadas quando houver ligação.

O acesso é controlado pela lista de e-mails em `servicos/mi/config/acesso` (listas `emails` e `admins`), gerida pelos administradores na própria app (**Exportar → Sincronização e acesso partilhado**). A primeira conta a configurar o acesso fica como administradora. As regras estão em [`firestore.rules`](firestore.rules) e a configuração do projeto em [`firebase-config.js`](firebase-config.js).

### Configuração do projeto Firebase

1. Em https://console.firebase.google.com, criar um projeto (por exemplo, «registo-altas»); o Google Analytics é dispensável.
2. **Authentication → Começar → Sign-in method:** ativar **Google**.
3. **Authentication → Definições → Domínios autorizados:** adicionar `lspinhia.github.io`.
4. **Firestore Database → Criar base de dados:** escolher uma localização na UE (por exemplo, `eur3` ou `europe-southwest1`, Madrid) e o modo de produção. A localização não pode ser alterada depois.
5. **Firestore Database → Regras:** substituir o conteúdo pelo de `firestore.rules` e publicar.
6. **Definições do projeto → As suas apps → Web (`</>`):** registar a app (sem Firebase Hosting) e copiar o objeto `firebaseConfig` para `firebase-config.js`.

A biblioteca Firebase está incluída em `lib/firebase-bundle.js`, gerada a partir de `src/firebase-entry.js` com `esbuild --bundle --minify --format=iife --global-name=FB`.

## Bibliotecas incluídas

SheetJS (xlsx 0.18.5, Apache-2.0), jsPDF 3 (MIT), jsPDF-AutoTable 5 (MIT) e Firebase JS SDK 13.5 (Apache-2.0), em `lib/`.
