# StudyCore 5.0 — Slice 11D: `Dashboard` (R01) e `Calendário mensal` (R05) sobre o IndexedDB em `/scheduler-preview/local`

- **Data:** 2026-12-06
- **Branch local:** `redesign/5.0-persistent-daily-work`
- **Base / parent exato:** `ea38f9d77a686694e0ec1560bd91795e1fba34ec` (tree `d12f8be22dbd05a7a3b1627435ab08b437961bd3` — Slice 11C r2)
- **Autorização de fase e requisitos (`AGENTS.md`, `PROJECT.md`, `studycore-development`):** escopo explicitamente aprovado por Tonim exclusivamente para conectar **`Dashboard` (R01)** e **`Calendário mensal` (R05)** em modo somente leitura sobre o snapshot IndexedDB já confirmado em `/scheduler-preview/local` — preservando `Planejar` como seção padrão e sua grade semanal intacta, sem nova fonte de verdade, sem alterações em `controller.ts`, `driver.ts`, `guard.ts`, `persistence/*`, `src/lib/{domain,storage,validation}`, `src/state`, `src/types`, rotas legadas, demo público `/scheduler-preview`, tema persistido, dependências ou Vercel, e sem transferência guiada, push, PR, merge ou deploy.

---

## 1. Arquitetura e Alterações Realizadas

Todas as alterações de produto permaneceram estritamente dentro de `src/features/scheduler-preview/idb-preview/`:

1. **Seletores puros e navegação de teclado APG co-localizados (`src/features/scheduler-preview/idb-preview/local-overview-selectors.ts` — novo):**
   - `selectLocalDashboardModel(record, today, upcomingLimit)`: reutiliza literalmente `calculateDashboardMetrics`, `calculatePerformanceGradeData` e `getWeekBounds` de `@/lib/domain`, diferenciando `0,00` (`hasZeroOverallAverage`) de ausência (`null` / `—`), excluindo disciplinas arquivadas da média geral e da fila de entregas ativas, e somando somente sessões reais de `academic.studySessions` na semana civil `Seg–Dom` (jamais contando blocos planejados de `schedule.items`).
   - `selectMonthlyCalendarModel(record, year, month, today, selectedDate)`: reutiliza literalmente `buildCalendarMonthCells` e `formatMonthYearPtBR` de `@/lib/domain`, organizando as células em semanas completas de 7 colunas `Seg–Dom` (preservando viradas de ano e anos bissextos como `29/02/2024`) e expondo entregas e avaliações por data civil exata.
   - `computeCalendarKeyMove(currentDate, key, shiftKey)` e `shiftLocalDateByMonthsClamped(date, deltaMonths)`: implementam navegação pura WAI-ARIA APG (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`, `PageUp`, `PageDown`, `Shift+PageUp`, `Shift+PageDown`, com clamp seguro em meses mais curtos/bissextos e retorno `null` para `Tab` para nunca prender o foco).
2. **`Dashboard` somente leitura (`src/features/scheduler-preview/idb-preview/LocalDashboardView.tsx` — novo):**
   - Aguarda hidratação/leitura inicial confirmada (`loadingDb === true` exibe `[data-sc5-dashboard-loading="true"]` sem renderizar zeros falsos).
   - Exibe estado vazio claro quando não há registros (sem injetar demonstração automática; opção `Carregar semana fictícia` permanece opt-in).
   - Renderiza os 4 cartões R01 (`Disciplinas ativas` + nota de arquivadas, `Atividades pendentes` + atrasadas/arquivadas, `Média das disciplinas com nota` distinguindo `0,00` de `—`, `Estudado na semana (Seg–Dom)` somente de sessões reais), fila ordenada de `Próximas entregas` (sem depender apenas de cor: ícones + rótulos de prioridade/atraso) e atalhos internos exclusivamente para seções 5.0 (`Calendário mensal`, `Planejar`, `Disciplinas`, `Atividades`, `Avaliações`, `Estudos`, `Desempenho`), nunca para edição legada.
3. **`Calendário mensal` somente leitura (`src/features/scheduler-preview/idb-preview/LocalMonthlyCalendarView.tsx` — novo):**
   - Aguarda `loadingDb` sem piscar mês vazio falso; exibe cabeçalho mensal com controles `Mês anterior`, `Hoje`, `Próximo mês`, resumo de entregas/avaliações do mês e legenda não dependente de cor (`E` = Entregas, `A` = Avaliações).
   - Grade mensal com semântica WAI-ARIA APG (`role="grid"`, `role="row"`, `role="columnheader"`, `role="gridcell" aria-selected`, `tabIndex` móvel único `0`/`-1` sem prender `Tab`), foco sincronizado pós-commit via `useEffect` (inclusive ao atravessar meses/virada de ano/bissexto) e anúncio de mudança de mês na região única `role="status"` via `onAnnounce`.
   - Painel de detalhes do dia selecionado (`[data-sc5-calendar-day-panel]`) com suporte legível para múltiplos registros no mesmo dia, títulos/descrições longas (`break-words`), status (`Pendente`/`Atrasada`/`Concluída`), notas (`0,00` vs `Sem nota (—)`), pesos, indicador de disciplina arquivada e atalhos internos 5.0 (`Ver em Planejar`, `Abrir Atividades`, `Abrir Avaliações`), responsivo em desktop e `320–390px`, compatível com temas Claro/Escuro/OLED e `prefers-reduced-motion`.
4. **Integração no shell local (`LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`):**
   - Adicionadas as seções `"dashboard"` (`Dashboard`) e `"calendar"` (`Calendário`) na navegação desktop (`data-sc5-idb-nav-section="dashboard"|"calendar"`) e compacta (`data-sc5-idb-compact-nav="dashboard"|"calendar"`, `grid-cols-2 sm:grid-cols-3`), mantendo `activeSection` inicial em `"plan"` (`Planejar`) e preservando intacta a grade semanal.
   - Atualizada a declaração de pendências em `LocalSettingsSection.tsx` exclusivamente para refletir que `Dashboard` e `Calendário mensal` agora operam sobre o IndexedDB, mantendo pendentes apenas preferência de tema persistida e transferência guiada de dados legados.
   - Nenhuma escrita ou alteração de revisão ocorre ao abrir, navegar ou consultar `Dashboard` ou `Calendário mensal`.

---

## 2. Cobertura de Testes Adicionada e Ajustes Diretamente Afetados

- **Ajustes mínimos estritamente justificados em testes existentes (`tests/integration/scheduler-idb-preview-ui.test.tsx`):**
  - Linha ~1173 (`Configurações`): atualizada a string esperada de pendências para `"Preferência de tema persistida e transferência guiada de dados legados permanecem pendentes"` (motivo: `Dashboard` e `Calendário mensal` entregues nesta fatia, mantendo integral a cobertura do que segue pendente).
  - Ambos os testes de guarda bloqueada/porta errada reforçados para exigir ausência de `data-sc5-idb-nav-section="dashboard"|"calendar"` e `data-sc5-idb-compact-nav="dashboard"|"calendar"`.
- **Novos testes unitários (`tests/unit/scheduler-idb-preview.test.ts`, `+2` testes):**
  1. `selectLocalDashboardModel`: snapshot vazio, fixture (`4` ativas, `1` arquivada, `3` pendentes com `1` atrasada, média `6,00` excluindo arquivada `8,75`, `270 min` `Seg–Dom` sem blocos planejados), distinção `0,00` vs `null` e `0` escritas no driver.
  2. `selectMonthlyCalendarModel` + `computeCalendarKeyMove` + `shiftLocalDateByMonthsClamped`: múltiplos eventos no mesmo dia (`15/12`), ano bissexto (`29/02/2024`) vs não bissexto (`2025`), virada de ano (`31/12/2026 → 01/01/2027`), `Home`/`End`, `PageUp`/`PageDown` com clamp, `Tab` não capturado e `0` escritas no driver.
- **Novos testes de integração (`tests/integration/scheduler-idb-preview-ui.test.tsx`, `+4` testes; `196` testes esperados na suíte completa):**
  1. `Dashboard` R01: carregamento diferido (`[data-sc5-dashboard-loading="true"]`) sem zeros falsos, estado vazio claro sem links legados, `0,00` vs `—`, métricas do fixture (`4` ativas / `1` arquivada / `3` pendentes / `6,00` / `270 min`), atalho interno 5.0, `0` commits e `0` acessos a `localStorage`.
  2. `Calendário mensal` R05: papéis APG (`grid`/`row`/`columnheader`/`gridcell` + único `tabindex="0"`), múltiplos eventos e texto longo no mesmo dia (`15/12/2026`), virada de ano via `ArrowRight` (`31/12/2026 → 01/01/2027`) com foco e anúncio em `[role="status"]`, botão `Hoje`, ano bissexto (`28/02/2024 → 29/02/2024`) e `0` commits.
  3. Reatividade ao vivo entre abas (`BroadcastChannel`) após arquivar/criar entrega/registrar estudo (`4 → 3` ativas, `270 → 310 min`, entrega no dia `18/12`), salto para `Planejar` preservando grade semanal e recarga confirmando default `Planejar` e revisão `#4` com `0` escritas pela Aba A.
  4. Navegação compacta/mobile (`Dashboard` e `Calendário`), alternância de tema (`Tema da prévia: mudar para Escuro` → `dark`), `Voltar ao Planejar` focando `#sc5-idb-main` e `0` commits.

---

## 3. Verificações Executadas nesta VM vs. Pendências para QA (Node 24 + Chromium)

### PASS nesta VM (Node `v22.23.5`, offline, sem `node_modules/`)
- `prettier --parser typescript`: **8/8 arquivos `.ts`/`.tsx` PASS** (`local-overview-selectors.ts`, `LocalDashboardView.tsx`, `LocalMonthlyCalendarView.tsx`, `LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`, `scheduler-idb-preview.test.ts`, `scheduler-idb-preview-ui.test.tsx`).
- Auditoria estática + `git diff --check`: **PASS** (`230/230` imports usados, `0` `any`, `0` casts em `local-overview-selectors.ts`/`LocalDashboardView.tsx`/`LocalMonthlyCalendarView.tsx`, `0` supressões, `0` `suppressHydrationWarning`, `0` `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`, `0` links legados nas novas telas, `0` `setState` em `useEffect`, `1` `role="status"`, zero arquivos protegidos alterados).
- Harnesses Node `v22.23.5` (`--experimental-strip-types`):
  - `verify-slice-10a-guard.mjs`: **9/9 PASS**
  - `audit-backup-runtime.mjs`: **21/21 PASS**
  - `verify-slice-11a-controller.mjs`: **23/23 PASS**
  - `verify-slice-11b-assessments.mjs`: **12/12 PASS**
  - `verify-slice-11c-study-performance.mjs`: **10/10 PASS**
  - `verify-slice-11d-dashboard-calendar.mjs` *(executando `local-overview-selectors.ts`, `controller.ts`, `driver.ts` e `@/lib/domain/{dashboard,calendar,dates}.ts`)*: **7/7 PASS**

### FAIL
- Nenhum erro em aberto nas verificações executadas. *(Durante o desenvolvimento do harness 11D, o próprio teste usou inicialmente o ID `0104` em vez de `0103` para Engenharia de Software; ajustado no harness para `0103` e reexecutado com `7/7 PASS`.)*

### Não executado nesta VM (pendente para QA independente em Node 24 + Chromium)
- `npm run lint` (ESLint 9 / `eslint-config-next`)
- `npm run typecheck` (TypeScript strict)
- `npm run test` (suíte completa Vitest + jsdom + Zod real — esperado `196/196`)
- `npm run build` (build padrão desabilitado e build com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`)
- QA real em Chromium (desktop e `320–390px`, temas Claro/Escuro/OLED, movimento reduzido, teclado APG na grade mensal sem prender `Tab`, recarga, 2 abas e guarda bloqueada/porta errada).

---

## 4. Correção de Acessibilidade do Calendário Mensal (Slice 11D r2)

- **Data:** 2026-12-06
- **Base / parent exato:** `dc71068d5431f5d30c501c9eb725622008d04bd8` (tree `0f2afd1513c8ded96a9b7488e20049fa68caa8a7` — Slice 11D verificado em QA independente Node 24 com `196/196` testes, lint sem erros, typecheck, dois builds e fluxos funcionais em Chromium).
- **Autorização de escopo:** ajuste exclusivo aprovado por Tonim (*"Fix the calendar accessibility issues and retest"*) para sanar os dois achados de acessibilidade apontados pelo `axe` no `#sc5-idb-main` em tema Claro (`1440×900`, `320×568` e `390×400`), preservando integralmente navegação por teclado, foco, leitura sem gravação, Dashboard, Planejar, dados, backups, guarda, CSS compartilhado (`scheduler-preview.css`), rotas e dependências.

### Diagnóstico e Correções Aplicadas

1. **`label-content-name-mismatch` (WCAG 2.5.3) em 16 botões de dia (`01–09`, dias com `E`/`A` como `15/12`, hoje `9 Hoje`, e adjacentes `01–03` de janeiro):**
   - `src/features/scheduler-preview/idb-preview/local-overview-selectors.ts` (`formatCalendarDayAriaLabelPtBR`): agora inicia o `aria-label` literalmente pelo texto visível do botão (`"${dayOfMonth} — DD/MM/AAAA, ..."` ou `"${dayOfMonth} Hoje — DD/MM/AAAA, ..."` quando `cell.isToday`, compatível tanto com `"9 Hoje"` em `sm:+` quanto com `"9"` em `<640px`), mantendo a data civil completa, `"fora do mês exibido"` em dias adjacentes e as contagens/tipos por extenso (`"1 entrega, 1 avaliação"` ou `"sem entregas ou avaliações"`).
   - `src/features/scheduler-preview/idb-preview/LocalMonthlyCalendarView.tsx`: os chips abreviados decorativos `E{n}` / `A{n}` foram movidos para um irmão `aria-hidden="true"` com `pointer-events-none` na mesma célula CSS Grid (`col-start-1 row-start-1`, com `self-end` e margem superior `mt-6 sm:mt-8` garantindo zero sobreposição com o número do dia mesmo em `320px`), fora do `<button>`, enquanto `<button>` preserva área clicável e anel de foco completos da célula e contém apenas o número visível do dia (e `"Hoje"` quando aplicável). Isso evita divergência entre o texto visível dentro do `<button>` e o `aria-label` natural.
2. **`color-contrast` em datas fora do mês (`30/11/2026` e 3 itens `incomplete` por opacidade):**
   - `src/features/scheduler-preview/idb-preview/LocalMonthlyCalendarView.tsx`: removida a opacidade global `opacity-65` das células fora do mês, substituída por tokens sólidos `--sc5-*` já existentes em `scheduler-preview.css` (sem alterar o CSS compartilhado): `border-dashed border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] hover:bg-[var(--sc5-surface-hover)]` e número do dia em `font-medium italic text-[var(--sc5-text-secondary)]`, além de legenda não dependente de cor (`Borda tracejada = outro mês`).
   - **Contraste WCAG 2.1 calculado sobre os tokens reais de `scheduler-preview.css`:**
     - Dia fora do mês (`--sc5-text-secondary` sobre `--sc5-surface-subtle`): **10,20:1** (Claro), **10,15:1** (Escuro), **12,73:1** (OLED); em hover (`--sc5-surface-hover`): **9,31:1** / **8,54:1** / **11,28:1**.
     - Dia do mês atual (`--sc5-text` sobre `--sc5-surface-raised`): **17,37:1** / **14,80:1** / **18,05:1**.
     - Selecionado (`--sc5-accent-soft-ink` sobre `--sc5-day-active-bg`): **10,45:1** / **12,14:1** / **14,99:1**; Hoje (`--sc5-accent-soft-ink` sobre `--sc5-accent-soft`): **9,76:1** / **10,34:1** / **13,42:1**; selo `Hoje`: **7,08:1** / **7,96:1** / **9,01:1**.
     - Chips `E`/`A` (normal/atrasada/avaliação): mínimo **6,94:1** (Claro), **9,50:1** (Escuro), **10,97:1** (OLED).
     - Anel de foco (`--sc5-focus` sobre todas as 4 superfícies de célula): **5,96:1–6,89:1** (Claro), **6,78:1–8,34:1** (Escuro), **9,25:1–10,63:1** (OLED) — todos acima de `3:1`.
3. **Asserções de regressão mínimas focadas (sem remover/enfraquecer nenhum teste existente; `196` testes preservados):**
   - `tests/unit/scheduler-idb-preview.test.ts`: asserções exatas de `formatCalendarDayAriaLabelPtBR` para dia de 1 dígito (`01/12`), hoje (`09/12`), dia multi-evento (`15/12`) e dias adjacentes (`30/11`, `01/01`).
   - `tests/integration/scheduler-idb-preview-ui.test.tsx`: asserções sobre prefixo do `aria-label` vs texto visível do botão (`01/12`, `09/12`, `15/12`, `30/11`), chips `E1`/`A2` fora do `<button>` em irmão `aria-hidden="true"`, e ausência de `opacity-65` + presença de `border-dashed` e tokens de alto contraste em `30/11/2026`.

### Verificações Executadas nesta VM (Slice 11D r2) vs. Pendências de QA
- **PASS nesta VM (Node `v22.23.5`, offline, sem `node_modules/`):** `prettier --parser typescript` (`4/4` arquivos `.ts`/`.tsx` modificados OK), auditoria estática (`0` `opacity-65` em `LocalMonthlyCalendarView.tsx`, `0` `any`, `0` casts, `0` alterações em arquivos protegidos, paridade exata de `15` blocos `it(...)` unitários e `35` de integração), `git diff --check` limpo, cálculo WCAG 2.1 sobre `scheduler-preview.css` (Claro/Escuro/OLED) e todos os 6 harnesses Node 22 (`verify-slice-10a-guard.mjs` `9/9`, `audit-backup-runtime.mjs` `21/21`, `verify-slice-11a-controller.mjs` `23/23`, `verify-slice-11b-assessments.mjs` `12/12`, `verify-slice-11c-study-performance.mjs` `10/10` e `verify-slice-11d-dashboard-calendar.mjs` `7/7 PASS` incluindo checagens exatas dos 5 formatos de `formatCalendarDayAriaLabelPtBR`).
- **Não executado nesta VM (pendente para reteste independente em Node 24 + Chromium/axe):** `npm run lint`, `npm run typecheck`, `npm run test` (`196/196`), `npm run build` (padrão e com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`) e reauditoria `axe` real em Chromium (`1440×900`, `320×568`, `390×400`, Claro/Escuro/OLED).

---

## 5. Ajuste Pontual do Selo `Hoje` no Desktop (Slice 11D r3)

- **Data:** 2026-12-06
- **Base / parent exato:** `c7678046084672a78ebde06d60a6b3cb0b21a98b` (tree `743ec1c6efba1ac198ba11aee994447ea9d6e52a` — Slice 11D r2).
- **Achado de QA independente (Chromium + axe):** em `320×568` e `390×400` todos os 3 temas passaram sem violações e o contraste passou em todos os viewports/temas; porém em `1440×900` permaneceu 1 `label-content-name-mismatch` em Claro, Escuro e OLED no botão do dia atual (`innerText` `"9\nHOJE"` vs. `aria-label` `"9 Hoje — 09/12/2026, sem entregas ou avaliações"`).
- **Correção exclusiva (autorizada por Tonim):**
  - `src/features/scheduler-preview/idb-preview/LocalMonthlyCalendarView.tsx`: o selo visual `Hoje` (`data-sc5-month-today-badge={cell.date}`) foi movido para um irmão `aria-hidden="true"` com `pointer-events-none` na mesma célula CSS Grid (`col-start-1 row-start-1 m-1.5 hidden self-start justify-self-end ... sm:m-2 sm:inline`), mantendo exatamente sua posição superior direita em desktop, a área clicável/foco total do `<button>`, `aria-current="date"`, o número do dia como único texto visível dentro do `<button>` e o rótulo semântico `"9 Hoje — 09/12/2026, ..."` inalterado.
  - `tests/integration/scheduler-idb-preview-ui.test.tsx`: asserção de regressão na célula `2026-12-09` endurecida para exigir `day09Btn.textContent?.trim() === "9"`, `aria-current="date"`, `aria-label` iniciando por `"9 Hoje — 09/12/2026, "`, ausência do selo `Hoje` dentro do `<button>` e presença do irmão `data-sc5-month-today-badge="2026-12-09"` na mesma `gridcell` com `aria-hidden="true"` e `pointer-events-none` (sem enfraquecer nenhum teste; `35` blocos `it(...)` preservados).
- **Verificações executadas nesta VM (Node `v22.23.5`, offline, sem `node_modules/`):** `prettier --parser typescript` (`2/2` arquivos `.tsx` modificados OK), auditoria estática (botão do dia sem `Hoje` interno, `aria-current="date"` e `aria-label` preservados, irmão `aria-hidden` + `pointer-events-none` presente, `0` `opacity-65`, `0` `any`/casts, paridade de `35` `it(...)`), `git diff --check` limpo e 6 harnesses Node 22 (`verify-slice-10a-guard.mjs` `9/9`, `audit-backup-runtime.mjs` `21/21`, `verify-slice-11a-controller.mjs` `23/23`, `verify-slice-11b-assessments.mjs` `12/12`, `verify-slice-11c-study-performance.mjs` `10/10` e `verify-slice-11d-dashboard-calendar.mjs` `7/7 PASS`).
- **Não executado nesta VM (bloqueio offline/sem `node_modules/` nem Chromium; pendente para QA independente em nuvem):** `npm run lint`, `npm run typecheck`, `npm run test` (`196/196`), `npm run build` (padrão e com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`) e reauditoria `axe` real em Chromium (`1440×900`, `320×568`, `390×400`, Claro/Escuro/OLED).
