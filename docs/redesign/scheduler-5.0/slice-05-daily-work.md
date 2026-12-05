# StudyCore 5.0 — Slice 05: Trabalho Diário (Daily Work) em `/scheduler-preview`

- **Data:** 2026-12-05
- **Branch local:** `redesign/5.0-daily-work`
- **Base verificada (`origin/redesign/5.0-beta`):** commit `2f112e872c0a0ec5d7f539313ec15737f087086a` (tree `2340710f4e21812364bfd47bc729b716c2a79865`)
- **Escopo aprovado por Tonim:** *"Daily work first (recommended): class times, activities, and assessment reminders; then the remaining pages"* — exclusivamente na prévia opt-in fictícia em memória `/scheduler-preview`, preservando todas as rotas legadas, o link `Voltar ao StudyCore atual` e os dados locais existentes (sem migração de dados, sem push, sem PR e sem deploy).

---

## 1. Arquitetura de estado único e regras compartilhadas

Para evitar divergência entre agenda, atividades e lembretes de avaliação — sem duplicar regras de negócio nem montar `StudyCoreProvider` — a prévia opera sobre **um único estado autoritativo em memória** (`SchedulerPreviewState` gerenciado por `schedulerPreviewReducer`):

- **Entidades autoritativas (somente-leitura dos contratos existentes em `@/types`):**
  - `baseScheduleItems`: aulas recorrentes fixas e blocos de estudo movíveis (`createFictionalWeekFixture()`).
  - `subjects`: 4 disciplinas fictícias ativas (`Cálculo II`, `Estruturas de Dados`, `Banco de Dados`, `Matemática Discreta`).
  - `assignments`: 4 atividades fictícias (`Assignment`), cobrindo atrasada (`Lista 04 — Séries e Integrais`, `2026-12-07`), pendentes (`Roteiro de normalização`, `2026-12-10`; `Lista 05`, `2026-12-11`) e concluída (`Resumo de grafos`, `2026-12-08`).
  - `assessments` + `assessmentScheduleMeta`: 3 avaliações datadas (`Assessment`), sendo 2 futuras dentro da janela de 7 dias (`Prova de cálculo`, `2026-12-11` `11:00–12:30` B204; `Defesa prática — Lab 3`, `2026-12-15` `15:00–16:30` Lab 3) e 1 anterior já avaliada (`Prova 1 — Estruturas`, `2026-11-18`, nota `8,50`, exibida somente em leitura).
- **Projeção determinística sem duplicatas (`buildEffectiveScheduleItems`):**
  - Toda mutação em aulas/blocos, atividades ou avaliações recompõe `items` a partir da fonte única.
  - Atividades **pendentes** são projetadas na faixa de entregas do dia (`allDay: true`); concluir, alterar a data de entrega ou excluir remove/move o marcador imediatamente sem deixar entradas obsoletas na agenda. Reabrir recoloca a entrega no dia correspondente.
  - Avaliações datadas são projetadas em `Planejar` (bloco com horário quando há `assessmentScheduleMeta`, ou faixa do dia caso contrário) e alimentam os lembretes no aplicativo a partir do **mesmo registro `Assessment`**.
- **Validação e domínio reaproveitados sem edição de arquivos protegidos:**
  - `@/lib/validation`: `createAssignmentInputSchema`, `createAssessmentInputSchema`.
  - `@/lib/domain`: `isAssignmentOverdue`, `isDateWithinRange`, `addDaysToLocalDate`, `parseLocalDateParts`, `parsePositiveWeightInput`, `formatLocalDatePtBR`, `formatGradePtBR`, `getActiveSubjects`, `formatSubjectOptionLabel`.
- **Relógio fictício determinístico e recarga da página:**
  - Data de referência padrão: `FIXTURE_TODAY = "2026-12-09"` (`America/Sao_Paulo`, formato 24h).
  - Na tela `Avaliações e lembretes`, o estudante pode alternar a âncora de cálculo dos lembretes entre `Hoje fictício (09/12)` e `Dia selecionado` na agenda para inspecionar o recálculo determinístico na janela inclusiva de 7 dias (`[âncora, âncora + 7]`), sem permissões de notificação do navegador ou push.
  - **Recarga (`F5`) e isolamento:** nenhum dado é lido ou gravado em `localStorage`, `sessionStorage` ou IndexedDB nesta rota; recarregar a página descarta as edições em memória e retorna ao estado inicial opt-in. A navegação interna (`Planejar` ↔ `Atividades` ↔ `Avaliações`) sincroniza `history.pushState` / `popstate` com hash (`#planejar`, `#atividades`, `#avaliacoes`), mantendo 100% das alterações em memória ao usar Voltar/Avançar do navegador.

---

## 2. Checklist de Paridade (8 módulos legados × Prévia 5.0 Daily Work)

| Rota legada | Módulo legado | Status na prévia 5.0 (`/scheduler-preview`) | Comportamento explícito e limites |
| --- | --- | --- | --- |
| `/` | Dashboard (visão geral) | **Não migrado (preservado no legado)** | Link `Voltar ao StudyCore atual` preservado na barra lateral desktop (`>=1280px`) e na barra compacta (`<1280px`). |
| `/disciplinas` | Disciplinas (CRUD + arquivamento) | **Somente-leitura na prévia** | 4 disciplinas fictícias usadas nos seletores e filtros de Atividades e Avaliações; cadastro/edição/arquivamento permanecem em `/disciplinas`. |
| `/atividades` | Atividades (CRUD + filtros + atraso) | **Implementado no Daily Work (em memória)** | Criar, editar, concluir, reabrir e excluir (com diálogo acessível Radix `AlertDialog`), filtros por status (`Todas`, `Pendentes`, `Atrasadas`, `Concluídas`) e disciplina, validação Zod inline e sincronização ao vivo com a faixa do dia em `Planejar`. |
| `/avaliacoes` | Avaliações (datas + notas/médias) | **Parcial: datas e lembretes no Daily Work** | Lembretes no app (próximos 7 dias), painel de detalhes do registro exato, atalho `Ver na agenda`, e criar/editar/excluir avaliação datada em memória. **Fora do escopo (aviso explícito com link para `/avaliacoes`):** lançamento/edição de notas e cálculo de médias ponderadas. |
| `/calendario` | Calendário mensal + grade | **Substituído na prévia por `Planejar` semanal/diário** | Grade semanal em `>=1280px` + inspetor fixo e agenda diária + faixa semanal + sheet acessível com rodapé fixo em `<1280px`; resolução de conflito (`14:00–15:00` → `16:00–17:30`) e desfazer preservados integralmente. Calendário mensal completo permanece em `/calendario`. |
| `/estudos` | Sessões de estudo (registro de minutos) | **Não migrado (preservado no legado)** | Blocos de estudo planejados aparecem em `Planejar`; registro histórico de minutos concluídos permanece em `/estudos`. |
| `/desempenho` | Desempenho (gráficos e médias) | **Não migrado (preservado no legado)** | Gráficos Recharts e análise de desempenho permanecem em `/desempenho`. |
| `/configuracoes` | Configurações, tema persistente e backups | **Não migrado (preservado no legado)** | Tema `Claro`/`Escuro`/`OLED` na prévia é estritamente efêmero em memória; backups, restauração e preferências persistentes permanecem em `/configuracoes` (e `/scheduler-preview/local` segue intacto sob seu guard). |

---

## 3. Arquivos criados e alterados

### Criados
- `src/features/scheduler-preview/engine/daily-work.ts` — fixture Daily Work determinística, projeção única `buildEffectiveScheduleItems`, lembretes determinísticos `computeAssessmentReminders`, formatação `formatReminderTimingPtBR`, filtro/ordenação `filterAndSortAssignments` e validação via Zod/domínio (`validateDailyAssignmentInput`, `validateDailyAssessmentInput`).
- `src/features/scheduler-preview/components/DailyWorkConfirmDialog.tsx` — diálogo de confirmação destrutiva via `@radix-ui/react-alert-dialog` com escopo de tema `.sc5-root`.
- `src/features/scheduler-preview/components/AssignmentsDailyView.tsx` — visualização completa de Atividades com opt-in vazio, filtros de status/disciplina, modal criar/editar com validação inline, concluir/reabrir, exclusão confirmada e atalho `Ver na agenda`.
- `src/features/scheduler-preview/components/AssessmentsDailyView.tsx` — visualização de Avaliações e Lembretes com alternância de âncora (`Hoje fictício` / `Dia selecionado`), cartões de lembrete ligados ao registro real, painel de detalhes, atalho `Ver na agenda`, modal criar/editar, exclusão confirmada e aviso explícito de paridade fora do escopo.
- `tests/unit/daily-work-preview.test.ts` — testes unitários para projeção única, lembretes em múltiplas datas e fronteiras de 7 dias, filtros/atraso, validação Zod/peso e reducer (`LOAD`, CRUD, `JUMP_TO_SCHEDULE_DATE`, conflito/desfazer, `RESET`, `CLEAR`).
- `docs/redesign/scheduler-5.0/slice-05-daily-work.md` — este relatório de escopo, paridade e QA.

### Alterados
- `src/features/scheduler-preview/types.ts` — novos tipos (`DailyWorkSection`, `AssessmentScheduleMeta`, `AssessmentReminder`) e ações Daily Work no estado/reducer.
- `src/features/scheduler-preview/engine/reducer.ts` — estado único autoritativo recomputando `items` em toda mutação de aulas/blocos, atividades e avaliações.
- `src/features/scheduler-preview/i18n/pt-BR.ts` — rótulos `Atividades`, `Avaliações` e breadcrumbs em `brand` (mantendo todas as chaves anteriores intactas).
- `src/features/scheduler-preview/components/SchedulerSidebar.tsx` — navegação opcional de 3 seções (`Planejar`, `Atividades`, `Avaliações`) com contadores ao vivo e botão de restauração; 100% retrocompatível com `IdbSchedulerPreviewApp.tsx` (que não foi tocado).
- `src/features/scheduler-preview/SchedulerPreviewApp.tsx` — barra compacta `<1280px` com 3 abas reais, integração das 3 seções, histórico Voltar/Avançar (`pushState`/`popstate`) preservando estado em memória, e preservação integral da tela `Planejar`.
- `tests/integration/scheduler-preview-ui.test.tsx` — 4 novos testes de integração preservando intactos os 11 testes existentes.
- `DEVELOPMENT_LOG.md` — registro factual da etapa.

### Camadas protegidas verificadas sem alterações
- Zero mudanças em `src/app/` (exceto nenhum arquivo tocado), `src/state/`, `src/lib/domain/`, `src/lib/storage/`, `src/lib/validation/`, `src/types/`, `package.json`, `package-lock.json`, `src/features/scheduler-preview/idb-preview/`, `src/features/scheduler-preview/persistence/` ou configuração Vercel.

---

## 4. Verificação executada nesta VM vs. bloqueios de ambiente

### Executado e aprovado nesta VM
- **Verificação de base e integridade Git:** `origin/redesign/5.0-beta` verificado em `2f112e872c0a0ec5d7f539313ec15737f087086a` (tree `2340710f4e21812364bfd47bc729b716c2a79865`); diff restrito exclusivamente a `src/features/scheduler-preview/`, `tests/`, `docs/redesign/scheduler-5.0/` e `DEVELOPMENT_LOG.md`.
- **Análise sintática AST (Prettier `--parser typescript`):** 100% aprovado em todos os arquivos `.ts` e `.tsx` criados/alterados (incluindo os dois arquivos de teste).
- **Auditoria estática de CSS, imports, hooks React 19, tipos estritos e segurança:**
  - Zero variáveis `--sc5-*` inexistentes; zero imports não utilizados; zero `any`.
  - Zero `setState` síncrono em `useEffect`; zero chamadas impuras em render.
  - Zero botões com texto visível sobrescrito por `aria-label` divergente (proteção WCAG 2.5.3).
  - Zero referências em código de execução a `localStorage`, `sessionStorage`, `window.confirm`, `window.alert` ou `StudyCoreProvider` em `src/features/scheduler-preview/`.
- **Testes unitários em Node 22 para módulos livres de pacotes npm:** módulos puros de agenda/tempo/conflito e `idb-preview` validados em execução direta sem erros (módulos que importam `zod` requerem `node_modules/`).

### Bloqueado nesta VM (executar na nuvem pelo coordenador)
- `node_modules/` está ausente e o acesso a `registry.npmjs.org` é bloqueado (`EAI_AGAIN`), além de Node `v22.23.5` vs. requisito `>=24.0.0`. Por isso, **não foram executados nesta VM**:
  - `npm run lint`
  - `npm run typecheck`
  - `npm run test` (Vitest — espera-se 119 testes anteriores + novos testes em `daily-work-preview.test.ts` e `scheduler-preview-ui.test.tsx`)
  - `npm run build`
  - Inspeção ao vivo no Chrome/Playwright em servidor Next.js

---

## 5. Roteiro de QA em navegador real para o coordenador

1. **Verificações automáticas na nuvem:** `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
2. **Viewports e temas (`Claro`, `Escuro`, `OLED` + `prefers-reduced-motion: reduce`):**
   - `320×568`, `390×844`, `768×1024`, `1024×900` (`<1280px`): conferir barra compacta com 3 seções (`Planejar`, `Atividades`, `Avaliações`), zero overflow horizontal, agenda diária na primeira pintura em `Planejar` e rodapé fixo (`sc5-sheet-sticky-footer`) visível ao abrir `Revisar conflito` em `390×844`.
   - `1280×800`, `1440×900`, `1920×1080` (`>=1280px`): conferir grade semanal + inspetor fixo intactos em `Planejar`, navegação lateral de 3 seções e zero violações `axe-core` (incluindo `label-content-name-mismatch`).
3. **Fluxos funcionais Daily Work:**
   - Estado inicial opt-in vazio nas 3 seções; zero leituras/escritas em `localStorage`.
   - `Atividades`: criar com título vazio (erro inline Zod), criar atividade para `2026-12-09`, verificar aparição em `Planejar`, editar data/título, concluir (desaparece de `Planejar` sem resíduo), reabrir, filtrar `Atrasadas` (`Lista 04 — Séries e Integrais`), cancelar e confirmar exclusão via `AlertDialog` (inclusive tecla `Escape`).
   - `Avaliações`: verificar lembretes em `09/12/2026` (`Prova de cálculo — Em 2 dias`, `Defesa prática — Lab 3 — Em 6 dias`; `Prova 1 — Estruturas` fora dos lembretes), abrir detalhes do mesmo registro, acionar `Ver na agenda` (`2026-12-11`), alternar âncora para `Dia selecionado` (`Prova de cálculo` passa a `Hoje`) e testar criar/editar/excluir avaliação.
   - Voltar/Avançar do navegador entre `#planejar`, `#atividades` e `#avaliacoes` preservando edições em memória; `Restaurar cenário inicial` revertendo tudo; recarga (`F5`) redefinindo o cenário efêmero; `Voltar ao StudyCore atual` (`/`) preservando o app legado intacto.

---

## 6. Próximo portão

Aguardando **verificação de QA na nuvem pelo coordenador** (`lint`, `typecheck`, `test`, `build` e matriz real no Chrome) e **aprovação explícita de Tonim** antes de iniciar as páginas restantes ou qualquer trabalho de persistência/migração de dados.

---

## 7. Correção pontual pós-QA na nuvem (r2 sobre `7d5d10b6`)

Na primeira execução na nuvem em Node 24 (`npm run lint` exit `0`, `126/128` testes aprovados, `npm run build` com webpack OK e falha em `tsc`), foram identificados e corrigidos 3 bloqueios objetivos (mais 1 aviso de `git diff --check`):

1. **Tipagem estrita em `TOGGLE_ASSIGNMENT_STATUS` (`src/features/scheduler-preview/engine/reducer.ts`):** anotados `nextStatus: AssignmentStatus` e `(item): Assignment` (`readonly Assignment[]`) usando os tipos já declarados em `@/types`, eliminando o alargamento de `status` para `string` sem alterar o comportamento em execução.
2. **Identificador de fixture no teste unitário (`tests/unit/daily-work-preview.test.ts`):** substituído o import inexistente `WEDNESDAY_STUDY_ITEM_ID` pela constante real `WEDNESDAY_STUDY_BLOCK_ITEM_ID` de `engine/fixture.ts`, mantendo e reforçando as asserções de que mover zera o conflito, desfazer restaura o conflito, os registros de Daily Work sobrevivem a ambos e `RESET_FIXTURE` reinstaura o cenário completo.
3. **Rótulo transparente de restauração em Daily Work sem alterar o preview IndexedDB loopback (`i18n/pt-BR.ts`, `SchedulerSidebar.tsx`, `SchedulerPreviewApp.tsx`, `tests/integration/scheduler-preview-ui.test.tsx`):** mantido `controls.resetFixture` (`"Restaurar conflito inicial"`) intocado para `IdbSchedulerPreviewApp.tsx`, adicionado `controls.resetDailyWorkFixture` (`"Restaurar cenário inicial"`) e a prop opcional `resetLabel` em `SchedulerSidebar.tsx` (e `aria-label` correspondente na barra compacta `<1280px`). Adicionado teste de integração comprovando que a restauração funciona diretamente em `Atividades` após edição exclusiva de atividade (sem movimentação de conflito prévia) tanto em desktop (`1440px`) quanto em compacto (`390px`), preservando intactas todas as asserções anteriores.
4. **Higiene Git (`DEVELOPMENT_LOG.md`):** removida a linha em branco extra ao final do arquivo sinalizada por `git diff --check`.

---

## 8. Correção de acessibilidade pós-QA na nuvem (r3 sobre `ce02cab0`)

Aprovada explicitamente por Tonim (*"Fix the accessibility issues before publishing (recommended)"*) após a passagem limpa do r2 (`lint`, `typecheck`, `build`, 129 testes e 8 larguras no Chrome):

1. **Recuperação determinística de foco nos diálogos controlados (`DailyWorkConfirmDialog.tsx`, `AssignmentsDailyView.tsx`, `AssessmentsDailyView.tsx`):**
   - **Causa raiz:** `DailyWorkConfirmDialog` (`AlertDialog.Root`) e os modais controlados de criação/edição (`Dialog.Root`) não utilizam `<Trigger>` interno, fazendo o `onCloseAutoFocus` padrão do Radix restaurar foco em `null` (`document.body`) ao pressionar `Escape` ou clicar em `Cancelar`, e também ao excluir a linha acionadora.
   - **Correção:** adicionados `getReturnFocusTarget` + `onCloseAutoFocus` com `focus({ preventScroll: true })` e utilitários compartilhados `isVisibleFocusableElement` / `resolveFirstVisibleFocusable` em `DailyWorkConfirmDialog.tsx` (mesmo padrão seguro de `MobileInspectorSheet.tsx`, sem timers ou listeners globais).
   - **Comportamento:** `Escape` ou `Cancelar` devolve o foco ao botão `Excluir` exato que abriu o diálogo (tanto em `Atividades` quanto em `Avaliações`), mantendo o foco inicial seguro em `Cancelar` e contenção de `Tab`. Em exclusão confirmada, como o botão acionador é removido do DOM, o foco segue para o vizinho lógico conectado (próxima linha → linha anterior → `Limpar filtros` quando vazio filtrado → `Nova atividade` / `Nova avaliação`). O mesmo padrão foi aplicado aos diálogos controlados de criar/editar em ambas as telas.
2. **Semântica de landmarks na barra compacta `<1280px` (`SchedulerPreviewApp.tsx`):**
   - **Causa raiz:** em `390×844`, `[data-sc5-compact-bar]` era uma `<div>`, deixando marca/voltar/fictícios e controles de tema fora de qualquer landmark (`axe` regra `region`).
   - **Correção:** `[data-sc5-compact-bar]` passou a ser um `<header>` semântico (`banner` top-level com `xl:hidden`), contendo a barra de utilidades e o `<nav aria-label="ÁREA DE ESTUDO">`. O `<header>` de título de cada seção foi movido para dentro de um único `<main id="sc5-main-schedule">` (deixando de atuar como segundo `banner`). Assim, todos os controles ficam dentro de landmarks legítimos, há exatamente um `<main>` e um `<nav>` visível por viewport (`320`, `390`, `1024`, `1279`, `1280`, `1440`), sem duplicação entre mobile e desktop nem alteração visual.
3. **Testes adicionados (`tests/integration/scheduler-preview-ui.test.tsx`):** 2 novos testes cobrindo `document.activeElement` em `Escape`, `Cancelar`, exclusão confirmada (vizinho lógico e fallback em filtro vazio / lista vazia), `Escape` em modal de criação, e invariantes de landmarks em `390`, `1279`, `1280` e `1440` nas 3 seções, preservando todos os 16 testes anteriores intactos.
