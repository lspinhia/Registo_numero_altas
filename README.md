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

## Regras de cálculo

- Campo vazio («—») significa enfermaria não registada; 0 significa ausência de altas.
- O total de cada área é a soma das enfermarias registadas, salvo se for introduzido um total manual, que prevalece; havendo divergência face à soma, a app assinala-a.
- O total do Serviço é a soma dos totais das áreas.

## Instalação no Android

1. Abrir o endereço acima no Chrome.
2. Tocar em **Instalar** (no cabeçalho) ou, no menu ⋮, em **Adicionar ao ecrã principal** / **Instalar app**.
3. A app passa a abrir a partir do ícone «Altas MI» e funciona sem ligação à rede.

## Privacidade e dados

Não há servidor nem dados de doentes: apenas contagens diárias, guardadas localmente no navegador do dispositivo (IndexedDB). Use **Exportar → Cópia de segurança** para guardar ou transferir os dados.

## Bibliotecas incluídas

SheetJS (xlsx 0.18.5, Apache-2.0), jsPDF 3 (MIT) e jsPDF-AutoTable 5 (MIT), em `lib/`.
