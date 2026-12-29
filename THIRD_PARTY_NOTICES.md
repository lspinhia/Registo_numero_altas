# Componentes de terceiros

A aplicação inclui, na pasta `lib/`, as seguintes bibliotecas, distribuídas sem alterações (ou, no caso do Firebase, empacotadas com esbuild a partir do pacote oficial). Cada uma mantém a sua licença.

| Componente | Versão | Ficheiro | Licença | Origem |
|---|---|---|---|---|
| SheetJS Community Edition (xlsx) | 0.20.3 | `lib/xlsx.full.min.js` | Apache-2.0 | https://cdn.sheetjs.com |
| jsPDF | 4.2.1 | `lib/jspdf.umd.min.js` | MIT | https://github.com/parallax/jsPDF |
| jsPDF-AutoTable | 5.0.9 | `lib/jspdf.plugin.autotable.min.js` | MIT | https://github.com/simonbengtsson/jsPDF-AutoTable |
| Firebase JavaScript SDK (app, auth, firestore, app-check) | 13.5.0 | `lib/firebase-bundle.js` | Apache-2.0 | https://github.com/firebase/firebase-js-sdk |

Os avisos de licença das dependências empacotadas no Firebase estão em `lib/firebase-bundle.js.LEGAL.txt`.

O texto integral das licenças está disponível em https://www.apache.org/licenses/LICENSE-2.0 (Apache-2.0) e https://opensource.org/license/mit (MIT).

## Nota sobre o SheetJS

Na versão 2.0.1 da aplicação, o SheetJS foi atualizado de 0.18.5 para 0.20.3 (obtido a partir da distribuição oficial em https://cdn.sheetjs.com), resolvendo as vulnerabilidades CVE-2023-30533 (poluição de protótipo ao **ler** ficheiros) e CVE-2024-22363 (ReDoS ao **ler** ficheiros). A aplicação usa o SheetJS apenas para **escrever** ficheiros XLSX, nunca para ler ficheiros externos.

## Nota sobre o jsPDF

Na versão 1.5.0 da aplicação, o jsPDF foi atualizado de 3.0.4 para 4.2.1, que corrige os avisos de segurança publicados em 2026 para versões anteriores (entre eles CVE-2025-68428 e CVE-2026-25940). A aplicação só gera PDF a partir de contagens numéricas e de textos fixos.
