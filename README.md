# StudyCore

Aplicação web *local-first* para organização acadêmica individual de estudantes universitários, centralizando disciplinas, atividades, avaliações, calendário mensal, sessões de estudo e indicadores de desempenho com privacidade local no navegador.

> **StudyCore 2.0.0 — Caderno de Semestre.** Agenda acionável, busca rápida e histórico de estudos, mantendo os dados no navegador. Veja [notas e evidências da versão 2.0](docs/RELEASE_2_0.md). A [versão acadêmica 1.0.0](https://github.com/ZpkDxGames/StudyCore/tree/4804a34091f07a36d20238c283487a3b2344f5c0) permanece como referência histórica.

---

## Sumário

- [Finalidade acadêmica e prática](#finalidade-acadêmica-e-prática)
- [Principais funcionalidades](#principais-funcionalidades)
- [Capturas reais da aplicação](#capturas-reais-da-aplicação)
- [Stack tecnológica](#stack-tecnológica)
- [Arquitetura local-first e persistência](#arquitetura-local-first-e-persistência)
- [Instalação reproduzível e execução](#instalação-reproduzível-e-execução)
- [Importação e exportação de backups (JSON)](#importação-e-exportação-de-backups-json)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Limitações conhecidas](#limitações-conhecidas)
- [Desenvolvimento assistido por IA](#desenvolvimento-assistido-por-ia)
- [Documentação complementar](#documentação-complementar)
- [Licenciamento](#licenciamento)

---

## Finalidade acadêmica e prática

O StudyCore atende dois objetivos complementares:

1. **Uso prático pelo estudante:** reunir em um painel único e sem necessidade de login ou servidor os registros do semestre — prazos, entregas em atraso, médias ponderadas por disciplina, sessões de estudo semanais e histórico de disciplinas arquivadas.
2. **Projeto acadêmico de Engenharia de Prompt:** demonstrar o ciclo completo de desenvolvimento orientado por especificações, planejamento formal, execução faseada sob revisão humana, auditoria de qualidade (QA) e registro rastreável de evidências reais no Google Antigravity.

---

## Principais funcionalidades

- **Dashboard (`/` — R01):** resumo em tempo real de disciplinas ativas, atividades pendentes com destaque para atrasos, agenda de sete dias com conclusão rápida, opção de desfazer e links diretos para o calendário, média aritmética das disciplinas ativas com notas lançadas (`—` quando não houver notas) e total semanal de estudos (Seg–Dom). Inclui estado inicial vazio e carregamento opcional (opt-in) de dados demonstrativos fictícios.
- **Disciplinas (`/disciplinas` — R02):** cadastro, edição, arquivamento, restauração e exclusão. Bloqueia exclusões com registros dependentes (exibindo as contagens vinculadas e oferecendo arquivamento para preservar histórico) e exige confirmação explícita quando a disciplina está vazia.
- **Atividades (`/atividades` — R03):** CRUD completo com prazo local (`YYYY-MM-DD`), prioridade (`Baixa`, `Média`, `Alta`), status (`Pendente` / `Concluída`), filtros por disciplina e situação (`Atrasadas`), destacando entregas pendentes vencidas antes da data local atual.
- **Avaliações (`/avaliacoes` — R04):** CRUD com nota opcional (`0,00` a `10,00`) e peso positivo (`> 0`). Nota `0,00` reduz a média normalmente; avaliações ainda sem nota aparecem como `Sem nota (—)` e não entram no denominador da média ponderada. Precisão numérica preservada integralmente até a exibição em formato `pt-BR`.
- **Calendário (`/calendario` — R05):** grade mensal (Seg–Dom) com navegação entre meses e anos, suporte validado a anos bissextos (`29/02`), datas locais imunes a deslocamento de fuso horário e painel lateral com detalhes dos compromissos e selo para disciplinas arquivadas.
- **Estudos (`/estudos` — R06):** registro, edição e exclusão de sessões manuais (`1` a `1440` minutos inteiros), indicador semanal (Seg–Dom), total acumulado, distribuição percentual por disciplina e mapa de minutos reais das últimas oito semanas.
- **Desempenho (`/desempenho` — R07):** gráficos de barras Recharts (médias por disciplina ativa e minutos estudados por dia da semana) acompanhados de tabelas HTML acessíveis equivalentes, sem dados inventados e com histórico separado para disciplinas arquivadas.
- **Configurações (`/configuracoes` — R08/R09):** alternância entre temas `Claro`, `Escuro` e `Sistema`, exportação e importação validada em JSON, diagnóstico de `studycore:v1`, carregamento explícito de demonstração fictícia (preservando preferência de tema) e limpeza total mediante confirmação.

- **Busca rápida:** ícone da lupa ou `⌘K` / `Ctrl+K` em todas as rotas. Busque páginas por nome ou termos como “notas”, “agenda” e “sessões”; use as setas e Enter.

---

## Capturas reais da aplicação

![Dashboard da versão 2.0 em tema claro com dados fictícios](docs/evidence/ui-2.0/dashboard-light-1440.png)

As outras [capturas da versão 2.0](docs/RELEASE_2_0.md#evidências-visuais) mostram o mapa de estudos no celular e a busca no tema escuro.

As capturas históricas da versão 1.0.0 abaixo foram obtidas diretamente da aplicação em execução local (sem dados pessoais reais). O conjunto completo de 20 capturas das Fases 3, 4 e 5 encontra-se em [docs/evidence/screenshots/](docs/evidence/screenshots).

### Dashboard (Produção `next start` — Tema Claro e Tema Escuro, `1440×900`)

| Tema Claro (produção `1440×900`) | Tema Escuro (`1440×900`) |
|---|---|
| ![Dashboard em produção — tema claro](docs/evidence/screenshots/phase5-prod-dashboard-desktop-1440x900.png) | ![Dashboard — tema escuro](docs/evidence/screenshots/phase4-dashboard-desktop-dark-1440x900.png) |

### Módulos Acadêmicos, Calendário e Desempenho (`1440×900` e Mobile `390×844`)

| Desempenho e tabelas acessíveis (`1440×900`) | Calendário mensal (`1440×900`) | Dashboard responsivo (`390×844`) |
|---|---|---|
| ![Desempenho em desktop](docs/evidence/screenshots/phase4-desempenho-desktop-1440x900.png) | ![Calendário em desktop](docs/evidence/screenshots/phase4-calendario-desktop-1440x900.png) | ![Dashboard responsivo em mobile](docs/evidence/screenshots/phase4-dashboard-mobile-390x844.png) |

### Proteções de Integridade e Validação (Fase 5 — `next start`)

| Bloqueio de exclusão com dependências | Rejeição de backup inválido |
|---|---|
| ![Bloqueio de exclusão com dependências](docs/evidence/screenshots/phase5-delete-blocked-disciplinas-1440x900.png) | ![Rejeição de backup JSON inválido](docs/evidence/screenshots/phase5-invalid-import-configuracoes-1440x900.png) |

---

## Stack tecnológica

Versões fixadas em [package.json](package.json) e [package-lock.json](package-lock.json):

- **Runtime e Interface:** Next.js `16.4.6` (App Router com Webpack), React `19.3.1`, TypeScript `6.0.3` (`strict: true`, `noUncheckedIndexedAccess: true`), Tailwind CSS `4.3.5`
- **Componentes e Gráficos:** Radix UI (`@radix-ui/react-dialog` `1.3.1`, `@radix-ui/react-alert-dialog` `1.2.1`), Lucide React `1.84.0`, Recharts `3.11.3`, `clsx` `2.1.1`, `tailwind-merge` `3.7.1`
- **Validação e Qualidade:** Zod `4.6.7`, ESLint `9.39.5` (`eslint-config-next` `16.4.6`), Vitest `5.1.2`, `jsdom` `31.0.1`, `axe-core` `4.14.1` (devDependency para auditoria automatizada)

---

## Arquitetura local-first e persistência

- **Separação em camadas:** regras matemáticas, de datas e integridade ficam isoladas em funções puras sem dependência de React (`src/lib/domain/`); esquemas Zod em `src/lib/validation/`; camada de armazenamento e backup em `src/lib/storage/`; estado global e sincronização em `src/state/`; interface e componentes em `src/components/` e `src/features/`.
- **Hidratação segura e tema sem flash:** nenhum acesso a `window.localStorage` ocorre durante SSR. A preferência visual (`light`, `dark` ou `system`) é lida somente em leitura pelo script estático same-origin `public/theme-init.js` (`next/script` com `strategy="beforeInteractive"`, sem `dangerouslySetInnerHTML`) e sincronizada pelo `ThemeEffect` apenas após a hidratação.
- **Persistência `studycore:v1` (`schemaVersion: 1`):**
  - Inicia vazia no primeiro acesso (dados demonstrativos são exclusivamente opt-in).
  - Em caso de JSON malformado, versão de schema desconhecida ou erro estrutural no `localStorage`, ativa o estado `corrupted` sem sobrescrever os dados originais, exibe o `StorageStatusBanner`, bloqueia mutações CRUD automáticas e permite baixar o conteúdo bruto (`studycore-corrompido-YYYY-MM-DD.txt`) ou confirmar uma ação explícita de recuperação em Configurações.
  - Escuta o evento `window` `"storage"` para sincronizar alterações realizadas em outras abas abertas na mesma origem.

---

## Instalação reproduzível e execução

### Requisitos

- **Node.js `24 LTS`** (`>=24.0.0`, conforme [.nvmrc](.nvmrc) e `engines` em `package.json`; testado em `v24.22.3`).
- **`npm`** (testado em `11.19.1`).

### Passo a passo

```bash
# 1. Instalar dependências exatamente conforme o lockfile
npm ci

# 2. Executar em modo de desenvolvimento local (http://localhost:3000)
npm run dev
```

### Comandos disponíveis

| Comando | Finalidade | Observação |
|---|---|---|
| `npm run dev` | Servidor de desenvolvimento | Utiliza `next dev --webpack` |
| `npm run lint` | Análise estática ESLint | Regras Next.js Core Web Vitals + TypeScript |
| `npm run typecheck` | Verificação de tipos | Executa `next typegen --webpack && tsc --noEmit` |
| `npm run test` | Suíte de testes Vitest (`vitest run`) | 16 arquivos / 56 testes unitários, integração e `axe-core` |
| `npm run test:watch` | Vitest em modo observação | Útil durante alterações locais |
| `npm run build` | Build otimizado de produção | Utiliza `next build --webpack` |
| `npm run start` | Servidor de produção local | Executar após `npm run build` |

> **Nota sobre Webpack:** os scripts `dev`, `build` e `typegen` utilizam explicitamente `--webpack` porque o bundler padrão Turbopack apresentou erro interno (`TurbopackInternalError` ao processar CSS) na plataforma alvo (`Next.js 16.4.6` / `macOS 26.7.3 x86_64`).

### Execução em produção local

```bash
npm run build
npm run start
```

Acesse `http://localhost:3000` no navegador.

---

## Importação e exportação de backups (JSON)

Em **Configurações (`/configuracoes`)**:

- **Exportar:** gera o arquivo `studycore-backup-YYYY-MM-DD.json` com o envelope completo (`schemaVersion: 1`, `preferences`, `subjects`, `assignments`, `assessments`, `studySessions`).
- **Importar:** rejeita arquivos acima de `5 MB`, JSON sintaticamente inválido, `schemaVersion` diferente de `1`, campos fora das regras, IDs duplicados ou referências órfãs (`subjectId` inexistente). Enquanto houver erro, os registros atuais permanecem intactos; se o arquivo for válido, exibe pré-visualização com contagens e exige confirmação explícita antes de substituir os dados.

---

## Estrutura do projeto

```text
StudyCore/
├── CHANGELOG.md
├── DEVELOPMENT_LOG.md
├── LICENSE
├── MASTER_PROMPT.md
├── PROJECT.md
├── PROMPTS.md
├── README.md
├── docs/
│   ├── DIARIO_DE_BORDO_TEMPLATE.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── QA_REPORT.md
│   ├── RELEASE_CHECKLIST.md
│   └── evidence/
│       └── screenshots/
├── public/
│   └── theme-init.js
├── src/
│   ├── app/                  # 8 rotas funcionais em pt-BR + layout.tsx + globals.css
│   ├── components/
│   │   ├── layout/           # AppShell, Header, Sidebar, MobileNavDrawer, SkipLink, Banners
│   │   └── ui/               # Button, Card, Badge, ModalDialog, ConfirmDialog, hooks de foco
│   ├── features/             # Views dos módulos R01–R08
│   ├── lib/
│   │   ├── domain/           # Cálculos, datas locais, calendário, integridade, tema, demo
│   │   ├── storage/          # Leitura/escrita localStorage e validação de backup JSON
│   │   └── validation/       # Esquemas Zod e validação referencial
│   ├── state/                # StudyCoreProvider (Context, Evento storage) e reducer
│   └── types/                # Contratos TypeScript estritos
└── tests/
    ├── integration/          # Fluxos completos, recuperação de storage corrompido, axe-core
    └── unit/                 # Regras puras de domínio, validação e armazenamento
```

---

## Limitações conhecidas

- **Sem sincronização entre dispositivos:** por ser estritamente *local-first* sem backend, os registros permanecem apenas no navegador em que foram salvos; recomenda-se exportar backups JSON periódicos ao trocar de dispositivo.
- **Ausência de criptografia em repouso:** os dados em `studycore:v1` são armazenados em JSON legível no `localStorage` padrão do navegador.
- **Risco de perda ao limpar dados do navegador:** apagar armazenamento/dados de site no navegador remove os registros locais se não houver backup exportado.
- **Concorrência multi-aba (*last-write-wins*):** abas simultâneas sincronizam via evento `storage`, porém escritas concorrentes ocorridas exatamente no mesmo instante aplicam política padrão de última escrita vence.
- **Auditoria parcial de acessibilidade:** embora todos os 8 módulos tenham obtido `0` violações automatizadas no `axe-core` (jsdom), foco restaurado por clique/teclado e contraste >= `4,5:1` calculado nos tokens de tema, **não** foi conduzida auditoria humana completa com leitores de tela reais (VoiceOver/NVDA); portanto, não se declara conformidade integral com WCAG 2.1 AA.
- **Restrição do sandbox na simulação via navegador automatizado:** a injeção direta via `page.evaluate(...)` foi bloqueada pelas políticas do ambiente automatizado, de modo que o fluxo completo de corrupção em `localStorage` foi verificado na suíte React DOM (`jsdom`) com reprodução manual documentada em [docs/QA_REPORT.md](docs/QA_REPORT.md).
- **Ausência de métricas Lighthouse:** a ferramenta CLI `lighthouse` não estava instalada no ambiente local; não há pontuações estimadas ou inferidas.

---

## Desenvolvimento assistido por IA

O projeto foi desenvolvido no **Google Antigravity** seguindo metodologia faseada de Engenharia de Prompt documentada passo a passo:

1. **Planejamento ([docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)):** análise de requisitos, arquitetura e decisões aprovadas antes da codificação.
2. **Fundação e domínio:** tipagem estrita, regras puras, validação Zod, persistência `studycore:v1` e primeiros testes unitários.
3. **Implementação funcional (R01–R09):** construção das 8 rotas em `pt-BR`, shell e fluxos interativos.
4. **Design e acessibilidade:** tokens semânticos claro/escuro, responsividade, prevenção segura de flash de tema e inspeção visual em 3 resoluções.
5. **QA e hardening ([docs/QA_REPORT.md](docs/QA_REPORT.md)):** auditoria R01–R10 em servidor de produção, correções `QA-001`–`QA-007` e expansão para 56 testes automatizados.
6. **Preparação da entrega ([docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md)):** versionamento `1.0.0`, higiene de repositório, documentação de release e verificação reproduzível em cópia limpa.

---

## Documentação complementar

- [Especificação inicial (`PROJECT.md`)](PROJECT.md)
- [Roteiro de Engenharia de Prompt (`PROMPTS.md`)](PROMPTS.md)
- [Diário técnico completo (`DEVELOPMENT_LOG.md`)](DEVELOPMENT_LOG.md)
- [Histórico de versão (`CHANGELOG.md`)](CHANGELOG.md)
- [Plano de implementação (`docs/IMPLEMENTATION_PLAN.md`)](docs/IMPLEMENTATION_PLAN.md)
- [Relatório formal de QA (`docs/QA_REPORT.md`)](docs/QA_REPORT.md)
- [Checklist de prontidão da release (`docs/RELEASE_CHECKLIST.md`)](docs/RELEASE_CHECKLIST.md)
- [Template do Diário de Bordo acadêmico (`docs/DIARIO_DE_BORDO_TEMPLATE.md`)](docs/DIARIO_DE_BORDO_TEMPLATE.md)
- [Licença MIT (`LICENSE`)](LICENSE)

---

## Licenciamento

Este projeto é distribuído sob a [Licença MIT](LICENSE) (`Copyright (c) 2026 ZpkDxGames`). Consulte o arquivo `LICENSE` na raiz do repositório para o texto integral das condições de uso.
