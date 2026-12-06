# Diário técnico de desenvolvimento

## Estado inicial
Pacote de planejamento preparado com auxílio do ChatGPT para orientar o desenvolvimento no Google Antigravity. Nenhuma implementação, teste, captura, publicação ou execução no Antigravity foi realizada neste pacote. As propostas de prompts não equivalem a prompts já enviados.

## Registro por interação (preencher após cada etapa)
- Data/hora real e fuso:
- Fase e objetivo:
- Ferramenta/modelo efetivamente utilizado (se exibido):
- Prompt exato enviado ou caminho de transcrição:
- Ações e arquivos modificados:
- Decisões do estudante e justificativas:
- Comandos executados e resultados observados:
- Problemas reais / diagnóstico / correção / reteste (ou nenhum observado):
- Evidências (caminhos de arquivos ou links reais):
- Requisitos atendidos e pendências:
- Estado da revisão (pendente/aprovado com registro):

### Interação 1 — Fase 1: Planejamento
- **Data/hora real e fuso:** 2026-11-29 10:18–10:25 (UTC-03:00)
- **Fase e objetivo:** Fase 1 — Planejamento (`PROMPTS.md`): ler integralmente os documentos de especificação e a skill, inspecionar workspace e ambiente de desenvolvimento, elaborar o plano completo em `docs/IMPLEMENTATION_PLAN.md` e registrar os resultados reais em `DEVELOPMENT_LOG.md`, sem implementar código, instalar pacotes ou criar repositório remoto.
- **Ferramenta/modelo efetivamente utilizado (se exibido):** Google Antigravity (Gemini 4)
- **Prompt exato enviado ou caminho de transcrição:**
  > Você atuará como engenheiro de software responsável pelo desenvolvimento orientado do StudyCore, uma aplicação acadêmica de organização universitária e projeto prático de Engenharia de Prompt.
  > Leia integralmente os arquivos: AGENTS.md, PROJECT.md, PROMPTS.md, DEVELOPMENT_LOG.md, .agents/skills/studycore-development/SKILL.md.
  > Utilize esses documentos como especificação de trabalho.
  > Execute exclusivamente a **Fase 1 — Planejamento**, conforme definido no arquivo PROMPTS.md.
  > Inspecione o workspace e o ambiente de desenvolvimento. Elabore um plano de implementação completo, considerando arquitetura, funcionalidades, modelo de dados, dependências, experiência de uso, segurança, testes e critérios de aceitação.
  > Priorize qualidade técnica, organização, consistência visual, desempenho e manutenibilidade.
  > A interface deverá utilizar português brasileiro, enquanto o código-fonte deverá utilizar inglês.
  > Registre os resultados efetivamente observados em DEVELOPMENT_LOG.md e salve o plano em docs/IMPLEMENTATION_PLAN.md.
  > Não inicie a implementação, não publique arquivos e não crie repositórios remotos nesta etapa.
  > Ao concluir, apresente o plano para minha revisão e aguarde minha autorização para iniciar a Fase 2.
  > *(Anexo enviado pelo estudante: `StudyCore_Antigravity_Starter.zip`)*
- **Ações e arquivos modificados:**
  - Inspeção inicial do workspace `<workspace>/StudyCore` (encontrado vazio) e do pacote anexado `StudyCore_Antigravity_Starter.zip`.
  - Leitura integral de `AGENTS.md`, `PROJECT.md`, `PROMPTS.md`, `DEVELOPMENT_LOG.md`, `.agents/skills/studycore-development/SKILL.md` e dos arquivos complementares do pacote (`MASTER_PROMPT.md`, `README.md`, `.gitignore`, `docs/DIARIO_DE_BORDO_TEMPLATE.md`).
  - Extração não destrutiva dos 10 arquivos do starter ZIP para a raiz do workspace (sem sobrescrita e com verificação de path traversal).
  - Criação de `docs/IMPLEMENTATION_PLAN.md`.
  - Atualização de `DEVELOPMENT_LOG.md`.
- **Decisões do estudante e justificativas:** Pendente de revisão e resposta do estudante quanto ao plano elaborado, ao bloqueio de Node.js/npm e às 6 decisões pendentes listadas em `docs/IMPLEMENTATION_PLAN.md` (seção 10).
- **Comandos executados e resultados observados:**
  - `ls -la && find . -maxdepth 4 -not -path '*/.*'`: workspace inicialmente vazio (`total 0`).
  - `unzip -l ...StudyCore_Antigravity_Starter.zip` e leitura via Python `zipfile`: confirmou 17 entradas (10 arquivos e 7 diretórios) sob o prefixo `StudyCore/`.
  - Inspeção do ambiente (`uname -a`, `sw_vers`, verificação de binários, `git config --global`, `stat`, `df -h`):
    - OS: `macOS 26.7.3` (`Build 25G342`), Darwin `25.6.0`, arquitetura `x86_64`, ~187 GiB livres.
    - Disponíveis: `git` (`/usr/bin/git`, `git version 2.50.1 (Apple Git-155)`), `python3` (`/usr/bin/python3`, `Python 3.9.6`, `pip 21.2.4`), `curl`, `unzip`, `xcode-select`.
    - Ausentes: `node`, `npm`, `npx`, `pnpm`, `yarn`, `bun`, `gh`, `docker`, `code`, `brew`; diretórios `~/.nvm`, `~/.volta`, `~/.fnm`, `~/.asdf`, `~/.nodenv`, `~/.mise`, `/usr/local/bin`, `/opt/homebrew`, `/opt/local` não encontrados.
    - `git status`: `fatal: not a git repository (or any of the parent directories): .git`; `git config --global user.name` e `user.email` não definidos.
    - Restrição de sandbox observada: listagem da pasta pai e de `/opt` retornou `Operation not permitted`.
  - Extração via Python `zipfile` + `ls -la && find . -maxdepth 4`: extraiu com êxito os 10 arquivos iniciais para a raiz do workspace (`Extracted files: 10`).
- **Problemas reais / diagnóstico / correção / reteste (ou nenhum observado):**
  1. *Workspace vazio na abertura:* os arquivos esperados no prompt estavam apenas no anexo `StudyCore_Antigravity_Starter.zip`. Diagnóstico confirmado via `ls -la` e `unzip -l`; correção: extração não destrutiva na raiz do workspace e conferência via `find . -maxdepth 4`.
  2. *Bloqueio para a Fase 2:* ausência de `node` e `npm` no sistema e ausência de rede no sandbox padrão. Documentado em `docs/IMPLEMENTATION_PLAN.md` (seções 2 e 10) para resolução prévia pelo estudante antes da Fase 2.
- **Evidências (caminhos de arquivos ou links reais):**
  - `docs/IMPLEMENTATION_PLAN.md`
  - `DEVELOPMENT_LOG.md`
  - *(Nenhuma captura de tela ou execução de testes automatizados foi realizada nesta fase de planejamento.)*
- **Requisitos atendidos e pendências:** R01–R10 mapeados, modelados e com critérios verificáveis definidos em `docs/IMPLEMENTATION_PLAN.md` (0 requisitos implementados nesta etapa, conforme escopo estrito da Fase 1). Pendências: aprovação do plano pelo estudante, decisão dos 6 pontos abertos e instalação de Node.js LTS (`22.x` ou `20.x >= 20.9`) + `npm` antes da Fase 2.
- **Estado da revisão (pendente/aprovado com registro):** Aprovada pelo estudante em 2026-11-29 com os 6 ajustes registrados na Interação 2.

### Interação 2 — Fase 2: Fundação e domínio
- **Data/hora real e fuso:** 2026-11-29 10:41–10:52 (UTC-03:00)
- **Fase e objetivo:** Fase 2 — Fundação e domínio (`PROMPTS.md`): validar ambiente Node.js 24 LTS, atualizar `docs/IMPLEMENTATION_PLAN.md`, inicializar Next.js App Router + TypeScript strict + Tailwind CSS + ESLint + Vitest sem sobrescrever documentos existentes, implementar tipos, regras de domínio puras, validação Zod, persistência versionada `studycore:v1` com estado hidratável, inicializar Git local e executar lint, typecheck, testes e build.
- **Ferramenta/modelo efetivamente utilizado (se exibido):** Google Antigravity — Orchestrator (effort High)
- **Prompt exato enviado ou caminho de transcrição:**
  > *(Síntese fiel do prompt de autorização enviado na sessão)* `# StudyCore — Phase 02: Foundation & Domain` — Autorização da Fase 1 com 6 decisões aprovadas (Node.js 24 LTS, rotas pt-BR com código em inglês, médias com 2 casas decimais e vírgula preservando precisão integral, preservação de histórico de disciplinas arquivadas excluindo-as de indicadores ativos, início vazio com dados demo opt-in e `git init` local sem remoto/push solicitando identidade Git se ausente) e instrução para executar Etapas A (Preflight), B (Fundação), C (Domínio), D (Validação) e E (Documentação e evidências), parando antes da Fase 3.
- **Decisões do estudante e justificativas:**
  1. Node.js 24 LTS (`v24.22.3` + `npm 11.19.1`), excluindo Node 20 (EOL), registrado em `.nvmrc` (`24`) e `package.json` (`engines.node: ">=24.0.0"`).
  2. Rotas em pt-BR (planejadas para Fase 3) com código, tipos e identificadores em inglês.
  3. Médias apresentadas com exatamente 2 casas decimais e vírgula (`formatGradePtBR`, ex.: `8,50`, `0,00`), mantendo precisão integral nos cálculos.
  4. Disciplinas arquivadas preservam atividades, avaliações e sessões no histórico/calendário com identificação visual, ficando fora dos indicadores de disciplinas ativas.
  5. Estado inicial vazio com carregamento opcional (opt-in) de demonstração fictícia (`createDemoEnvelope`).
  6. Repositório Git local inicializado (`git init -b main`) sem remoto e sem push; nenhum commit realizado porque `user.name` e `user.email` não estão configurados no ambiente.
- **Ações e arquivos modificados:**
  - Atualização de `docs/IMPLEMENTATION_PLAN.md` com decisões aprovadas e diagnóstico atualizado do ambiente.
  - Criação de configuração base: `.nvmrc`, `package.json`, `package-lock.json`, `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.mts`.
  - Criação dos tipos (`src/types/`): `entities.ts`, `storage.ts`, `domain.ts`, `index.ts`.
  - Criação do domínio puro (`src/lib/domain/`): `dates.ts`, `grades.ts`, `archive.ts`, `study.ts`, `integrity.ts`, `dashboard.ts`, `demo-data.ts`, `index.ts`.
  - Criação da validação (`src/lib/validation/`): `schemas.ts`, `index.ts`.
  - Criação da persistência versionada (`src/lib/storage/`): `constants.ts`, `local-storage.ts`, `backup.ts`, `index.ts`.
  - Criação do estado e hidratação (`src/state/`): `studycore-reducer.ts`, `studycore-context.tsx`, `index.ts`.
  - Criação do shell mínimo (`src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/components/FoundationStatus.tsx`, `src/features/.gitkeep`).
  - Criação da suíte unitária (`tests/unit/`): `dates.test.ts`, `grades.test.ts`, `study.test.ts`, `integrity.test.ts`, `archive.test.ts`, `dashboard.test.ts`, `validation.test.ts`, `storage.test.ts`, `reducer.test.ts`.
  - Inicialização do repositório Git local (`git init -b main`) e verificação das regras do `.gitignore`.
- **Comandos executados e resultados observados:**
  - Preflight (`node -v`, `npm -v`, `npx -v`, `git --version`, `uname -m`): `node v24.22.3`, `npm 11.19.1`, `npx 11.19.1`, `git 2.50.1`, arquitetura `x86_64` (macOS `26.7.3`). `~/.gitconfig` inexistente.
  - `npm install next react react-dom zod` (fora do sandbox, apenas rede): exit `0`, 23 pacotes adicionados, `0 vulnerabilities`.
  - `npm install -D typescript @types/node @types/react @types/react-dom tailwindcss @tailwindcss/postcss postcss eslint eslint-config-next vitest jsdom` (fora do sandbox): exit `0`, 390 pacotes adicionados, `0 vulnerabilities`.
  - `npm run lint` (`eslint .`): exit `0`, sem erros ou avisos.
  - `npm run typecheck` (`tsc --noEmit`): exit `0`, sem erros.
  - `npm run test` (`vitest run`): exit `0`, 9 arquivos de teste, 31 testes aprovados em `1.16s`.
  - `npm run build` (`next build --webpack`): exit `0`, compilado em `2.6s`, checagem TypeScript em `1854ms`, páginas estáticas `/` e `/_not-found` geradas `(3/3)`.
  - `git init -b main` e `git check-ignore -v`: exit `0`; `node_modules/`, `.next/`, `.env.local`, `private/` e `*.tsbuildinfo` confirmados como ignorados.
- **Problemas reais / diagnóstico / correção / reteste (ou nenhum observado):**
  1. *Falha do Turbopack em `next build` (padrão do Next.js 16.4.6):* tanto no sandbox quanto fora dele, `next build` com Turbopack falhou ao processar `src/app/globals.css` (`TurbopackInternalError: Failed to write app endpoint /page` — worker Node encerrou antes da conexão IPC). Diagnóstico confirmado testando `npx next build --webpack` (sucesso em 5.5s). Correção aplicada: configurado `"build": "next build --webpack"` em `package.json`; retestado com `npm run build` (exit `0`).
  2. *Aviso de carregamento CJS/ESM no Vitest:* `vitest.config.ts` gerou aviso de `configLoader: 'native'`. Correção: renomeado para `vitest.config.mts` com `import.meta.dirname`; retestado com `npm run test` (exit `0`, sem avisos).
  3. *Identidade Git ausente:* `user.name` e `user.email` não configurados no sistema; nenhum commit foi criado para não inventar dados pessoais.
- **Evidências (caminhos de arquivos ou links reais):**
  - `package.json`, `package-lock.json`, `.nvmrc`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.mts`, `next.config.ts`
  - `src/types/`, `src/lib/domain/`, `src/lib/validation/`, `src/lib/storage/`, `src/state/`, `src/app/`
  - `tests/unit/*.test.ts` (31 testes passando)
  - *Implementado e verificado:* modelo de dados, regras puras de domínio, validação Zod, persistência `studycore:v1`, reducer com hidratação e shell mínimo compilando. *Ainda planejado (não implementado nem verificado nesta fase):* páginas e UI completas de R01–R09 (Fase 3), identidade visual completa/temas no navegador e inspeção desktop/mobile (Fase 4), testes E2E no navegador e capturas reais (Fases 4–5).
- **Identificadores dos commits locais realizados:** Nenhum commit realizado — aguardando nome e e-mail do estudante para configurar `git config user.name` e `user.email`.
- **Requisitos atendidos e pendências:** Fundação técnica, persistência versionada (base de R09) e regras puras de domínio (base de R01–R08) implementadas e cobertas por testes unitários. Pendências: fornecimento de identidade Git para commits locais e autorização para iniciar a Fase 3 (Funcionalidades).
- **Estado da revisão (pendente/aprovado com registro):** Aprovada pelo estudante em 2026-11-29 com ressalvas técnicas de baixa criticidade (alinhamento de `@types/node` v24 e verificação de `next dev` tratados no preflight da Fase 3).

### Interação 3 — Fase 3: Implementação Funcional
- **Data/hora real e fuso:** 2026-11-29 11:02–12:10 (UTC-03:00)
- **Fase e objetivo:** Fase 3 — Funcionalidades (`PROMPTS.md`): executar preflight e ajustes pendentes da Fase 2 (`@types/node@^24`, teste de `next dev`), instalar bibliotecas de UI/gráficos previstas, implementar o shell compartilhado e os módulos funcionais R01–R09 em rotas pt-BR integrados ao domínio puro e `useStudyCore()`, ampliar testes e validar ponta a ponta no navegador (`1440×900` e `390×844`) com capturas preliminares em `docs/evidence/screenshots/`.
- **Ferramenta/modelo efetivamente utilizado (se exibido):** Google Antigravity — Orchestrator com Gemini 4 Carbon (effort High)
- **Prompt exato enviado ou caminho de transcrição:**
  > *(Síntese fiel do prompt de autorização enviado na sessão)* `# StudyCore — Phase 03: Functional Implementation` — Autorização da Fase 3 com Gemini 4 Carbon (High): preflight (`git config`, `@types/node` v24, Webpack no build e verificação de `next dev`, reexecução de `lint`/`typecheck`/`test`/`build`), instalação de `lucide-react`, `recharts`, `@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`, `clsx`, `tailwind-merge`, implementação da estrutura compartilhada e módulos R01–R09, ampliação de testes, verificação real no navegador em `1440×900` e `390×844` e registro de evidências preliminares em `docs/evidence/screenshots/`, mais instrução complementar para prosseguir sem commits locais caso a identidade Git ainda não esteja configurada.
- **Decisões do estudante e justificativas:**
  - Prosseguir com desenvolvimento local sem commits enquanto `user.name` e `user.email` não estiverem configurados, sem inventar identidade nem alterar config global do Git.
  - Manter foco da Fase 3 na completude funcional e consistência estrutural (identidade graphite/navy + indigo funcional, sem excesso de decoração), reservando o refinamento visual e auditoria de acessibilidade aprofundados para a Fase 4.
- **Ações e arquivos modificados:**
  - *Preflight e configuração:* alinhado `@types/node` para `24.19.4`; configurado `"dev": "next dev --webpack"` em `package.json`; adicionado `agentRules: false` em `next.config.ts` e restaurado `AGENTS.md` (após `next dev` inserir bloco automático); removidos placeholders `src/components/FoundationStatus.tsx` e `src/features/.gitkeep`.
  - *Dependências instaladas:* `lucide-react@1.84.0`, `recharts@3.11.3`, `@radix-ui/react-dialog@1.3.1`, `@radix-ui/react-alert-dialog@1.2.1`, `clsx@2.1.1`, `tailwind-merge@3.7.1`.
  - *Extensões puras de domínio e utilitários:* `src/lib/utils.ts`, `src/lib/domain/colors.ts`, `src/lib/domain/calendar.ts`, `src/types/domain.ts`, `src/lib/domain/grades.ts` (`parseOptionalGradeInput`, `parsePositiveWeightInput`, `calculateSubjectAcademicSummaries`, `calculatePerformanceGradeData`), `src/lib/domain/study.ts` (`formatStudyDurationPtBR`), `src/lib/domain/index.ts`.
  - *UI reutilizável e shell (`src/components/`):* `ui/Button.tsx`, `ui/Card.tsx`, `ui/Badge.tsx`, `ui/FormControls.tsx`, `ui/ModalDialog.tsx`, `ui/ConfirmDialog.tsx`, `ui/EmptyState.tsx`, `ui/LoadingSkeleton.tsx`, `ui/index.ts`; `layout/navigation.ts`, `layout/ThemeEffect.tsx`, `layout/SkipLink.tsx`, `layout/StorageStatusBanner.tsx`, `layout/Sidebar.tsx`, `layout/MobileNavDrawer.tsx`, `layout/Header.tsx`, `layout/AppShell.tsx`, `layout/index.ts`; `src/app/layout.tsx` atualizado (sem `dangerouslySetInnerHTML`).
  - *Módulos funcionais R01–R09 e rotas pt-BR:*
    - `/` (`src/features/dashboard/DashboardView.tsx`, `src/app/page.tsx`) — R01
    - `/disciplinas` (`src/features/subjects/SubjectsView.tsx`, `src/app/disciplinas/page.tsx`) — R02
    - `/atividades` (`src/features/assignments/AssignmentsView.tsx`, `src/app/atividades/page.tsx`) — R03
    - `/avaliacoes` (`src/features/assessments/AssessmentsView.tsx`, `src/app/avaliacoes/page.tsx`) — R04
    - `/calendario` (`src/features/calendar/CalendarView.tsx`, `src/app/calendario/page.tsx`) — R05
    - `/estudos` (`src/features/study-sessions/StudySessionsView.tsx`, `src/app/estudos/page.tsx`) — R06
    - `/desempenho` (`src/features/performance/PerformanceView.tsx`, `src/app/desempenho/page.tsx`) — R07
    - `/configuracoes` (`src/features/settings/SettingsView.tsx`, `src/app/configuracoes/page.tsx`) — R08/R09
  - *Novos testes:* `tests/unit/calendar.test.ts`, `tests/unit/performance-helpers.test.ts`, `tests/integration/workflows.test.ts`.
  - *Documentação:* `docs/IMPLEMENTATION_PLAN.md` e `DEVELOPMENT_LOG.md`.
- **Comandos executados e resultados observados:**
  - `git config --local/--global user.name/email`: não configurados (`UNSET`).
  - `npm install -D @types/node@^24`: exit `0` (`@types/node@24.19.4`).
  - Preflight `npm run lint && npm run typecheck && npm run test && npm run build`: exit `0` (`31` testes em `9` arquivos, build Webpack OK).
  - `npm install lucide-react recharts @radix-ui/react-dialog @radix-ui/react-alert-dialog clsx tailwind-merge`: exit `0`, `65` pacotes adicionados, `0 vulnerabilities`.
  - Verificação pós-implementação `npm run lint && npm run typecheck && npm run test && npm run build`: exit `0` — `eslint .` limpo, `tsc --noEmit` limpo, `vitest run` com **12 arquivos / 39 testes aprovados** em `1.93s`, `next build --webpack` gerando as **8 páginas funcionais** (`/`, `/atividades`, `/avaliacoes`, `/calendario`, `/configuracoes`, `/desempenho`, `/disciplinas`, `/estudos`) e a rota interna `/_not-found` (*nota corrigida na Fase 4: o total `10/10` do log do Next.js inclui artefato interno de pré-renderização*).
  - Verificação no navegador (subagente `browser` contra `npm run dev` — `next dev --webpack` em `http://localhost:3000`):
    - **Desktop `1440×900` (Rodada 1 — Estado vazio):** Dashboard vazio exibiu ações corretas, zero erros de console, `0` falhas HTTP (`14` requisições `200`).
    - **Desktop `1440×900` (Rodada 2 — CRUD, validações, nota 0/null, atraso, arquivamento, calendário, estudos e persistência):** validou erro de nome vazio em Disciplinas, criação e edição de disciplinas, atividade atrasada (`Atrasada`) e filtros, nota `12` rejeitada, nota `0` (`0,00`), nota `8,5` (peso `2`) e sem nota (`Sem nota (—)`) resultando em média `5,67`, bloqueio de exclusão com dependências, arquivamento de `"Álgebra Linear I"` com selo `Arquivada` em `/calendario` (dezembro), sessão de `90 min` (`1h 30min`) em `/estudos` e persistência integral após `reload` em `/`, com `0` erros de console e `0` respostas HTTP 4xx/5xx.
    - **Desktop `1440×900` (Rodada 3 — Desempenho e Configurações):** verificou 2 gráficos Recharts + 2 tabelas HTML acessíveis em `/desempenho`; alternância de tema (`Escuro`/`Claro` aplicando/removendo `.dark` em `<html>`); exportação `studycore-backup-2026-11-29.json`; rejeição de `invalid-backup.json` (`schemaVersion: 99`) preservando dados intactos; importação confirmada de `valid-backup.json`; restauração dos dados demonstrativos fictícios (média geral `6,00`, `4h 30min` semanais); `0` erros de console e `0` respostas HTTP 4xx/5xx.
    - **Mobile `390×844` (Rodada 4 — Responsividade e Drawer):** verificou ausência de overflow horizontal (`html`/`body`/`header`/`main` em `375px` dentro do viewport `390px`) em `/desempenho`, `/calendario` e `/`, abertura/fechamento do `MobileNavDrawer` e navegação entre rotas; `0` erros de console e `0` respostas HTTP 4xx/5xx.
- **Problemas reais / diagnóstico / correção / reteste (ou nenhum observado):**
  1. *Falha do Turbopack em `next dev` (preflight):* `next dev` retornou HTTP `500` em `/` com `TurbopackInternalError` em `src/app/globals.css`. Correção: `"dev": "next dev --webpack"` em `package.json`; retestado no navegador (HTTP `200`, `0` erros).
  2. *Sobrescrita automática de `AGENTS.md` pelo Next.js 16:* `next dev` anexou bloco `BEGIN:nextjs-agent-rules` ao `AGENTS.md`. Correção: `agentRules: false` em `next.config.ts` e restauração de `AGENTS.md`.
  3. *Erro TypeScript em `PerformanceView.tsx` com Recharts v3:* `TooltipContentProps<number, string>` falhou no `tsc --noEmit` contra `ContentType<ValueType, NameType>`. Correção: usado `TooltipContentProps` com tipos genéricos padrão; retestado com `lint`, `typecheck`, `test` e `build` (todos exit `0`).
- **Evidências (caminhos de arquivos ou links reais):**
  - Capturas preliminares da Fase 3 em `docs/evidence/screenshots/`:
    - `docs/evidence/screenshots/phase3-preliminary-empty-desktop-1440x900.png` (Dashboard vazio, `1440×900`)
    - `docs/evidence/screenshots/phase3-preliminary-dashboard-desktop-1440x900.png` (Dashboard populado pós-CRUD e reload, `1440×900`)
    - `docs/evidence/screenshots/phase3-preliminary-performance-desktop-1440x900.png` (Gráficos e tabelas de Desempenho com dados demo, `1440×900`)
    - `docs/evidence/screenshots/phase3-preliminary-dashboard-mobile-390x844.png` (Dashboard mobile responsivo, `390×844`)
  - Testes: `tests/unit/*.test.ts` e `tests/integration/workflows.test.ts` (39 testes passando).
- **Identificadores dos commits locais realizados:** Nenhum commit realizado — identidade Git (`user.name` e `user.email`) ainda não configurada; conforme instrução complementar do estudante, o desenvolvimento prosseguiu localmente sem commits.
- **Requisitos atendidos e pendências:** R01–R09 implementados e verificados funcionalmente (testes automatizados + navegador); base de R10 atendida (responsividade, foco, labels, erros acessíveis e estados vazios), com refinamento visual definitivo, script anti-FOUC (se aprovado sem riscos) e auditoria dedicada de design/acessibilidade reservados para a **Fase 4**. Pendência de versionamento: configuração futura da identidade Git para commits locais.
- **Estado da revisão (pendente/aprovado com registro):** Aprovada pelo estudante em 2026-11-29 (autorizada a Fase 4).

### Interação 4 — Fase 4: Design e Acessibilidade
- **Data/hora real e fuso:** 2026-11-29 12:24–12:55 (UTC-03:00)
- **Fase e objetivo:** Fase 4 — Design e acessibilidade (`PROMPTS.md`): auditar visualmente as 8 páginas funcionais e as capturas da Fase 3, consolidar design system graphite/navy + indigo, corrigir flash inicial de tema sem `dangerouslySetInnerHTML`, revisar acessibilidade (WCAG AA como referência) e validar responsividade nas resoluções `1440×900`, `768×1024` e `390×844` nos temas claro e escuro, salvando evidências reais `phase4-*.png` em `docs/evidence/screenshots/`.
- **Ferramenta/modelo efetivamente utilizado (se exibido):** Google Antigravity — Orchestrator com Gemini 4 Neon (effort xHigh)
- **Prompt exato enviado ou caminho de transcrição:**
  > *(Síntese fiel do prompt de autorização enviado na sessão)* `# StudyCore — Phase 04: Professional Design & Accessibility` — Autorização da Fase 4 com Gemini 4 Neon (xHigh) no modo Orchestrator: baseline + auditoria visual, design system compartilhado, refinamento do shell e dos 8 módulos, correção do flash de tema sem `dangerouslySetInnerHTML`, revisão de acessibilidade (referência WCAG AA sem alegar conformidade integral sem auditoria completa), validação responsiva em `1440×900`, `768×1024` e `390×844` (claro e escuro), regressão (`lint`/`typecheck`/`test`/`build`), capturas `phase4-*.png` preservando `phase3-preliminary-*.png`, correção da contagem de rotas em documentação e entrega sem commits/push/deploy.
- **Diagnóstico visual e de acessibilidade inicial (observado na Fase 3):**
  1. Contraste insuficiente no botão primário em tema escuro (`dark:bg-indigo-500 dark:text-slate-950` produzia texto escuro sobre índigo médio).
  2. Sidebar permanecia escura mesmo no tema claro, com destaque de item ativo em bloco sólido pesado e colisão visual do rodapé com o badge de desenvolvimento no canto inferior esquerdo.
  3. Tokens dispersos, bordas muito arredondadas e cards aninhados dentro de cards em listas.
  4. Em mobile (`390×844`), KPIs empilhavam em coluna única ocupando toda a dobra inicial e `"Ver todas"` quebrava em duas linhas.
  5. Gráficos Recharts em `/desempenho` exibiam barras muito largas (`398px`), ticks irregulares no eixo Y (`0, 3, 6, 10`) e eixos sem adaptação semântica para o tema escuro.
  6. Flash de tema inicial antes da hidratação e perda do tema escolhido ao executar `LOAD_DEMO_DATA`.
  7. Ausência de regra explícita `prefers-reduced-motion: reduce`, ausência de `aria-controls` no gatilho do drawer mobile e ausência de `aria-label` contextual em botões repetidos de listas.
- **Decisões de design e alterações realizadas:**
  - *Design System (`src/app/globals.css`, `src/components/ui/`):* tokens semânticos unificados (`--bg-canvas`, `--bg-sidebar`, `--bg-surface`, `--bg-surface-subtle`, `--border-subtle`, `--border-strong`, `--text-primary/secondary/muted`, `--accent-primary/hover/soft-*`, `--status-*`, `--chart-*`), botão primário com texto `#FFFFFF` sobre `#4F46E5` nos dois temas, raios contidos (`6px–8px`), listas com `divide-y` sem aninhamento de cards e regra global `@media (prefers-reduced-motion: reduce)`.
  - *Tema sem flash e sem `dangerouslySetInnerHTML`:* criado `src/lib/domain/theme.ts` (`resolveEffectiveTheme`, `readThemePreferenceFromRawStorage`), script estático same-origin `public/theme-init.js` carregado com `<script src="/theme-init.js" defer />` em `src/app/layout.tsx`, fallback CSS `@media (prefers-color-scheme: dark) { :root:not(.light) }`, atualização de `src/components/layout/ThemeEffect.tsx` e preservação de `state.envelope.preferences` em `LOAD_DEMO_DATA` (`src/state/studycore-reducer.ts`).
  - *Application Shell (`src/components/layout/`):* `Sidebar.tsx` (`w-60`) harmonizada em claro e escuro com grupos lógicos (`Visão Geral`, `Acadêmico`, `Análise e Sistema`), barra vertical índigo discreta no item ativo e `pb-14` no rodapé; `Header.tsx` (`h-14`) com `aria-controls="mobile-nav-drawer"`; `MobileNavDrawer.tsx` (`id="mobile-nav-drawer"`).
  - *Módulos (`src/features/`):* Dashboard com grid `2×2` mobile / `4` colunas desktop e links `whitespace-nowrap`; Disciplinas com faixa lateral colorida, contadores nas abas e indicadores alinhados; Atividades com `divide-y`, área de toque `h-8 w-8` e `aria-label` contextual; Avaliações destacando `0,00` vs `Sem nota (—)`; Calendário com legenda clara e destaque de hoje/selecionado; Estudos com barras limpas; Desempenho com `maxBarSize={56}`, ticks `0, 2, 4, 6, 8, 10`, truncamento seguro no eixo X e tokens semânticos nos gráficos/tooltips/tabelas; Configurações em `max-w-3xl` com `Zona de perigo` destacada.
  - *Testes ampliados:* `tests/unit/theme.test.ts` (2 testes) e novo caso em `tests/unit/reducer.test.ts` validando preservação do tema em `LOAD_DEMO_DATA`.
- **Comparação antes e depois e correções responsivas:**
  - *Dashboard desktop claro/escuro (`1440×900`):* contraste alto em botões e badges, sidebar integrada ao tema claro e sem colisão no rodapé.
  - *Dashboard mobile (`390×844`):* passou de 1 coluna empilhada + `"Ver\ntodas"` quebrado para grid `2×2` compacto e links em linha única (`height: 16px`), exibindo KPIs e todas as 3 próximas entregas acima da dobra.
  - *Desempenho (`1440×900` e `390×844`):* barras passaram de `398px` para `56px` proporcionais com escala regular `0, 2, 4, 6, 8, 10` e contraste adaptado nos dois temas.
- **Comandos executados e resultados observados:**
  - Baseline pré-alterações: `npm run lint && npm run typecheck && npm run test && npm run build` -> exit `0` (`39` testes aprovados).
  - Pós-refinamento (`task-460` + reteste `npm run lint` + `task-568` final):
    - `npm run lint` (`eslint .`): exit `0`, **0 erros e 0 avisos** (após remover parâmetro `_err` não utilizado em `public/theme-init.js`).
    - `npm run typecheck` (`tsc --noEmit`): exit `0`, **0 erros**.
    - `npm run test` (`vitest run`): exit `0`, **13 arquivos, 41 testes aprovados** em `1.17s`.
    - `npm run build` (`next build --webpack`): exit `0`, **8 páginas funcionais + rota interna `/_not-found`** pré-renderizadas sem falhas.
  - Validação no navegador (`next dev --webpack` em `http://localhost:3000`, 11 rodadas):
    - **Desktop `1440×900` (Rodadas 1–9):** verificadas todas as 8 páginas em claro e escuro; persistência de `Claro` e `Escuro` após `reload` via `/theme-init.js` (HTTP `200`, `0` erros de hidratação/console); `Tab` focando `SkipLink` e `Escape` fechando modal e restaurando foco ao acionar via teclado; regressão completa de CRUD/bloqueio de exclusão/arquivamento/atrasos/nota `0,00` vs `Sem nota (—)`/calendário/estudos/gráficos `56px`/exportação/importação inválida e válida/preservação de tema ao carregar demo.
    - **Tablet `768×1024` (Rodada 10):** verificadas todas as 8 páginas funcionais em claro e escuro (`/`, `/disciplinas`, `/atividades`, `/avaliacoes`, `/calendario`, `/estudos`, `/desempenho`, `/configuracoes`), todas com largura `<= 768px` e zero overflow horizontal.
    - **Mobile `390×844` (Rodadas 10–11):** verificadas todas as 8 páginas funcionais em claro e escuro (incluindo abertura/`Escape` do `MobileNavDrawer` com `aria-controls="mobile-nav-drawer"`), todas contidas em `375px` dentro do viewport `390px` com `0` erros de console.
- **Problemas reais / diagnóstico / correção / reteste:**
  - *Aviso ESLint em `public/theme-init.js`:* `@typescript-eslint/no-unused-vars` no parâmetro `_err` do `catch`. Corrigido para `catch {}` sem parâmetro; retestado com `npm run lint && npm run typecheck && npm run test && npm run build` (0 erros, 0 avisos).
  - *Comportamento de retorno de foco ao fechar modal no Chromium/macOS:* quando aberto por clique de mouse, o foco retorna ao body; quando acionado por teclado (`Enter`), `Escape` restaura o foco diretamente ao botão disparador (`Nova disciplina`). Registrado como comportamento observado do navegador.
- **Evidências (caminhos de arquivos reais):**
  - Capturas preservadas da Fase 3: `docs/evidence/screenshots/phase3-preliminary-*.png` (4 arquivos).
  - Capturas da Fase 4 em `docs/evidence/screenshots/`:
    - `phase4-dashboard-desktop-light-1440x900.png` (Dashboard claro, `1440×900`)
    - `phase4-dashboard-desktop-dark-1440x900.png` (Dashboard escuro, `1440×900`)
    - `phase4-disciplinas-desktop-1440x900.png` (Disciplinas, `1440×900`)
    - `phase4-atividades-desktop-1440x900.png` (Atividades, `1440×900`)
    - `phase4-avaliacoes-desktop-1440x900.png` (Avaliações, `1440×900`)
    - `phase4-calendario-desktop-1440x900.png` (Calendário, `1440×900`)
    - `phase4-estudos-desktop-1440x900.png` (Estudos, `1440×900`)
    - `phase4-desempenho-desktop-1440x900.png` (Desempenho, `1440×900`)
    - `phase4-configuracoes-desktop-1440x900.png` (Configurações, `1440×900`)
    - `phase4-dashboard-mobile-390x844.png` (Dashboard mobile, `390×844`)
    - `phase4-calendario-mobile-390x844.png` (Calendário mobile, `390×844`)
- **Identificadores dos commits locais realizados:** Nenhum commit realizado — identidade Git (`user.name` e `user.email`) segue não configurada; conforme instrução do estudante, todo o trabalho permanece no workspace local sem commits.
- **Requisitos atendidos e pendências / limitações:** R01–R10 refinados e verificados visualmente e funcionalmente em 3 resoluções e 2 temas. Limitações: não foi executada auditoria formal automatizada (ex.: axe-core) nem teste com leitor de tela (VoiceOver/NVDA), portanto não se declara conformidade WCAG AA integral; scripts `dev` e `build` permanecem com `--webpack` devido à falha do Turbopack no ambiente. Aguardando revisão do estudante para autorizar a **Fase 5 — Testes e correções**.
- **Estado da revisão (pendente/aprovado com registro):** Aprovada com ressalvas pelo estudante em 2026-11-29 (auditoria formal de acessibilidade, restauração de foco e confirmação da ausência de flash de tema; autorizada a Fase 5).

### Interação 5 — Fase 5: Testes, Auditoria Formal e Hardening
- **Data/hora real e fuso:** 2026-11-29 13:00–14:05 (UTC-03:00)
- **Fase e objetivo:** Fase 5 — Qualidade, Integração e Hardening (`PROMPTS.md`): congelar escopo funcional em `R01–R10`, auditar requisitos individualmente em `docs/QA_REPORT.md`, testar persistência/recuperação de `studycore:v1` e concorrência multi-aba, auditar tema, acessibilidade (`axe-core`, contraste, foco em mouse/teclado), segurança (`npm audit`) e servidor de produção local (`next start`), corrigir falhas reais e expandir testes automatizados.
- **Ferramenta/modelo efetivamente utilizado (se exibido):** Google Antigravity — Orchestrator com Gemini 4 Carbon (effort High)
- **Prompt exato enviado ou caminho de transcrição:**
  > *(Síntese fiel do prompt de autorização enviado na sessão)* `# StudyCore — Phase 05: Quality Assurance, Integration & Hardening` — Autorização integral da Fase 5 com escopo funcional congelado (`R01–R10`): baseline (`lint`/`typecheck`/`test`/`build`, `package.json`, Node 24), matriz R01–R10 em `docs/QA_REPORT.md`, regressão completa dos 8 módulos, persistência aprofundada (`studycore:v1`, payload corrompido sem sobrescrita silenciosa, `SecurityError`/`QuotaExceededError`, round-trip JSON, abas simultâneas), auditoria de tema e acessibilidade (`axe-core`, foco em teclado/mouse, contraste), segurança/privacidade (`npm audit`), verificação em servidor de produção local (`npm run start`), expansão da suíte automatizada, evidências `phase5-*.png` preservando as 15 capturas anteriores, sem commits/push/deploy.
- **Baseline inicial observada:**
  - `node -v`: `v24.22.3`; `npm -v`: `11.19.1`; todas as dependências de `package.json` verificadas e utilizadas (`0` não utilizadas).
  - `npm audit`: `found 0 vulnerabilities`.
  - `npm run lint && npm run typecheck && npm run test && npm run build`: exit `0` (**13 arquivos / 41 testes aprovados**, `0` avisos, build `--webpack` OK).
- **Problemas reais encontrados, diagnóstico, correção e reteste (detalhes completos em `docs/QA_REPORT.md`):**
  1. **`QA-001` (Crítico — Sobrescrita de `studycore:v1` corrompido e falha de gravação pós-recuperação):** no estado `corrupted`, o Dashboard vazio disparava `LOAD_DEMO_DATA` sem confirmação, o `studyCoreReducer` aceitava mutações CRUD sem bloqueio explícito e `StudyCoreProvider` mantinha `skipNextPersistRef.current = true` após `HYDRATE_CORRUPTED` impedindo a 1ª gravação depois de resetar/importar. *Correção:* `ConfirmDialog` no `DashboardView` quando `status === "corrupted"`, guarda `CORRUPTED_BLOCKED_ACTIONS` no `studyCoreReducer` + alertas `lastActionError` nas views, bloco diagnóstico com download em `SettingsView` e `skipNextPersistRef` limitado a `result.ok === true`.
  2. **`QA-002` (Alto — Perda silenciosa entre abas simultâneas):** abas abertas não escutavam alterações de outra aba. *Correção:* listener `window.addEventListener("storage", ...)` em `StudyCoreProvider` filtrado para `STUDYCORE_STORAGE_KEY` sem loop de escrita.
  3. **`QA-003` (Médio — Risco de reversão de tema pré-hidratação):** `ThemeEffect` aplicava `"system"` enquanto `status === "loading"` e `layout.tsx` usava `<script defer />`. *Correção:* guarda `if (state.status === "loading") return;` em `ThemeEffect.tsx` e `<Script src="/theme-init.js" strategy="beforeInteractive" />` sem `dangerouslySetInnerHTML`.
  4. **`QA-004` (Médio — Restauração de foco em diálogos abertos por mouse):** no macOS/Chromium, cliques de mouse deixavam foco no `<body>` após `Escape`/`Fechar`. *Correção:* hook `useDialogFocusRestore` (`src/components/ui/useDialogFocusRestore.ts`) integrado a `ModalDialog`, `ConfirmDialog` e `MobileNavDrawer` (com fallback seguro para `#main-content` caso o disparador seja removido do DOM).
  5. **`QA-005` (Baixo — Sufixo `(Arquivada)` duplicado em selects e foco visível em `EmptyState`):** criada `formatSubjectOptionLabel` em `src/lib/domain/archive.ts` e adicionados anéis `focus-visible` nos `<Link>` de `EmptyState`.
  6. **`QA-006` (Médio — Acessibilidade detectada via `axe-core`):** input `#backup-import-input` (`sr-only`) sem rótulo acessível e `EmptyState` pulando de `<h1>` para `<h3>`. *Correção:* `aria-label` + `tabIndex={-1}` em `SettingsView.tsx` e `<h2>` em `EmptyState.tsx`.
  7. **`QA-007` (Médio — Contraste WCAG no tema claro):** `--text-muted: #64748b` apresentava `4,45:1` sobre `--bg-canvas` (`#f6f7fb`). *Correção:* ajustado para `#526075` (`5,78:1` sobre `#f6f7fb`, `6,19:1` sobre `#ffffff`, `5,56:1` sobre `#f1f4f9`).
- **Comandos executados pós-correções e resultados reais:**
  - `npm install -D axe-core` + `npm audit`: exit `0`, **`found 0 vulnerabilities`**.
  - `npm run lint` (`eslint .`): exit `0`, **`0` erros e `0` avisos**.
  - `npm run typecheck` (`tsc --noEmit`): exit `0`, **`0` erros**.
  - `npm run test` (`vitest run`): exit `0`, **16 arquivos / 56 testes aprovados** (41 preservados + 15 novos em `tests/unit/phase5-domain-edge-cases.test.ts`, `tests/integration/corrupted-storage-recovery.test.tsx` e `tests/integration/a11y-axe.test.tsx`).
  - `npm run build` (`next build --webpack`): exit `0`, static output verificado com `<link rel="preload" href="/theme-init.js" as="script"/>`.
  - Verificação em servidor de produção (`npm run start` em `http://localhost:3000`, 6 rodadas ponta a ponta):
    - R01–R10 auditados com **status `PASS`**, incluindo nota `0,00` vs `Sem nota (—)` (`5,67`), exclusão livre vs bloqueada com dependências, arquivamento, calendário bissexto `01/02/2024` e `29/02/2024` + `31/12/2026`, durações `1`/`120` e rejeição `0`/`1441`, conjunto maior (`12` disciplinas / `40` atividades / `36` avaliações / `45` sessões) em `/desempenho`, sincronização ao vivo entre `tab1` e `tab2`, restauração de foco após clique de mouse e teclado, responsividade `1440×900` e `390×844` (com drawer mobile), exportação, rejeição de importação inválida, importação válida, cancelamento/execução de limpeza e recarga em tema claro/escuro com **`0` erros de console, `0` erros de hidratação e `0` requisições HTTP falhas**.
- **Evidências (`docs/QA_REPORT.md` e `docs/evidence/screenshots/`):**
  - Relatório formal completo: `docs/QA_REPORT.md`
  - Capturas da Fase 5 (preservando todas as 15 capturas das Fases 3 e 4):
    - `docs/evidence/screenshots/phase5-prod-dashboard-desktop-1440x900.png` (Dashboard em produção `next start`, `1440×900`, tema claro)
    - `docs/evidence/screenshots/phase5-form-validation-avaliacoes-1440x900.png` (Validação de nota e peso com `aria-invalid` e `role="alert"`, `1440×900`)
    - `docs/evidence/screenshots/phase5-delete-blocked-disciplinas-1440x900.png` (Bloqueio de exclusão com dependências e opção de arquivamento, `1440×900`)
    - `docs/evidence/screenshots/phase5-invalid-import-configuracoes-1440x900.png` (Rejeição de backup inválido preservando registros, `1440×900`)
    - `docs/evidence/screenshots/phase5-reset-confirmation-configuracoes-1440x900.png` (Confirmação destrutiva de limpeza total em Configurações, tema escuro, `1440×900`)
- **Identificadores dos commits locais realizados:** Nenhum commit realizado (identidade Git local `user.name`/`user.email` não configurada; alterações mantidas apenas no workspace local sem push/deploy).
- **Limitações remanescentes:**
  - *Simulação visual de payload corrompido no navegador automatizado:* bloqueio de `page.evaluate(...)` no sandbox impediu injeção direta pelo runner do navegador; cenário integralmente coberto pelo teste de integração React 19 + `jsdom` (`tests/integration/corrupted-storage-recovery.test.tsx`).
  - *Lighthouse e leitor de tela humano:* CLI `lighthouse` ausente no ambiente local (nenhuma pontuação inventada) e sem teste humano completo com VoiceOver/NVDA (portanto não se declara conformidade integral WCAG 2.1 AA).
  - *Limitações estruturais local-first:* sem criptografia em repouso no `localStorage`, sem sincronização remota entre dispositivos e resolução *last-write-wins* para gravações simultâneas no mesmo milissegundo em abas distintas.
  - *Build com Webpack:* mantido `--webpack` em `dev` e `build` pela incompatibilidade do Turbopack no ambiente.
- **Estado da revisão (pendente/aprovado com registro):** Aprovada pelo estudante em 2026-11-29 (autorizada a Fase 6).

### Interação 6 — Fase 6: Preparação da Entrega 1.0.0
- **Data/hora real e fuso:** 2026-11-29 14:11–15:25 (UTC-03:00)
- **Fase e objetivo:** Fase 6 — Preparação da entrega (`PROMPTS.md`): consolidar a release local `1.0.0` mantendo escopo congelado em `R01–R10`, revisar consistência técnica e higiene do repositório, preparar `package.json`/`package-lock.json` (`1.0.0`), criar `CHANGELOG.md` e `docs/RELEASE_CHECKLIST.md`, reestruturar `README.md` para apresentação pública, atualizar `docs/DIARIO_DE_BORDO_TEMPLATE.md`, validar reprodutibilidade completa a partir de cópia limpa (`npm ci` até `npm run start`) e manter licenciamento/commits/publicação como pendências explícitas até autorização da Fase 7.
- **Ferramenta/modelo efetivamente utilizado (se exibido):** Google Antigravity — Orchestrator com Gemini 4 Neon (effort xHigh)
- **Prompt exato enviado ou caminho de transcrição:**
  > *(Síntese fiel do prompt de autorização enviado na sessão)* `# StudyCore — Phase 06: Release 1.0.0 Preparation` — Autorização integral da Fase 6 com Gemini 4 Neon (xHigh) no modo Orchestrator: release baseline (`lint`/`typecheck`/`test`/`build`/`npm audit` com 56 testes), revisão técnica final e documentação honesta das 7 limitações conhecidas, versionamento local `1.0.0` (`package.json`, `package-lock.json`, `CHANGELOG.md`), reestruturação profissional do `README.md` em `pt-BR` sem afirmações não verificadas ou links inexistentes, verificação de licenciamento (manter pendente sem aprovação explícita), higiene do repositório (remover caminhos absolutos locais e verificar privacidade), consolidação das evidências acadêmicas (incluindo os 11 marcos históricos e atualização de `docs/DIARIO_DE_BORDO_TEMPLATE.md`), verificação de reprodutibilidade em cópia limpa isolada (`npm ci` -> `npm run start`), criação de `docs/RELEASE_CHECKLIST.md`, validação final e entrega sem commits/tags/push/deploy.
- **Baseline inicial observada:**
  - `node v24.22.3`, `npm 11.19.1`; `npm run lint` (`0` erros/avisos), `npm run typecheck` (`0` erros), `npm run test` (`16` arquivos / `56` testes em `2.34s`), `npm run build` (`next build --webpack`, `8` rotas funcionais + `/_not-found`), `npm audit` (`found 0 vulnerabilities`).
- **Achados reais da revisão de release e correções aplicadas:**
  1. *Reprodutibilidade de `typecheck` em clone limpo (`next-env.d.ts`):* em Next.js 16, `next-env.d.ts` importa `./.next/types/routes.d.ts` e `./.next/types/root-params.d.ts`, que não existem antes do primeiro build. *Correção:* atualizado `"typecheck"` em `package.json` para `"next typegen --webpack && tsc --noEmit"` e adicionado `next-env.d.ts` ao `.gitignore`; confirmado na cópia limpa sem `.next/` prévio.
  2. *Exposição de caminho absoluto local e usuário do SO em documentação:* `DEVELOPMENT_LOG.md` (linha 36) e `docs/IMPLEMENTATION_PLAN.md` (linha 31) continham o caminho absoluto do computador local. *Correção:* sanitizados para `<workspace>/StudyCore`, preservando o relato factual sem dados pessoais do host.
  3. *Cabeçalho desatualizado em `docs/IMPLEMENTATION_PLAN.md` e distinção de prompts em `DEVELOPMENT_LOG.md`:* atualizado status da fase em `docs/IMPLEMENTATION_PLAN.md` e explicitada a distinção entre o prompt literal (Interação 1) e sínteses fiéis dos prompts de autorização recebidos na sessão (Interações 2–6).
  4. *Licenciamento:* confirmado que não houve aprovação explícita da licença MIT nem definição formal do titular de direitos autorais; mantido sem arquivo `LICENSE` e registrado explicitamente como **`PENDING`** em `README.md`, `CHANGELOG.md`, `docs/RELEASE_CHECKLIST.md` e `DEVELOPMENT_LOG.md`.
- **Consolidação dos 11 marcos de Engenharia de Prompt verificados neste diário:** descrição inicial (Interação 1), definição de arquitetura (Interações 1–2), instalação do ambiente Node.js 24 LTS (Interações 1–2), correção da falha do Turbopack com `--webpack` (Interações 2–3), implementação dos módulos R01–R09 (Interação 3), refinamento visual e tema (Interação 4), correção de tipagem do Recharts v3 (Interação 3), recuperação de armazenamento corrompido `QA-001` (Interação 5), sincronização entre abas `QA-002` (Interação 5), correções de acessibilidade `QA-004`/`QA-006`/`QA-007` (Interações 4–5) e evolução da suíte de testes (`31` -> `39` -> `41` -> `56` testes, Interações 2–5).
- **Ações e arquivos criados/modificados:**
  - Modificados: `.gitignore`, `package.json` (`version: "1.0.0"`, `description`, `typecheck` com `next typegen --webpack`), `package-lock.json`, `README.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/DIARIO_DE_BORDO_TEMPLATE.md`, `DEVELOPMENT_LOG.md`.
  - Criados: `CHANGELOG.md`, `docs/RELEASE_CHECKLIST.md`.
  - Preservados intactos: `AGENTS.md`, `PROJECT.md`, `PROMPTS.md`, `MASTER_PROMPT.md`, `.agents/skills/studycore-development/SKILL.md`, `docs/QA_REPORT.md`, todas as `20` capturas reais em `docs/evidence/screenshots/`, toda a base de código funcional e os `56` testes.
- **Verificação de reprodutibilidade em cópia limpa isolada:**
  - Copiados somente os arquivos candidatos à publicação (excluindo `.git`, `node_modules`, `.next`, `tsconfig.tsbuildinfo`, `next-env.d.ts`, `.DS_Store`, `private`, `.env*`) para diretório temporário isolado fora do workspace.
  - `npm ci`: exit `0` (`478` pacotes instalados em `8s`, `found 0 vulnerabilities`).
  - `npm run lint`: exit `0` (`0` erros, `0` avisos).
  - `npm run typecheck`: exit `0` (`next typegen --webpack && tsc --noEmit` gerou tipos de rota e validou sem erros).
  - `npm run test`: exit `0` (`16` arquivos / `56` testes aprovados em `3.12s`).
  - `npm run build`: exit `0` (`next build --webpack`, `8` páginas funcionais + `/_not-found`).
  - `npm run start -- -p 3001`: pronto em `180ms`; verificação no navegador (`http://localhost:3001`, `1440×900`) confirmou estado vazio inicial, carregamento de dados demonstrativos, todas as 8 rotas com HTTP `200`, 2 gráficos SVG Recharts (`1079×270`), persistência de tema escuro + dados após `reload`, `0` erros de console, `0` avisos de hidratação e `0` requisições com falha. Diretório temporário removido após encerrar o servidor de teste sem alterar o workspace original.
- **Identificadores dos commits locais realizados:** Nenhum commit, tag, repositório remoto, push ou deploy realizados (conforme restrições da Fase 6; identidade Git segue pendente para a Fase 7).
- **Limitações remanescentes:** mesmas 7 limitações técnicas documentadas em `README.md`, `CHANGELOG.md` e `docs/QA_REPORT.md` + 6 pendências de governança/publicação registradas em `docs/RELEASE_CHECKLIST.md`.
- **Estado da revisão (pendente/aprovado com registro):** Aprovada pelo estudante em 2026-11-29 (autorizado o handoff final da Fase 7 para publicação manual pelo operador com licença MIT e titular `ZpkDxGames`).

### Interação 7 — Fase 7: Handoff Final para Publicação Manual (v1.0.0)
- **Data/hora real e fuso:** 2026-11-29 15:33–15:40 (UTC-03:00)
- **Fase e objetivo:** Fase 7 — Handoff Final para Publicação Manual (`PROMPTS.md`): formalizar a licença **MIT** com titular `ZpkDxGames`, sincronizar metadados de licença em `package.json` e `package-lock.json`, atualizar documentação e `docs/RELEASE_CHECKLIST.md`, revisar higiene completa do workspace local `1.0.0`, executar bateria final de validação e entregar instruções objetivas para publicação manual no GitHub (`ZpkDxGames/StudyCore`, branch `main`), sem commits, tags, push ou deploy automáticos.
- **Ferramenta/modelo efetivamente utilizado (se exibido):** Google Antigravity — Gemini 4 Carbon (effort Medium)
- **Prompt exato enviado ou caminho de transcrição:**
  > *(Prompt literal enviado nesta sessão)*
  > `# StudyCore — Phase 07: Final Publication Handoff`
  > A Fase 6 foi revisada e aprovada. Está autorizada a preparação final do StudyCore 1.0.0 para publicação manual pelo operador. Decisões aprovadas: Nome do projeto `StudyCore`; Repositório planejado `ZpkDxGames/StudyCore`; Visibilidade `pública`; Branch principal `main`; Licença `MIT`; Titular dos direitos autorais `ZpkDxGames`; Versão `1.0.0`. O operador realizará pessoalmente a configuração da identidade Git, criação do repositório remoto, commits, push e eventual deploy na Vercel. Execução em 13 itens (`LICENSE` MIT copyright `2026 ZpkDxGames`, metadados em `package.json`/`package-lock.json`, atualização de `README.md`/`RELEASE_CHECKLIST.md`/`DEVELOPMENT_LOG.md`, revisão de estrutura e higiene, preservação dos 56 testes, 20 capturas, limitações e `QA-001`–`QA-007`, execução de `lint`/`typecheck`/`test`/`build`/`npm audit`, instruções objetivas de publicação manual, URLs públicas pendentes até verificação, distinção entre prompts originais disponíveis e sínteses), respeitando as restrições de não adicionar funcionalidades, não alterar arquitetura/design, não configurar Git, não criar commits/tags/remotos, não executar push/deploy e encerrar o desenvolvimento após as verificações.
- **Ações e arquivos modificados:**
  - Criado: `LICENSE` (texto oficial da licença MIT, `Copyright (c) 2026 ZpkDxGames`).
  - Modificados: `package.json` (`"license": "MIT"`), `package-lock.json` (`packages[""].license = "MIT"` via `npm install --package-lock-only --ignore-scripts`), `README.md`, `CHANGELOG.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/DIARIO_DE_BORDO_TEMPLATE.md`, `docs/RELEASE_CHECKLIST.md`, `DEVELOPMENT_LOG.md`.
  - Preservados intactos: especificações originais (`AGENTS.md`, `PROJECT.md`, `PROMPTS.md`, `MASTER_PROMPT.md`, `.agents/skills/studycore-development/SKILL.md`), código-fonte (`src/`, `public/`), `docs/QA_REPORT.md`, os `56` testes (`tests/`) e todas as `20` capturas reais (`docs/evidence/screenshots/`).
- **Comandos executados e resultados observados:**
  - `npm install --package-lock-only --ignore-scripts`: exit `0`, lockfile sincronizado (`"version": "1.0.0"`, `"license": "MIT"`).
  - Bateria final pós-edições (verificação registrada após última alteração): `npm run lint`, `npm run typecheck`, `npm run test` (`16` arquivos / `56` testes), `npm run build` (`next build --webpack`), `npm audit` (`found 0 vulnerabilities`), conferência de links/imagens relativos, `20` capturas `.png`, varredura de higiene (zero caminhos absolutos, credenciais, tokens ou dados pessoais) e checagem Git (sem commits, tags ou remotos).
- **Identificadores dos commits locais realizados:** Nenhum commit, tag, repositório remoto, push ou deploy realizados — preparação local final entregue para publicação manual exclusiva do operador.
- **Limitações remanescentes:** Mantidas integralmente as limitações técnicas documentadas na Fase 6 (`README.md`, `CHANGELOG.md`, `docs/QA_REPORT.md`); pendências restritas exclusivamente às ações manuais do operador (identidade Git, criação de `ZpkDxGames/StudyCore`, commits/push na branch `main`, deploy opcional na Vercel e preenchimento final do Diário de Bordo na Fase 8 após verificação das URLs públicas).
- **Estado da revisão (pendente/aprovado com registro):** Handoff local da versão `1.0.0` concluído e pronto para publicação manual pelo operador.

## Matriz inicial de acompanhamento
| Fase | Estado | Evidência |
|---|---|---|
| 1 Planejamento no Antigravity | Aprovada pelo estudante | docs/IMPLEMENTATION_PLAN.md |
| 2 Fundação | Aprovada pelo estudante | package.json, src/, tests/unit/ |
| 3 Funcionalidades | Aprovada pelo estudante | src/features/, src/app/, docs/evidence/screenshots/phase3-preliminary-*.png |
| 4 Design | Aprovada com ressalvas pelo estudante | src/app/globals.css, public/theme-init.js, docs/evidence/screenshots/phase4-*.png |
| 5 Validação | Aprovada pelo estudante | docs/QA_REPORT.md, tests/, docs/evidence/screenshots/phase5-*.png |
| 6 Entrega | Aprovada pelo estudante | package.json (`1.0.0`), README.md, CHANGELOG.md, docs/RELEASE_CHECKLIST.md |
| 7 GitHub | Handoff local concluído (publicação manual pelo operador) | LICENSE (MIT — ZpkDxGames), docs/RELEASE_CHECKLIST.md, workspace final `1.0.0` |
| 8 Diário de Bordo | Pendente (aguardando URL verificada pós-publicação) | docs/DIARIO_DE_BORDO_TEMPLATE.md |

---

## Ciclo pós-release — StudyCore v1.1.0 (Reconstrução de Design & UI/UX)

> **Distinção histórica:** As Interações 1–7 acima correspondem integralmente ao desenvolvimento acadêmico original da versão `1.0.0` (commit `4804a34` na branch `main`). O ciclo abaixo registra a evolução pós-release conduzida na branch isolada `feature/ui-revamp` sem alterar `main` nem os contratos funcionais `R01–R10`.

### Milestone 1 — Descoberta, Auditoria Visual e Direção Criativa
- **Data/hora real e fuso:** 2026-11-29 16:47–17:02 (UTC-03:00)
- **Branch protegida:** `feature/ui-revamp` (criada a partir da `main` em `4804a34`)
- **Ferramenta / modelo efetivamente utilizado:** Google Antigravity — Orchestrator com Gemini 4 Neon (effort xHigh), utilizando subagente navegador em modo de produção local (`npm run start` em `http://localhost:3000`).
- **Prompt efetivamente enviado (síntese fiel com referência direta à sessão):** `# StudyCore — Professional Product Design & UI/UX Reconstruction` — Autorização exclusiva do **Milestone 1** (Fases A e B + `docs/UI_REVAMP_PLAN.md` com as 20 seções obrigatórias), preservando integralmente `R01–R10`, `56` testes, `studycore:v1`, `QA-001`–`QA-007` e `main`, parando para revisão do operador antes de iniciar implementação.
- **Diagnósticos visuais reais observados no servidor de produção v1.0.0 (`next start`):**
  - *Desktop `1440×900` (estado vazio):* caixa tracejada `1136×253 px` ocupando apenas `29,98%` da altura útil de `main` (`567 px` mortos abaixo).
  - *Desktop `1440×900` (estado populado, claro e escuro):* composição repetitiva de `4` KPIs + `2` cards; `/avaliacoes` empurra `+ Nova avaliação` para `y = 374,5 px`; `/estudos` empurra `+ Registrar sessão` para `y = 552 px`; `/atividades` exibe `11` badges em `5` linhas; `/configuracoes` alinha `max-w-3xl` à esquerda deixando `385 px` vazios à direita e mostra `"Estado: ready"` em inglês; `/calendario` trunca `10` pílulas de `80,95 px` com legenda ambígua `"Hoje / Avaliação"`; `/desempenho` plota `2` barras soltas em SVG de `1079 px` com caption técnica visível (`"Tabela acessível — ..."`).
  - *Tablet `768×1024`:* zero overflow horizontal, calendário empilhado sobre detalhes (`720×662,5` + `720×156,5`).
  - *Mobile `390×844`:* defeito visual em `/` (`"Lista 3 — Integrais Múltiplas"` deixa o ponto colorido `10×10 px` órfão sozinho na linha 1); alvos de toque `< 36 px` (`28–32 px`) em controles e abas.
  - *Compact Mobile `320×568`:* **overflow real em `/configuracoes`** (botão `"Restaurar dados demonstrativos (fictícios)"` com `whitespace-nowrap` mede `335,31 px` dentro de cartão de `273 px`) e tabela 1 de `/desempenho` (`304,5 px` dentro de `239 px`).
  - *Nota de captura:* `capturePage` do webview sofreu *timeout* no ambiente (`CAPTURE_FAILED`); preservadas as `12` capturas oficiais da v1.0.0 (`4804a34`) em `docs/evidence/ui-revamp/before/`.
- **Direção recomendada:** **Direção A — *Graphite Precision* com Modo Claro Neutro Arquitetônico Calibrado Independentemente** (`#09090B` / `#121215` escuro + `#FAFAFA` / `#FFFFFF` claro, `Geist Sans` + `Geist Mono`, símbolo SVG `StudyCoreMark`, razão de contraste verificada >= `6,29:1` em ações/textos primários e >= `7,03:1` em texto atenuado).
- **Arquivos criados/modificados no Milestone 1:** `docs/UI_REVAMP_PLAN.md`, `docs/evidence/ui-revamp/before/*.png` (12 arquivos copiados de `docs/evidence/screenshots/`), `DEVELOPMENT_LOG.md` (nenhuma alteração em `src/`, `tests/`, `package.json` ou `main`).
- **Estado da revisão:** Milestone 1 concluído; aguardando aprovação explícita da direção criativa pelo operador antes de iniciar o **Milestone 2**.

---

### Milestone 2 — Fundação, Design System 2.0, Shell e Dashboard Flagship
- **Data/hora real e fuso:** 2026-11-29 17:06–17:21 (UTC-03:00)
- **Branch protegida:** `feature/ui-revamp` (`package.json` mantido em `1.0.0`, `main` intocada em `4804a34`)
- **Direção executada:** **Direção A — *Graphite Precision* com Modo Claro Arquitetônico Calibrado Independentemente**.
- **Prompt efetivamente enviado (síntese fiel com referência direta à sessão):** `# StudyCore v1.1.0 — Milestone 2: Foundation & Flagship Experience` — Autorização exclusiva do Milestone 2 em `feature/ui-revamp` para construir o Design System 2.0, empacotar `Geist`, criar identidade visual original, reconstruir `src/components/ui/`, `AppShell`/`Sidebar`/`Header`/`MobileNavDrawer` e o `Dashboard` flagship, executar ciclo real de verificação/refinamento no navegador e pausar para revisão visual do operador antes do Milestone 3.
- **Alterações implementadas:**
  - **Design System 2.0 e Tipografia Local:** Instalação de `geist@1.9.2` (`npm audit` com `0` vulnerabilidades); integração de `GeistSans` e `GeistMono` em `src/app/layout.tsx`; criação de `src/app/icon.svg`; reescrita semântica de `src/app/globals.css` (Modo Escuro `#09090B`/`#121215`/`#18181B`/`#1E1E22` e Modo Claro `#FAFAFA`/`#FFFFFF`/`#F4F4F5`, contraste verificado `>= 4,5:1` com CTAs em `#4F46E5` e destaques em `#A5B4FC`/`#4338CA`); criação de `docs/DESIGN_SYSTEM.md`.
  - **Primitivos UI (`src/components/ui/`):** Criação de `BrandMark.tsx` (`StudyCoreMark` geométrico em SVG), `PageHeader.tsx`, `MetricStrip.tsx`, `SectionHeader.tsx`, `SegmentedControl.tsx`, `StatusIndicator.tsx`, `AlertBanner.tsx` e `ChartSurface.tsx`; refinamento compatível de `Button.tsx` (com `IconButton` e quebra segura em `320 px`), `Card.tsx`, `Badge.tsx`, `FormControls.tsx`, `EmptyState.tsx`, `LoadingSkeleton.tsx`, `ModalDialog.tsx` e `ConfirmDialog.tsx`.
  - **Shell (`src/components/layout/`):** Criação de `NavigationItem.tsx` (`NavigationLinkItem`); reconstrução de `Sidebar.tsx` (`232 px`, `BrandMark`, rodapé limpo sem padding artificial), `Header.tsx` (`52 px`, seletor segmentado `Claro | Escuro | Sistema`, botão móvel `44×44 px`), `MobileNavDrawer.tsx` (`44 px` por item e restauração de foco preservada), `AppShell.tsx` (`max-w-[1240px]`) e `StorageStatusBanner.tsx` (`AlertBanner` mantendo `QA-001`).
  - **Dashboard Flagship (`src/features/dashboard/DashboardView.tsx`):** Estado vazio em duas colunas com `Fluxo recomendado` e proteção `ConfirmDialog` (`QA-001`); estado populado com `PageHeader`, `MetricStrip` unificado (4 células), grade assimétrica `7/5` (`Próximas entregas` sem ponto órfão no mobile + histograma semanal real `Ritmo de estudo na semana` via `calculateDailyStudyBreakdown` + `Panorama das disciplinas ativas` com barra proporcional `0–10` e valores em `Geist Mono`).
  - **Ciclo de Refinamento Visual pós-inspeção:** Após medição real em `http://localhost:3000`, alinhadas as alturas da linha de metadados no `MetricStrip` (`107 px` idênticos nas 4 células desktop em `1440×900`), ajustado o histograma semanal para colunas arquitetônicas de `<= 26 px` sobre eixo inferior fino (eliminando barras largas/caixas em excesso) e reforçado o contraste da trilha `0–10`.
- **Verificações e resultados reais observados:**
  - `npm run lint`: **OK** (`0` erros).
  - `npm run typecheck` (`next typegen --webpack && tsc --noEmit`): **OK** (`0` erros).
  - `npm run test`: **17 arquivos, 60 testes aprovados** (56 originais preservados com atualização dos tokens WCAG em `tests/integration/a11y-axe.test.tsx` mantendo `>= 4,5:1` + 4 novos testes em `tests/integration/milestone2-dashboard-shell.test.tsx`).
  - `npm run build` (`next build --webpack`) e `npm audit`: **OK** (todas as rotas geradas incluindo `/icon.svg`, `0` vulnerabilidades).
  - Verificação no servidor de produção local (`next start`, subagente navegador `5f0c90e8`): pré-carregamento dos 2 arquivos `font/woff2` (`200 OK`), zero erros de console e zero falhas HTTP nas **8 rotas**, drawer móvel (`44 px` de altura por link), alternância e persistência `Claro`/`Escuro`/`Sistema`, ação rápida `Concluir` atualizando indicadores (`3 -> 2`), barras do histograma `26 px`, `MetricStrip` alinhado (`285,5×107 px` em `1440×900`) e **zero overflow horizontal em `320×568`** (inclusive `/configuracoes`, corrigindo o overflow observado no Milestone 1).
- **Bloqueio transparente de captura de imagem:** O método `capturePage` do `webview_browser` sofreu *timeout* (`CAPTURE_FAILED: capturePage timed out`, `latest_screenshot: none`), e `page.evaluate` é bloqueado pelo sandbox do webview; por isso nenhum arquivo fictício foi salvo em `docs/evidence/ui-revamp/after/`.
- **Estado da revisão:** Milestone 2 concluído e verificado em código, testes e navegador; aguardando revisão e aprovação visual explícita do operador antes de iniciar o **Milestone 3**.

---

### Milestone 3 — Interface dos módulos acadêmicos
- **Data e fuso:** 2026-11-29, horário de Brasília (UTC−03:00).
- **Solicitação:** continuar o projeto a partir da conversa de planejamento, com melhorias de UI. Primeira rodada limitada aos quatro módulos acadêmicos planejados, em `release/1.1.0`, sem publicar ou alterar `main`.
- **Implementação (R02–R05 e R10):** Disciplinas ganhou filtros com estado acessível e cartões mais legíveis; Atividades ganhou ação principal em destaque, filtros agrupados e menos sinalizações redundantes; Avaliações separa médias e lançamentos, mantendo nota zero distinta de nota ausente; Calendário mostra contagens no mobile, prévias e excedente no desktop, e indica a data atual, o dia selecionado e entregas atrasadas. Não houve mudança em domínio, persistência, dependências ou versão do pacote.
- **Testes:** `npm run lint`, `npm run typecheck`, `npm run test` (18 arquivos, 64 testes aprovados) e `npm run build` aprovados. Quatro testes novos cobrem filtro de disciplinas, concluir atividade atrasada, notas zero/ausentes e navegação da agenda. O typecheck inicial apontou que os fixtures indexados podiam ser indefinidos; a preparação dos fixtures foi corrigida com `slice`/`map` antes do reteste.
- **Navegador:** build de produção local com dados fictícios; as quatro rotas não apresentaram overflow horizontal nos viewports de 320×568 e 1440×900, em claro e escuro. Verificados avanço para o próximo mês, retorno a Hoje, indicação de atraso e retorno de foco a “Nova disciplina” após Escape. Capturas foram inspecionadas no navegador, sem novos PNGs versionados.
- **Status:** mudanças locais, ainda sem commit ou deploy. Aguardando revisão visual do estudante.

---

### Milestones 4–6 — Módulos restantes, auditoria e candidata local
- **Data e fuso:** 2026-11-29, horário de Brasília (UTC−03:00).
- **Solicitação:** conduzir a conclusão da revisão de interface junto da conversa existente no navegador e do Antigravity no desktop.
- **Divisão real de trabalho:** ChatGPT no navegador revisou a direção de design e propôs a matriz de aceitação, sem editar arquivos. Antigravity implementou as views de Estudos, Desempenho e Configurações e acrescentou testes. Plexy corrigiu a hidratação de fixtures no teste axe, validou uma cópia isolada, executou a auditoria no Chrome e preparou os metadados locais de 1.1.0.
- **Verificação:** 69 testes em 19 arquivos, lint, typecheck e build aprovados. Foram verificadas 112 combinações de rota, largura e tema/estado, sem overflow da página. Confirmados gráficos, retorno de foco, cancelamento da limpeza e persistência depois da recarga. Evidência e limites em `docs/UI_REVAMP_REPORT.md`.
- **Refinamento final:** a inspeção móvel de Desempenho mostrou rótulos cortados em 320 px; o MetricStrip passou a quebrar texto e dimensionar os valores no espaço disponível. A captura que revelou o corte foi preservada em `docs/evidence/ui-revamp/after/`.
- **Status:** candidata local, aguardando revisão visual do operador. Sem commit, push, merge ou deploy.

---

### Protótipo Caderno de Semestre — Dashboard e Calendário
- **Data e fuso:** 2026-11-29, horário de Brasília (UTC−03:00).
- **Solicitação:** avançar autonomamente com o plano de refinamento, começando por Dashboard e Calendário. O trabalho ficou separado em `feature/caderno-de-semestre`, a partir do candidato de release `fd37de0`.
- **Implementação:** a agenda de sete dias reúne entregas, avaliações e minutos registrados. Entregas atrasadas ficam fixadas e podem ser concluídas no painel. As setas movem o foco pela agenda, e o link para o Calendário abre o mês e o dia escolhidos, inclusive na virada do mês. A UI não acrescenta registros, dependências ou mudanças no formato `studycore:v1`.
- **Verificação:** lint, typecheck, 71 testes em 20 arquivos e build de produção aprovados. No Chrome, 320 px e 1440 px nos temas claro e escuro, sem rolagem horizontal no Dashboard; no mobile, a agenda vem antes dos indicadores. Foram confirmados foco com ArrowRight, abertura do dia selecionado no Calendário, fallback para Hoje em data inválida e zero erros de console observados. Não houve push do protótipo.

---

### Release 2.0.0 — Caderno de Semestre

- **Data e fuso:** 2026-11-29, horário de Brasília (UTC−03:00).
- **Solicitação efetiva:** concluir o refinamento de UI/UX autonomamente e publicar a versão final no GitHub. Implementação isolada em `release/2.0.0`; sem alteração da branch acadêmica `main` ou solicitação de deploy de produção.
- **Mudanças:** identidade de papel quente/grafite, agenda semanal com status e desfazer, links com data selecionada, busca rápida Radix, mapa de oito semanas e confirmação de minutos de estudo. Motion por CSS, sem dependências novas, sem migração do envelope de dados.
- **Correções detectadas no primeiro teste:** mocks antigos de `next/navigation` não incluíam o router da busca, uma asserção fixava a cor clara anterior e o teste do histórico selecionava a primeira região de status em vez do contador de sessões. Atualizados os mocks e os alvos; mantidos os testes de contraste e contagem. O Chrome headless abortou no sandbox inicial; o mesmo roteiro passou em perfil temporário isolado com a permissão de execução apropriada.
- **Evidência:** `docs/RELEASE_2_0.md` registra a matriz no Chrome, os fluxos verificados e as capturas reais. Lint, typecheck, 75 testes em 21 arquivos e build aprovados. Dados de demonstração fictícios; sem dados pessoais.

---

### Revisão visual desktop — profundidade e cor

- **Solicitação:** conduzir a revisão visual enquanto o estudante se prepara para a prova, preservando a organização aprovada. Usar como direção as três referências anexadas, adaptando-as à proporção desktop em vez de reproduzir as telas de celular.
- **Ambiente:** Windows, checkout isolado sobre `v2.0.0`; comparação inicial pelo Chrome no grupo Study. A prévia local usa somente dados fictícios na nova origem.
- **Decisão:** manter Next.js, React, Tailwind e Radix. A mudança é de composição e linguagem visual, com ilustração vetorial original, gradiente lavanda/pêssego, profundidade dos painéis e duas colunas no Dashboard amplo. Dados e regras de domínio permaneceram intactos.
- **Correção observada:** a auditoria no Chrome real revelou que o texto visível compacto não correspondia ao nome acessível da busca e das abas da agenda. O atalho decorativo saiu do texto do botão e os nomes das abas passaram a incluir os rótulos visíveis com separação explícita entre as partes.
- **Escopo:** trabalho local; nenhuma alteração da publicação `v2.0.0`, branch `main` ou Vercel.
- **Resultado verificado:** lint, TypeScript, 75 testes, build de produção e 96 combinações no Chrome aprovados. Capturas e detalhes em `docs/DESKTOP_DEPTH_REPORT.md`.

### Controles de interação consistentes

- **Escopo:** menus de seleção, campos de data, confirmações, avisos e importação de backup. As confirmações já usavam Radix; a nova apresentação não remove nenhuma proteção contra exclusão ou substituição acidental.
- **Alterações:** menus Radix estilizados, seletor de datas com setas e digitação DD/MM/AAAA, status dispensável para backup, e área de arrastar e soltar com validação de tamanho e confirmação antes de aplicar. O seletor seguro de arquivos do navegador continua disponível ao tocar em importar.
- **Verificação:** lint, TypeScript, 75 testes, build de produção e fluxos no Chrome a 1440 px (claro) e 393 px (escuro). Confirmados filtros, seleção dentro de formulário, data por teclado/toque, cancelamento de exclusão, rejeição de backup inválido e confirmação/dismiss do backup válido. Sem implantação nesta etapa.

### Movimento e transições de página

- As rotas ganharam uma entrada breve de conteúdo; cabeçalho, navegação e estado do aplicativo permanecem montados. O template de rota usa CSS, sem nova biblioteca. Menus, diálogos e navegação móvel têm entrada e saída; botões, aba selecionada e barras do painel têm movimento curto e contextual.
- A animação não bloqueia navegação, não desloca o layout e é omitida quando a preferência do sistema é reduzir movimento. A chegada de foco não é escondida pela transição.
- Verificados lint, TypeScript, 75 testes e build. O Chrome confirmou navegação real entre rotas sem remontar o cabeçalho, entrada/saída de menus e confirmações, navegação móvel a 393 px e ausência das animações com movimento reduzido. Sem implantação nesta etapa.

---

### StudyCore 5.0 — Slice 05: Trabalho Diário (Daily Work) em `/scheduler-preview`

- **Data:** 2026-12-05 (branch local `redesign/5.0-daily-work`, criada a partir de `origin/redesign/5.0-beta` em `2f112e872c0a0ec5d7f539313ec15737f087086a`, tree `2340710f4e21812364bfd47bc729b716c2a79865`).
- **Prompt recebido (síntese fiel):** primeira fatia de migração do StudyCore 5.0 escolhida explicitamente por Tonim — *"Daily work first (recommended): class times, activities, and assessment reminders; then the remaining pages"* — restrita à prévia opt-in fictícia em memória `/scheduler-preview`, mantendo estado único autoritativo, validação/domínio reaproveitados somente em leitura, zero acesso a `localStorage`/persistência, zero alteração em rotas ou dados legados e entrega local em bundle para QA na nuvem pelo coordenador.
- **Implementação:**
  - Estado único autoritativo em `src/features/scheduler-preview/types.ts`, `src/features/scheduler-preview/engine/daily-work.ts` e `src/features/scheduler-preview/engine/reducer.ts`, projetando aulas recorrentes, blocos de estudo movíveis, atividades pendentes e avaliações datadas em `items` sem duplicatas nem entradas obsoletas (`buildEffectiveScheduleItems`).
  - Nova tela `Atividades` (`AssignmentsDailyView.tsx` + `DailyWorkConfirmDialog.tsx`) com CRUD completo em memória, validação inline via `createAssignmentInputSchema` (`@/lib/validation`), filtros de status (`Todas`/`Pendentes`/`Atrasadas`/`Concluídas`, via `isAssignmentOverdue`) e disciplina, confirmação destrutiva via Radix `AlertDialog` e sincronização ao vivo com a faixa do dia em `Planejar`.
  - Nova tela `Avaliações e lembretes` (`AssessmentsDailyView.tsx`) com lembretes determinísticos no aplicativo (janela inclusiva de 7 dias, sem notificações do navegador), alternância de âncora (`Hoje fictício 09/12` / `Dia selecionado`), painel de detalhes do mesmo registro `Assessment`, atalho `Ver na agenda`, CRUD datado validado via `createAssessmentInputSchema` + `parsePositiveWeightInput`, e aviso explícito de paridade fora do escopo (notas/médias permanecem em `/avaliacoes`).
  - Navegação real de 3 seções (`Planejar`, `Atividades`, `Avaliações`) em `SchedulerSidebar.tsx` (retrocompatível com `IdbSchedulerPreviewApp.tsx`) e na barra compacta `<1280px` em `SchedulerPreviewApp.tsx`, com histórico Voltar/Avançar (`pushState`/`popstate`) preservando estado em memória, preservação integral de `Planejar` (`>=1280px` e `<1280px` com rodapé fixo do sheet em 390 px) e link `Voltar ao StudyCore atual` (`/`).
  - Testes adicionados: `tests/unit/daily-work-preview.test.ts` e 4 novos testes de integração em `tests/integration/scheduler-preview-ui.test.tsx` (preservando intactos os 11 testes existentes). Relatório de escopo e paridade em `docs/redesign/scheduler-5.0/slice-05-daily-work.md`.
- **Verificações executadas nesta VM:**
  - `prettier --parser typescript` aprovado (exit `0`) em todos os 11 arquivos `.ts`/`.tsx` criados ou alterados (código + testes).
  - Auditorias estáticas aprovadas: zero variáveis CSS `--sc5-*` faltantes, zero imports não utilizados, zero `any`, zero `setState` síncrono em `useEffect`, zero botões com `aria-label` divergente do texto visível, zero chamadas em código de execução a `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`/`StudyCoreProvider` em `src/features/scheduler-preview/`, e zero arquivos protegidos alterados.
  - Verificação em Node 22 nos módulos puros sem dependências npm (agenda/conflito/tempo e `idb-preview`).
- **Bloqueios de ambiente (não executados nesta VM; pendentes para QA na nuvem):** `node_modules/` está ausente, `registry.npmjs.org` está bloqueado (`EAI_AGAIN`) e a VM usa Node `v22.23.5` (projeto exige `>=24.0.0`). Por isso `npm run lint`, `npm run typecheck`, `npm run test` (Vitest), `npm run build` e validação em navegador real ficaram pendentes para o coordenador na nuvem.
- **Status:** commit local apenas na branch `redesign/5.0-daily-work` (sem push, PR, merge ou deploy); aguardando QA na nuvem e revisão explícita de Tonim.
- **Correção pós-QA na nuvem (r2, 2026-12-05, sobre `7d5d10b6`):** corrigidos os 3 bloqueios apontados na execução em Node 24 (`npm run lint` exit `0`, `126/128` testes, falha de `tsc` no `build`): (1) tipagem explícita `AssignmentStatus` / `readonly Assignment[]` em `TOGGLE_ASSIGNMENT_STATUS` (`engine/reducer.ts`); (2) importação correta de `WEDNESDAY_STUDY_BLOCK_ITEM_ID` com asserções completas de mover, desfazer, sobrevivência de Daily Work e restauração (`tests/unit/daily-work-preview.test.ts`); (3) rótulo dedicado `controls.resetDailyWorkFixture` (`"Restaurar cenário inicial"`) em `i18n/pt-BR.ts`, `SchedulerSidebar.tsx` (opcional `resetLabel`, preservando `"Restaurar conflito inicial"` intacto no preview IndexedDB loopback) e `SchedulerPreviewApp.tsx`, com teste adicional confirmando restauração direta a partir de `Atividades` após edição exclusiva de atividade em desktop e compacto; removida linha em branco extra ao final de `DEVELOPMENT_LOG.md`. Verificado via `prettier --parser typescript`, `git diff --check`, auditorias estáticas e Node 22 puro; reexecução completa de `lint`/`typecheck`/`test`/`build`/navegador pendente para o coordenador na nuvem.
- **Correção de acessibilidade pós-QA na nuvem (r3, 2026-12-05, sobre `ce02cab0`, aprovada por Tonim):** (1) adicionada restauração determinística de foco (`getReturnFocusTarget` + `onCloseAutoFocus` com `preventScroll: true` e verificação `isVisibleFocusableElement`) em `DailyWorkConfirmDialog.tsx` e nos diálogos controlados de criação/edição em `AssignmentsDailyView.tsx` e `AssessmentsDailyView.tsx`: `Escape` e `Cancelar` restauram o botão acionador exato (evitando `document.activeElement = BODY`), e exclusões confirmadas movem o foco para a linha vizinha conectada ou fallback lógico (`Limpar filtros` / `Nova atividade` / `Nova avaliação`); (2) `[data-sc5-compact-bar]` em `SchedulerPreviewApp.tsx` convertido para `<header>` semântico (`banner` `xl:hidden`) contendo todos os controles compactos e `<nav aria-label="ÁREA DE ESTUDO">`, enquanto o `<header>` de cada seção foi movido para dentro do único `<main id="sc5-main-schedule">`, eliminando violações `axe` `region` sem duplicar landmarks em `1279px`/`1280px`; (3) 2 novos testes de integração adicionados em `tests/integration/scheduler-preview-ui.test.tsx`. Verificado nesta VM via `prettier --parser typescript`, `git diff --check`, auditoria estática de imports/segurança e `verify-slice-03.mjs` em Node 22; `npm run lint`, `typecheck`, `test` (Vitest — 131 testes esperados), `build` e auditoria `axe`/Chrome reais permanecem bloqueados nesta VM offline e pendentes para reexecução na nuvem pelo coordenador.

### StudyCore 5.0 — Slice 06: Ferramentas Acadêmicas (`Disciplinas`, `Estudos`, `Desempenho`) em `/scheduler-preview`

- **Data:** 2026-12-05 (branch local `redesign/5.0-academic-tools`, criada diretamente a partir do commit público verificado `origin/redesign/5.0-beta` `3e65ed4a20738fa12477e1e04d75b81e629d00a2`, tree `aad455350aa3e7124ad6c8c176c0f8e6342f38b5`).
- **Prompt recebido (síntese fiel):** próxima fatia aprovada por Tonim — *"Academic tools first: subjects, study logs, and progress"* — implementando `Disciplinas` (R02), `Estudos` (R06) e `Desempenho` (R07) em memória dentro de `/scheduler-preview`, mantendo identidade única compartilhada, proteção contra exclusão com vínculos (inclusive blocos da agenda), estudos manuais separados de blocos planejados, médias ponderadas reais com distinção entre `0,00` e `—`, zero acesso a `localStorage`/persistência, zero alteração nas rotas/dados legados e entrega em bundle local para QA na nuvem.
- **Implementação:**
  - Motor e estado compartilhado em `src/features/scheduler-preview/types.ts`, `src/features/scheduler-preview/engine/academic-tools.ts`, `src/features/scheduler-preview/engine/daily-work.ts` e `src/features/scheduler-preview/engine/reducer.ts`: vinculação das aulas/blocos base às disciplinas compartilhadas (propagando renomeio ao vivo para `Planejar`, `Atividades`, `Avaliações`, `Estudos` e `Desempenho`), proteção `canDeletePreviewSubject` abrangendo agenda + coleções de domínio, bloqueio de novos registros em disciplinas arquivadas, sessões de estudo fictícias (`270 min` na semana âncora + `50 min` na semana anterior) e amostra opt-in de notas mistas/zero (`LOAD_GRADED_PERFORMANCE_SAMPLE`, nov/2026, sem alterar lembretes de `09/12`).
  - Novas visões na casca 5.0 dentro do único `<main id="sc5-main-schedule">`: `SubjectsAcademicView.tsx` (catálogo split desktop, filtros `Ativas`/`Arquivadas`/`Todas`, badges não dependentes só de cor, confirmação bloqueada com oferta de `Arquivar disciplina` e recuperação de foco), `StudyLogView.tsx` (registro manual `1..1440` min, limites `Seg–Dom`, preservação de disciplina arquivada ao editar histórico e recuperação de foco) e `PerformanceAcademicView.tsx` (KPIs de domínio, amostra opt-in, barras estáticas seguras em movimento reduzido + tabelas semânticas equivalentes e filtro semanal por disciplina).
  - Extensão de `DailyWorkConfirmDialog.tsx`, `i18n/pt-BR.ts`, `SchedulerSidebar.tsx` (retrocompatível com `IdbSchedulerPreviewApp.tsx`) e `SchedulerPreviewApp.tsx` (6 seções no menu lateral e na barra compacta `<header data-sc5-compact-bar>` com histórico `pushState`/`popstate`).
  - Testes e documentação: `tests/unit/academic-tools-preview.test.ts` (4 suítes), atualização dos testes de barra compacta e landmarks (6 seções × 4 larguras) + novo teste ponta a ponta em `tests/integration/scheduler-preview-ui.test.tsx`, e relatório completo em `docs/redesign/scheduler-5.0/slice-06-academic-tools.md`.
- **Verificações executadas nesta VM:**
  - `prettier --parser typescript` aprovado (exit `0`) em todos os 13 arquivos `.ts`/`.tsx` criados ou alterados.
  - Auditorias estáticas aprovadas: `0` variáveis CSS `--sc5-*` faltantes (75 definidas), `0` imports não utilizados, `0` anotações `any`, `0` botões com `aria-label` contradizendo texto visível, `0` chamadas em execução a `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`/`StudyCoreProvider` em `src/features/scheduler-preview/` e `0` arquivos protegidos alterados.
  - Runtime real em Node 22 (`--experimental-strip-types`): `29/29` asserções aprovadas sobre `reducer.ts`, `academic-tools.ts`, `daily-work.ts`, `conflicts.ts`, `fixture.ts` e `@/lib/domain/{grades,study,integrity}` + `6/6` cenários em `verify-slice-03.mjs` (`60/60` corridas, `10/10` aborts).
  - `git diff --check 3e65ed4a..HEAD` limpo.
- **Bloqueios de ambiente (não executados nesta VM; pendentes para QA na nuvem):** Node `v22.23.5` (projeto exige `>=24.0.0`), `node_modules/` ausente e `registry.npmjs.org` offline (`EAI_AGAIN`). Por isso `npm run lint`, `npm run typecheck`, `npm run test` (Vitest — 136 testes esperados), `npm run build` e auditoria em Chromium/`axe-core` ficam pendentes para o coordenador na nuvem.
- **Status:** commit local apenas na branch `redesign/5.0-academic-tools` + bundle incremental verificado (sem push, PR, merge ou deploy); aguardando QA na nuvem e revisão explícita de Tonim.
- **Correção pós-QA na nuvem (r2, 2026-12-05, sobre `de822cab`, aprovada por Tonim):** corrigidos exclusivamente os 2 bloqueadores do QA independente em Node `24.22.3` + Chromium (que aprovou `lint`, `136/136` Vitest e fluxo funcional em 390 px): (1) `TimedScheduleItem.subjectId` em `src/features/scheduler-preview/types.ts` alinhado para `readonly subjectId?: string | null` compatível com `PersistedTimedScheduleItem` (eliminando `TS2430` em `persistence/types.ts:41` e `TS2345`/`TS2322` em `IdbSchedulerPreviewApp.tsx` sem editar `persistence/` ou `idb-preview/`), com guarda explícita `typeof item.subjectId === "string"` em `engine/daily-work.ts` e `engine/academic-tools.ts` + regressão unitária em `tests/unit/academic-tools-preview.test.ts`; (2) textos auxiliares dos 4 KPIs em `PerformanceAcademicView.tsx` movidos para dentro de seus respectivos `<dd>` (eliminando `<p>` irmão inválido em `<dl> > <div>` sinalizado por `axe` `definition-list` em 320 OLED e 390 Claro sem alterar layout, valores ou tabelas) + regressão de marcação em `tests/integration/scheduler-preview-ui.test.tsx`. Verificado nesta VM (Node `v22.23.5`, `node_modules/` ausente) via `prettier --parser typescript`, auditoria estática de imports/`any`/`<dl>`, `11/11` asserções reais em Node 22, `6/6` em `verify-slice-03.mjs` e `git diff --check`; `npm run lint`, `typecheck`, `test` (138 testes esperados), `build` e Chromium/`axe` reais permanecem pendentes para revalidação independente na nuvem.

### StudyCore 5.0 — Slice 07: Navegação Compacta, Movimento Proposital e Polimento de Desempenho em `/scheduler-preview`

- **Data:** 2026-12-05 (branch local `redesign/5.0-navigation-motion-performance`, criada a partir de `origin/redesign/5.0-beta` obtida via fetch somente leitura em `316d57f72bfb005948c93791ed15adb20902aecb`, tree `3f01fdf840bbcdcdeb4975e943da69cbf0ca93b8`).
- **Prompt recebido (síntese fiel):** uma rodada focada aprovada por Tonim — *"compact topbar dropdown, animation, richer colorful details, and better performance charts"* — restrita à apresentação/casca UI, estilos escopados, testes direcionados e documentação da prévia em memória `/scheduler-preview`, sem alterar motor/domínio/fixtures, `persistence/`, `idb-preview/`, rotas legadas, `src/app`, `src/lib`, `src/state`, `src/types`, dependências ou deploy.
- **Implementação:**
  - Novo `src/features/scheduler-preview/components/CompactSectionNav.tsx` integrado em `SchedulerPreviewApp.tsx`: disclosure acessível abaixo de `768 px` (`data-sc5-compact-nav-trigger` `min-h-11`, botões nativos sem `role="menu"`, rolagem/limite em viewports curtas, indicador não dependente só de cor `Atual` + `aria-current="page"`, `Escape` devolvendo foco ao trigger, clique externo, saída automática em `>=768 px`, foco útil em `#sc5-main-schedule` após troca de seção e suporte a `hashchange`/`popstate`) + barra inline de 6 seções em `768–1279 px`, garantindo exatamente um `<nav aria-label="ÁREA DE ESTUDO">` visível em `767/768` e `1279/1280`.
  - Tokens semânticos de movimento (`--sc5-dur-feedback: 130ms`, `--sc5-dur-component: 210ms`), transições interrompíveis de `opacity`/`transform` (`.sc5-disclosure-panel`, `.sc5-section-enter` somente em trocas explícitas de seção, `.sc5-bar-fill`, `.sc5-chevron-rotate`), camada Tahoe `.sc5-popover-surface` (com fallback em `prefers-reduced-transparency` e `forced-colors`), profundidade colorida harmônica em `Claro`/`Escuro`/`OLED` (102 tokens com paridade completa e canvas `#000000` preservado no OLED) em `scheduler-preview.css`, `SchedulerSidebar.tsx` e `StudyLogView.tsx`, com desligamento total de deslocamento/atraso sob `prefers-reduced-motion: reduce`.
  - Gráficos de `PerformanceAcademicView.tsx` redesenhados: escala explícita `0–10` com nota real `0,00` marcada na origem sem barra preenchida (`data-sc5-perf-zero-origin`), disciplinas sem nota (`—`) separadas fora da escala (`data-sc5-perf-ungraded-strip`), gráfico semanal de estudo com eixo Y dinâmico, linhas de grade, linha de base sólida, valores sem hover e estados `empty`/`single`/`normal`/`heavy`; remoção do `aria-label` em `<div>` genérico (eliminando `axe` `aria-prohibited-attr`), preservando `<dl>` válido (r2), valores exatos (`270 min`, `8,00`/`8,50`/`0,00`/`—`, média `5,50`) e links legados `/avaliacoes` e `/desempenho`.
  - Testes em `tests/integration/scheduler-preview-ui.test.tsx` (Test 15 atualizado para disclosure/tablet, Test 18 ampliado para `320`/`767`/`768` e +2 novos testes de regressão para disclosure e gráficos de `Desempenho`; 140 testes esperados). Relatório em `docs/redesign/scheduler-5.0/slice-07-nav-motion-performance.md`.
- **Verificações executadas nesta VM:** `prettier --parser css/typescript` (7/7 arquivos OK), auditoria estática de paridade de tokens `Claro`/`Escuro`/`OLED` (`102` tokens, `0` ausentes), `0` imports não utilizados/`any`/`role="menu"`/`<div aria-label>` genérico/`<p>` inválido em `<dl>`, `100%` cobertura `prefers-reduced-motion`, `0` acessos a armazenamento local ou arquivos fora do escopo, `verify-slice-03.mjs` (`6/6`) e `git diff --check`.
- **Bloqueios de ambiente (não executados nesta VM; pendentes para QA na nuvem):** Node `v22.23.5` (projeto exige `>=24.0.0`) e `node_modules/` ausente offline; `npm run lint`, `typecheck`, `test` (Vitest), `build`, auditoria real Chromium/`axe` (`320` a `1920`, 3 temas, movimento reduzido) e capturas de tela em `390`/`1440` ficam pendentes para validação independente na nuvem.
- **Status:** commit local apenas na branch `redesign/5.0-navigation-motion-performance` + bundle incremental verificado (sem push, PR, merge ou deploy); aguardando validação independente e revisão de Tonim.
- **Correção pós-QA na nuvem (r2, 2026-12-05, sobre `2ae80076`, aprovada por Tonim):** corrigidos exclusivamente os 2 pontos do dropdown compacto preservando `Desempenho`, movimento, dados (`270 min`, `0,00` vs `—`, `5,50`) e testes existentes: (1) continuidade de foco por teclado em `SchedulerPreviewApp.tsx` entre `767↔768` e `1279↔1280` (rastreada via `focusin`/`pointerdown` e coordenada com `mobileNavOpen` para transferir foco do trigger/opção móvel ocultos ou do botão inline/sidebar ocultos para o controle visível correspondente — preferindo o mesmo destino — mesmo após blur para `BODY` no Chromium, sem nunca roubar foco de conteúdo, diálogos ou controles visíveis); (2) clamping dinâmico pelo `visualViewport` em `CompactSectionNav.tsx` (`computeDropdownViewportLayout`, medido na abertura e atualizado em `resize`/`scroll`/`visualViewport`/`ResizeObserver`, com inversão limpa para `above` + `sc5-disclosure-in-up` em `scheduler-preview.css` quando o espaço abaixo é curto e há mais espaço acima, mantendo `320×568` em `y=204..556`, `390×400` em `y=204..388` e `667×375` em `y=140..363`); (3) 2 novos testes de regressão em `tests/integration/scheduler-preview-ui.test.tsx` (142 testes esperados). Verificado nesta VM (Node `v22.23.5`, `node_modules/` ausente) via `prettier --parser css/typescript`, auditoria estática de imports/`any`/`prefers-reduced-motion`, execução em Node 22 de `computeDropdownViewportLayout` (6 cenários) e matemática de domínio (`270 min`, `0,00` vs `—`, `5,50`), `verify-slice-03.mjs` (`6/6`) e `git diff --check`; `npm run lint`, `typecheck`, `test`, `build` e validação em Chromium/`axe` ficam pendentes para QA independente na nuvem.

### StudyCore 5.0 — Slice 08 (Split): Controles Compartilhados em `Planejar` (`/scheduler-preview`)

- **Data:** 2026-12-05 (branch local `redesign/5.0-planejar-controls`, criada diretamente sobre o beta público verificado `d103a4b2acfdfe039f200d4c7489a3e39de4a3b4`, tree `3b80ae094571e00d85d31207eb1171a057e231cb`, preservando intacta a branch r3 `redesign/5.0-shared-controls` em `762884c04b617ec850eacd3285ff07820e97f2b4`).
- **Contexto e decisão explícita de Tonim:** o piloto combinado em duas telas (`redesign/5.0-shared-controls` r3 `762884c0`) passou `144/144` na suíte Vitest em 3 execuções completas na nuvem, porém no Chromium real `390×400` escuro a 200% de zoom o dropdown customizado de `Desempenho` ainda saltava/fechava ao reabrir após o pan e não foi publicado. Tonim decidiu explicitamente: *"Keep the current dropdown and verify the other controls separately."*
- **Implementação (isolada a `Planejar`, portada de `762884c0`):**
  - Primitivos escopados em `src/features/scheduler-preview/components/primitives/`: `PreviewButton.tsx`, `PreviewStatusBanner.tsx` (sem `role="status"`/`aria-live` duplicado) e `PreviewSheetSurface.tsx` (Radix Dialog com portal temático `.sc5-root[data-sc5-theme]`, `SheetUnmountFocusGuard` dentro de `Dialog.Content` com `onContentUnmount` e `onCloseAutoFocus` sem roubo de foco).
  - Adoção em `MobileInspectorSheet.tsx`, `ConflictInspectorContent.tsx`, `.sc5-sheet-surface` em `scheduler-preview.css` (zero regras `.sc5-select-*`), e ajustes mínimos na casca em `SchedulerPreviewApp.tsx` (faixa operacional de `Planejar`, ciclo de foco `sheetTriggerKind`/`cancelPendingRescheduleFocus`/`resolveFirstVisibleFocusable` na folha móvel e cancelamento de `initialHashRafId` no cleanup).
  - `PerformanceAcademicView.tsx` (e o `<select id="sc5-perf-study-subject-filter">` nativo), `CompactSectionNav.tsx`, motor/domínio, persistência, `idb-preview/`, rotas legadas e manifestos permanecem byte a byte idênticos a `d103a4b2`.
  - Testes e documentação: todos os 142 testes originais preservados + limpeza de URL em `afterEach` + 2 regressões independentes de `Planejar` (Testes 25 e 26, total esperado 144) em `tests/integration/scheduler-preview-ui.test.tsx`, e relatório completo em `docs/redesign/scheduler-5.0/slice-08-planejar-controls.md`.
- **Verificações executadas nesta VM:** `prettier --parser typescript/css` (8/8 arquivos OK), confirmação de diff vazio em `PerformanceAcademicView.tsx`/`CompactSectionNav.tsx`/`engine`/`persistence`/`idb-preview`/`package*.json`, `0` ocorrências de `PreviewSelect`/`sc5-select`, auditoria estática (`102` tokens `--sc5-*`, `0` ausentes, `0` imports não utilizados, `0` `any`, exatamente `1` `role="status"`/`aria-live` em `SchedulerPreviewApp.tsx`), matemática de domínio em Node 22 (`270/120/90/0 min`, `5,50`, `0,00` vs `—`), `verify-slice-03.mjs` (`6/6`) e `git diff --check d103a4b2..HEAD`.
- **Bloqueios de ambiente (não executados nesta VM; pendentes para QA na nuvem):** VM offline com Node `v22.23.5` (projeto requer `>=24.0.0`), `node_modules/` ausente e sem Chromium interativo; pendentes na nuvem `npm run lint`, `typecheck`, `build`, 3 execuções completas de `npm run test` (`144/144`) e auditoria Chromium (toque, teclado, `axe-core` em telefone curto, fronteiras tablet e desktop, confirmando filtro nativo original de `Desempenho`).
- **Status:** commit local apenas na branch `redesign/5.0-planejar-controls` + bundle incremental verificado sobre `d103a4b2` (sem push, PR, merge ou deploy); aguardando QA independente na nuvem e aprovação explícita de Tonim.
- **Correção pós-QA na nuvem (r2, 2026-12-05, sobre `9bd4deb2`, aprovada por Tonim):** no candidato `9bd4deb2`, `lint`, `typecheck`, `build` e Chromium (`Planejar` com `Mover -> Desfazer -> Escape` + filtro nativo de `Desempenho`) passaram, mas 3 execuções de Vitest marcaram `143/144` no novo Teste 26 porque o seletor genérico `aside` selecionava a barra lateral de navegação em vez do inspetor. Corrigido exclusivamente em `tests/integration/scheduler-preview-ui.test.tsx` (Teste 26, zero mudanças em código de produto, CSS ou manifestos): `aside[aria-label="Detalhes do compromisso e resolução de conflitos"]` e asserção do texto real de estado vazio `"Nenhum compromisso selecionado"` (em vez de `"Selecione um bloco"`). Verificado nesta VM (Node `v22.23.5`, `node_modules/` ausente) via `prettier --parser typescript`, conferência das strings em `SchedulerPreviewApp.tsx`/`pt-BR.ts`, diff vazio em `src/`/`package*.json` e `git diff --check`; as 3 execuções completas de `npm run test` (`144/144`) sobre o commit corrigido e `lint`/`typecheck`/`build` ficam pendentes para QA independente na nuvem.

### StudyCore 5.0 — Slice 09A: Feedback de Conflito e Detalhes do Compromisso em `Planejar` (`/scheduler-preview`)

- **Data:** 2026-12-06 (branch local `redesign/5.0-conflict-feedback`, criada diretamente sobre `origin/redesign/5.0-beta` verificado em `0a17ad38457b19db9dd6dbd5ec67d5b800bc6cf3`, tree `5625bbed57aa8bec48be4851cb2c9b5273c1a037`).
- **Contexto e decisão de Tonim:** primeira fatia escolhida explicitamente por Tonim a partir do novo brief de conclusão de produto, restrita à apresentação em memória de `Planejar` em `/scheduler-preview`, testes direcionados e documentação, mantendo `Desfazer` acessível e persistente (sem temporizadores), cópia neutra em pt-BR e detalhes fiéis ao compromisso selecionado.
- **Implementação:**
  - `src/features/scheduler-preview/i18n/pt-BR.ts`: substituição de `"movido"` / `"foi movido"` por cópia neutra em pt-BR (`Novo horário de <título>: <intervalo>`) na faixa de `Planejar`, resumo do inspetor e anúncio educado único, além das legendas da nota secundária compacta e ação real `Ver detalhes de <título>`.
  - `src/features/scheduler-preview/components/ConflictInspectorContent.tsx`: cabeçalho preserva título, disciplina (`data-sc5-inspector-subject`) e horário próprio (`data-sc5-inspector-time`) como informação primária; no modo `compactChangeSummary`, mantém `Horário livre de conflitos` primário, exibe nota secundária compacta `[data-sc5-last-move-note="self"]` no evento ajustado ou `[data-sc5-last-move-note="other"]` (com botão real `[data-sc5-inspect-moved-event]`) apenas na contraparte de sobreposição anterior, e oculta a nota em compromissos não relacionados (inclusive no mesmo dia fora da faixa sobreposta ou em outro dia com título igual). Props opcionais retrógradas preservam `IdbSchedulerPreviewApp.tsx` intocado.
  - `src/features/scheduler-preview/SchedulerPreviewApp.tsx`: exatamente 1 botão `Desfazer movimentação` acionável por contexto (`[data-sc5-undo-action="banner"]` na faixa de `Planejar` no desktop e quando o modal móvel está fechado; `[data-sc5-undo-action="sheet"]` no rodapé do modal móvel enquanto aberto, ocultando o botão do banner atrás do modal e devolvendo-o imediatamente ao fechar), sem cartão verde concorrente no `<aside>` desktop, preservando 1 única região `[role="status"][aria-live="polite"]` e continuidade de foco visível em profundidade (`resolveDeeplyVisibleFocusable`) em `Mover`, `Desfazer`, `Ver detalhes`, fechamento desktop, `Escape`/`X` e `<1280 ↔ >=1280`.
  - Testes e documentação: 2 asserções concorrentes da Slice 08 atualizadas nos Testes 25 e 26 + 2 novos testes de regressão (Testes 27 e 28; 146 testes esperados) em `tests/integration/scheduler-preview-ui.test.tsx`, e relatório em `docs/redesign/scheduler-5.0/slice-09a-conflict-feedback.md`.
- **Verificações executadas nesta VM:** `prettier --parser typescript` (4/4 arquivos `.ts`/`.tsx` OK), auditoria estática (`0` imports não utilizados, `0` `any`, `0` ocorrências da palavra `"movido"` nos arquivos de apresentação/cópia, exatamente `1` `role="status"`/`aria-live` em `SchedulerPreviewApp.tsx`, diff vazio em `reducer.ts`, `types.ts`, grade semanal, navegação, `PerformanceAcademicView.tsx`, `persistence/`, `idb-preview/`, rotas legadas e `package*.json`), verificação em runtime Node 22 (`PT_BR_COPY` neutro, geometria de conflito/contraparte em `fixture.ts`/`conflicts.ts` `14:00–15:00` → `16:00–17:30`, `calculateSubjectAverage`/`formatGradePtBR` `5,50`, `0,00` vs `—`), `verify-slice-03.mjs` (`6/6`) e `git diff --check 0a17ad38..HEAD`.
- **Bloqueios de ambiente (não executados nesta VM; pendentes para QA na nuvem):** VM offline com Node `v22.23.5` (projeto requer `>=24.0.0`), `node_modules/` ausente e sem Chromium interativo; pendentes na nuvem `npm run lint`, `typecheck`, `build`, `npm run test` (`146/146`) e auditoria Chromium + `axe-core` (`390×400`, `390×844`, `767/768`, `1279/1280`, `1440×900`, 3 temas e movimento reduzido).
- **Status:** commit local apenas na branch `redesign/5.0-conflict-feedback` + bundle incremental verificado sobre `0a17ad38` (sem push, PR, merge ou deploy); aguardando QA independente na nuvem e aprovação explícita de Tonim.
- **Correção pós-QA na nuvem (r2, 2026-12-06, sobre `6b20a610`, aprovada por Tonim):** na auditoria independente na nuvem de `6b20a610`, `lint`, `typecheck`, `build` e os fluxos principais em Chromium (`Claro`/`Escuro`/`OLED`, breakpoints e 17 varreduras `axe-core`) passaram sem violações reportadas, mas foram registrados 1 bug real em `390×400` escuro e 2 falhas determinísticas na suíte Vitest (`144/146` em 3 execuções). Corrigidos estritamente os 3 pontos sem alterar motor/reducer/domínio, CSS, persistência ou `package*.json`: (1) `computeSheetLocalScrollTop` e `scrollHeadingIntoSheetViewport` em `SchedulerPreviewApp.tsx`, acionados em `handleSelectMovedEvent` antes de `focus({ preventScroll: true })`, rolando apenas `[data-sc5-sheet-surface]` o mínimo necessário (`scrollTop 130 -> 33`, posicionando o título de `y=-24.5..3.5` para `y=72.5..100.5` dentro da folha `56..400` acima do rodapé fixo, sem salto de rolagem da página e respeitando `prefers-reduced-motion` e o comportamento desktop); (2) em `tests/integration/scheduler-preview-ui.test.tsx`, atualizados Teste 5 (`:324`, preservando `focus()` prévio e validando retorno de foco para o único `[data-sc5-undo-action="banner"]` após substituição do gatilho do cabeçalho) e Teste 28 (`:2921`, selecionando `[data-sc5-inspector-body] h2` em vez do `Dialog.Title` `.sr-only` do Radix); (3) adicionado Teste 29 de regressão (`147` testes esperados) cobrindo a geometria `390×400`, foco exato em `[data-sc5-inspector-body] h2`, ausência de salto em `window.scrollTo`/`scrollBy`/`scrollY` e fronteiras de `computeSheetLocalScrollTop`. Verificado nesta VM (Node `v22.23.5`, `node_modules/` ausente) via `prettier --parser typescript`, auditoria estática (`0` imports não utilizados, `0` `any`, `0` `scrollIntoView`, `1` `role="status"`/`aria-live`), execução em Node 22 da lógica geométrica `computeSheetLocalScrollTop` (5 cenários) e `git diff --check 6b20a610..HEAD`; `npm run lint`, `typecheck`, `build`, `npm run test` (`147/147`) e reteste em Chromium `390×400` ficam pendentes para QA independente na nuvem.
