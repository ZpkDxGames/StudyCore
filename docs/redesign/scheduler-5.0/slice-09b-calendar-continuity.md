# StudyCore 5.0 — Slice 09B: Continuidade de Redimensionamento, Rolagem e Foco do Calendário (`Planejar`)

- **Data:** 2026-12-06
- **Branch local:** `redesign/5.0-calendar-continuity`
- **Base pública verificada:** `origin/redesign/5.0-beta` @ `633d36648044204e304b7a199df27f8a1c6ac406` (tree `78a32445de051ca793ff80d4c528a5ea0f2c0245`)
- **Escopo:** apenas continuidade de redimensionamento, rolagem e foco do calendário em memória de `Planejar` (`/scheduler-preview`), testes direcionados e documentação.
- **Fora de escopo (intactos byte a byte):** `engine/` (`reducer.ts`, `conflicts.ts`, `fixture.ts`, `time.ts`, `daily-work.ts`, `academic-tools.ts`), `types.ts`, `i18n/pt-BR.ts`, `ConflictInspectorContent.tsx`, `SchedulerSidebar.tsx`, `CompactSectionNav.tsx`, `PerformanceAcademicView.tsx`, `persistence/`, `idb-preview/`, `scheduler-preview.css`, rotas legadas, `package*.json`, CI e configuração Vercel.

---

## 1. Breakpoint real e problemas reproduzidos antes da correção

Na inspeção do código-fonte publicado em `633d3664`:
- O breakpoint real de troca de superfície do calendário é **`1279px ↔ 1280px`** (`DESKTOP_MEDIA_QUERY = "(min-width: 1280px)"`, `xl` no Tailwind): `>=1280px` exibe `[data-sc5-desktop-week-shell]` (`WeekClockGrid`) e oculta `[data-sc5-compact-agenda-shell]` (`WeekFocusView`); `<1280px` (incluindo `1279px`, `768px`, `767px`, `667×375`, `390×844`, `390×400` e zoom `200%` de `1440×900` em `720×450`) faz o inverso.
- **Antes (reprodução):**
  1. `WeekClockGrid` não possuía contêiner interno limitado de rolagem (`overflow-auto`) com cabeçalhos e régua de horários fixos compartilhando a mesma grade; ao cruzar `1280 → <1280 → 1280` (quando `display: none` zera `scrollTop`/`scrollLeft` no navegador), qualquer posição de leitura intermediária na grade era perdida e voltava a `0`, sem ancoragem por horário/coluna nem re-ancoragem quando o compromisso selecionado mudava na agenda compacta.
  2. O efeito de foco responsivo em `SchedulerPreviewApp.tsx` (Slice 07 r2) rastreava apenas controles de navegação (`identifyNavFocus`), não controles de dia/compromisso do calendário. Ao focar um cabeçalho de dia (`[data-sc5-week-header]`) ou compromisso (`[data-sc5-event-id]`) na grade desktop e cruzar para `<1280px` — ou focar uma aba de dia (`[data-sc5-strip-day]`), compromisso (`[data-sc5-agenda-event]`) ou `[data-sc5-conflict-trigger]` na agenda compacta e cruzar para `>=1280px` — o navegador derrubava `document.activeElement` para `BODY`.

---

## 2. Solução mínima implementada

### 2.1. Contêiner de rolagem alinhado e âncora de leitura (`calendarContinuity.ts` + `WeekClockGrid.tsx`)
- Criado `src/features/scheduler-preview/components/calendarContinuity.ts` (módulo de apresentação puro, sem dependências externas e sem alterar `engine/` ou `reducer.ts`) com:
  - `captureGridReadingAnchor`: captura posição de leitura significativa por **minutos no relógio** (`anchorMinutes`, vertical) e **índice fracionário de coluna de dia** (`horizontalColumnOffset`, horizontal), ignorando contêiner oculto/colapsado (`clientWidth <= 0 || clientHeight <= 0`) para nunca corromper a âncora quando a grade fica em `display: none`.
  - `computeRestoredGridScroll`:
    - Quando a grade sobrevive a um redimensionamento (largura, altura isolada ou repetidos) ou retorna do modo compacto com a mesma semana/seleção, restaura a âncora de horário e coluna dentro dos novos limites válidos `[0, maxScrollTop]` e `[0, maxScrollLeft]`.
    - Quando retorna do modo compacto após mudança de dia ou compromisso selecionado, calcula uma posição útil dentro do intervalo ancorada no horário inicial do novo compromisso (com margem superior de leitura de `30 min`) e traz a coluna do dia selecionado à vista horizontalmente quando necessário — sem copiar pixels cegamente entre layouts distintos.
- Em `WeekClockGrid.tsx`:
  - Adicionado `[data-sc5-week-grid-scroll]` (`max-h-[min(660px,max(280px,calc(100dvh-250px)))] overflow-auto overscroll-contain`) envolvendo um trilho único `min-w-[600px]` com `[data-sc5-week-grid-sticky-header]` (`sticky top-0 z-20`) e régua de horários (`sticky left-0 z-[15]`), mantendo cabeçalhos de dia, faixa de dia inteiro, régua de horas e colunas 100% alinhados sem overflow horizontal na página.
  - Observação coalescida em um único `requestAnimationFrame` (`ResizeObserver` + `resize` + prop `isVisible={isDesktop && state.viewMode === "week"}`): redimensionamentos rápidos não competem, rolagem do usuário (`onScroll`) atualiza imediatamente a âncora e nunca é sobrescrita, e navegação deliberada de semana/dia (`Prev`/`Next`/`Hoje`/cliques de dia) nunca sofre snap-back.

### 2.2. Continuidade de foco de teclado do calendário (`calendarContinuity.ts` + `WeekFocusView.tsx` + `SchedulerPreviewApp.tsx`)
- Adicionado `data-sc5-occurrence-id={occ.occurrenceId}` nos botões de compromisso em `WeekClockGrid.tsx` e `WeekFocusView.tsx`, e `data-sc5-calendar-heading` + `tabIndex={-1}` no título `<h1>` do calendário em `SchedulerPreviewApp.tsx`.
- Estendido o sincronizador de breakpoint em `SchedulerPreviewApp.tsx` com `identifyCalendarFocus` e `resolveCalendarFocusTarget`:
  - Restaura foco **somente** quando um controle de dia/compromisso/conflito focado fica oculto ao cruzar `1279 ↔ 1280` (com fallback na ordem: ocorrência exata → item correspondente → dia correspondente → dia selecionado visível → `[data-sc5-calendar-heading]`, usando `focus({ preventScroll: true })`).
  - Nunca rouba foco de controles visíveis fora do calendário, diálogos/folhas abertos (`[role="dialog"], [role="alertdialog"]`), ou toque/rolagem comuns (`touchstart`/`pointerdown` fora do calendário limpam o rastreamento).
  - Ao cruzar desktop → compacto com `window.scrollY > 0` apenas se o painel compacto ficar totalmente acima da viewport (`bodyRect.bottom < 0`), ajusta suavemente para evitar tela vazia sem jamais provocar salto quando `window.scrollY === 0` (como em `390×400`).
  - Preserva integralmente a visibilidade de título em telefone curto (`390×400`), `Desfazer` único banner↔folha, cópia neutra em pt-BR e anunciador educado único da Slice 09A r2.

---

## 3. Arquivos alterados e novos testes

1. `src/features/scheduler-preview/components/calendarContinuity.ts` (novo) — funções puras de âncora/clamping da grade e identificação/resolução de foco do calendário.
2. `src/features/scheduler-preview/components/WeekClockGrid.tsx` — contêiner de rolagem alinhado com cabeçalhos/régua fixos, `data-sc5-occurrence-id` e restauração coalescida de posição de leitura.
3. `src/features/scheduler-preview/components/WeekFocusView.tsx` — adição de `data-sc5-occurrence-id` nos botões da agenda compacta.
4. `src/features/scheduler-preview/SchedulerPreviewApp.tsx` — rastreamento/restauração de foco de calendário em `1279 ↔ 1280`, fallback `[data-sc5-calendar-heading]` e prop `isVisible` em `WeekClockGrid`.
5. `tests/integration/scheduler-preview-ui.test.tsx` — **0** testes anteriores modificados ou enfraquecidos (baseline `147` intacto); **+3** testes de regressão adicionados (Testes 30, 31 e 32; `150` testes esperados na suíte completa):
   - **Teste 30:** seleção de data/ocorrência preservada, âncora vertical + horizontal da grade e clamping em resize de altura/largura, ida e volta `1440 → 1279 → 720 (200% zoom) → 1440` com `prefers-reduced-motion`, re-ancoragem ao mudar seleção no modo compacto (`390 → 1440`) e não interferência em rolagem do usuário / navegação deliberada (`Próxima semana`).
   - **Teste 31:** foco por teclado em `1280 ↔ 1279` (evento correspondente, fallback de evento de outro dia para aba do dia, redimensionamentos rápidos repetidos `1280 → 1279 → 1280 → 768 → 1280`), estabilidade em transições internas compactas (`390 ↔ 667 ↔ 768`), não roubo de foco de controle externo (`Hoje`) e de diálogo/folha aberta.
   - **Teste 32:** zero salto de documento em `390×400` (`window.scrollTo`/`scrollBy` não chamados, `window.scrollY === 0`) e regressão completa do fluxo 09A r2 (`Resolver conflito → Mover → Ver detalhes de Revisão de cálculo → Desfazer`).
6. `docs/redesign/scheduler-5.0/slice-09b-calendar-continuity.md` e `DEVELOPMENT_LOG.md`.

---

## 4. Verificações executadas nesta VM vs. pendentes para QA na nuvem

### Executado nesta VM (offline, Node `v22.23.5`, `node_modules/` ausente e sem Chromium interativo)
- `prettier --parser typescript` passou nos 5 arquivos `.ts`/`.tsx` criados/alterados.
- Auditoria estática: `0` imports não utilizados, `0` `any`, `0` `scrollIntoView`, `0` `\bmovido\b` em `pt-BR.ts`/`ConflictInspectorContent.tsx`/`SchedulerPreviewApp.tsx`, exatamente `1` `role="status"` / `aria-live="polite"` em `SchedulerPreviewApp.tsx`, e diff vazio em `engine/`, `types.ts`, `pt-BR.ts`, `ConflictInspectorContent.tsx`, `SchedulerSidebar.tsx`, `CompactSectionNav.tsx`, `PerformanceAcademicView.tsx`, `persistence/`, `idb-preview/`, `scheduler-preview.css`, rotas legadas e `package*.json`.
- Execução real em Node 22 (`--experimental-strip-types`) de `calendarContinuity.ts` cobrindo `7/7` cenários determinísticos: guarda `0×0`, captura vertical + horizontal, clamping de altura (`196 -> 158`), clamping horizontal (`92 -> 0`), preservação em ida-e-volta com mesma seleção (`224, 92`), re-ancoragem ao mudar compromisso no modo compacto (`14:00` → `238`) e `verify-slice-03.mjs` (`6/6`).
- `git diff --check 633d3664..HEAD` limpo.

### Pendente para QA independente na nuvem (Node `>=24.0.0` + `node_modules/` + Chromium/`axe`)
- `npm run lint`, `npm run typecheck`, `npm run build` e execuções completas de `npm run test` (esperados `150/150`).
- Verificação real em Chromium + `axe-core` nos viewports `390×844`, `390×400`, `667×375`, fronteiras `767/768` e `1279/1280`, `1440×900` e `200% zoom/reflow` com `prefers-reduced-motion`, confirmando:
  - Alinhamento visual dos cabeçalhos de dia, faixa de dia inteiro e régua de horários ao rolar `[data-sc5-week-grid-scroll]` vertical e horizontalmente, com `document.documentElement.scrollWidth <= window.innerWidth` em todos os viewports.
  - Preservação de data/evento selecionado e posição de leitura em resize de altura/largura e ida-e-volta `1440 ↔ 1279 ↔ 720 (200%) ↔ 1440` e `390 ↔ 1440`, sem sobrescrever rolagem do usuário nem navegação deliberada.
  - Transferência limpa de foco por teclado em `1279 ↔ 1280` sem cair em `BODY` e sem roubar foco de controles externos, folhas abertas ou toque/rolagem.
  - Fluxo 09A r2 intacto em `390×400` escuro (`Mover → Ver detalhes de Revisão de cálculo → Desfazer`, zero salto de página).

---

## 5. Revisão r2 (pós-QA independente na nuvem, sobre `336cd6eb`)

Na auditoria independente sobre `336cd6eb`, `build`, `typecheck`, `150/150` Vitest (3 execuções) e a restauração de identidade/âncora em Chromium passaram, mas foram identificados 2 bloqueios específicos:

1. **Bloqueio 1 — Foco em alvo fora da viewport em telefone curto (`390×400` e `667×375`):** ao focar/selecionar `"Revisão de cálculo"` (`study-revisao-calculo-wed@2026-12-09`) na grade desktop (`1280×780`, `window.scrollY = 0`) e redimensionar para `390×400` ou `667×375`, o evento correspondente na agenda compacta ficava fora da tela (`y = 831..919` em `390×400`; `y = 710..799` em `667×375`), mas ainda recebia foco porque `resolveCalendarFocusTarget` checava apenas presença no DOM.
   - **Correção:** adicionados `intersectUsableBounds`, `isRectWithinUsableBounds`, `getVisualViewportBounds` e `isElementUsablyVisible` em `calendarContinuity.ts` (considerando `visualViewport` com offsets de zoom/pan, contêineres ancestrais de recorte `overflow: auto/scroll/hidden/clip` e oclusão sob `[data-sc5-week-grid-sticky-header]` e `[data-sc5-week-grid-time-rail]`). `resolveCalendarFocusTarget` agora transfere foco para o evento exato **somente** quando ele está genuinamente visível e não recortado/oculto dentro da viewport útil; caso contrário, cai para um controle visível do mesmo dia (ex.: aba `[data-sc5-strip-day]` quando dentro da viewport) ou para o título visível `[data-sc5-calendar-heading]` como fallback final, preservando o evento selecionado, zero rolagem de página e o retorno da âncora desktop. Em `SchedulerPreviewApp.tsx`, `applyCalendarFocus` reavalia o alvo visível tanto imediatamente quanto no `rAF` pós-commit sem roubar foco de controles externos ou diálogos abertos.
2. **Bloqueio 2 — 3 erros ESLint `react-hooks/refs` (`SchedulerPreviewApp.tsx:410` e `WeekClockGrid.tsx:171,178`):**
   - **Correção:** sincronização de `calendarStateRef.current` em `SchedulerPreviewApp.tsx` e de `latestContextRef.current` / `isVisibleRef.current` em `WeekClockGrid.tsx` movida do corpo de render para `useEffect` seguro de commit (em `WeekClockGrid.tsx`, declarado antes dos efeitos de `ResizeObserver` e `isVisible` para evitar dados defasados em eventos/observadores/`rAF`), sem alterar regras/configuração/dependências nem usar `eslint-disable`.
3. **Regressão adicionada (`Teste 33` em `tests/integration/scheduler-preview-ui.test.tsx`; `151` testes esperados, `0` testes anteriores enfraquecidos):** valida com geometria real de fronteira que o alvo fora da viewport em `390×400` (`y = 831..919`) é rejeitado em favor da aba visível do mesmo dia, que em `667×375` (evento `710..799` + aba recortada `340..402`) cai no título visível `[data-sc5-calendar-heading]`, que em `1279×780` (evento visível `520..608`) o alvo exato recebe foco, e valida limites de `visualViewport`, cabeçalho fixo, régua de horários fixa e scrollport de recorte.

### Verificações r2 executadas nesta VM vs. pendentes na nuvem
- **Nesta VM (offline, Node `v22.23.5`, `node_modules/` ausente):** `prettier --parser typescript` (4/4 arquivos `.ts`/`.tsx` OK), auditoria estática (`0` imports não utilizados, `0` `any`, `0` `eslint-disable`, `0` escritas em `.current` durante render nos arquivos alterados, `0` `scrollIntoView`, `1` `role="status"`/`aria-live`), execução direta em Node 22 de `calendarContinuity.ts` (`13/13` cenários cobrindo âncora + `intersectUsableBounds`/`isRectWithinUsableBounds` em `390×400`, `667×375`, `visualViewport` deslocado, cabeçalho fixo, régua fixa e scrollport) e `git diff --check 336cd6eb..HEAD`.
- **Pendente na nuvem (Node `>=24.0.0` + `node_modules/` + Chromium):** `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test` (`151/151`) e reteste em Chromium (`1280×780 → 390×400`, `1280×780 → 667×375`, `1279×780 ↔ 1280×780`, `767/768` e fluxo 09A r2).

---

## 6. Revisão r3 (pós-QA independente na nuvem, sobre `7da06227`)

Na auditoria independente de `7da06227`, `lint` (`0` erros, 1 aviso preexistente não relacionado em `persistence/validation.ts`), `typecheck`, `build`, `151/151` Vitest (3 execuções) e foco visível em telefone curto passaram, mas foi confirmado um salto de rolagem na grade desktop (`33 → 153`, `+120 px`) ao selecionar um compromisso visível no desktop sem rolar depois e fazer ida-e-volta pelo celular sem interagir no celular:

- **Causa raiz verificada:** `readingAnchorRef.current` registrava a seleção no momento da última rolagem (`Laboratório de dados` em `scrollTop = 33`). Ao clicar em `"Revisão de cálculo"` no desktop sem rolar novamente e redimensionar para `390×400`, o CSS `display: none` zerava `clientHeight`/`clientWidth` antes dos listeners de efeito rodarem, mantendo `readingAnchorRef.current.selectedOccurrenceId` desatualizado (`Laboratório de dados`). No retorno a `1360×780`, `computeRestoredGridScroll` classificava a seleção desktop como se tivesse mudado no modo compacto e re-ancorava para `153`.
- **Correção:**
  - Em `calendarContinuity.ts`: adicionado `DesktopSelectionSnapshot` e `lastDesktopSelection?: DesktopSelectionSnapshot | null` em `GridRestoreContext`, separando a posição de leitura (`readingAnchorRef`) da seleção semântica ao fim da última visita desktop (`lastDesktopSelectionRef`).
  - Em `WeekClockGrid.tsx`: `lastDesktopSelectionRef` é atualizado via `useEffect` seguro de commit **somente** quando já estabelecido no desktop (`isVisible && wasVisibleRef.current`, nunca enquanto compacto e nunca durante o render), e sincronizado novamente ao concluir `applyRestoredScroll` ou em rolagem manual do usuário (`handleGridScroll`, que também cancela qualquer `rAF` pendente de restauração). Ao ocultar a grade (`!isVisible` ou `0×0`), qualquer `rAF` pendente é cancelado imediatamente.
  - Quando o usuário **muda** a seleção no modo compacto, `lastDesktopSelectionRef` permanece congelado na seleção da última visita desktop, preservando o re-ancoramento no retorno (`153`).
- **Nova regressão (`Teste 34` em `tests/integration/scheduler-preview-ui.test.tsx`; `152` testes esperados, `0` testes anteriores enfraquecidos):** reproduz `1360×780` (`maxScrollTop = 153`), `scrollTop = 33`, seleção de `"Revisão de cálculo"` no desktop sem rolar, `390×400` com zeramento prévio de `clientHeight`/`clientWidth`/`scrollTop`, retorno a `1360×780` exigindo `scrollTop === 33`, `window.scrollY === 0` e seleção intacta, além do caso de controle mudando seleção no modo compacto (quinta `14:30`) e re-ancorando para `153`.

### Verificações r3 executadas nesta VM vs. pendentes na nuvem
- **Nesta VM (offline, Node `v22.23.5`, `node_modules/` ausente):** `prettier --parser typescript` (3/3 arquivos `.ts`/`.tsx` alterados OK), auditoria estática (`0` imports não utilizados, `0` `any`, `0` `eslint-disable`, `0` escritas em `.current` durante render), execução direta em Node 22 de `calendarContinuity.ts` (`15/15` cenários + varredura de precisão `0..560` confirmando `33 → 33` exato sem drift de arredondamento e caso controle `→ 153`) e `git diff --check 7da06227..HEAD`.
- **Pendente na nuvem (Node `>=24.0.0` + `node_modules/` + Chromium):** `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test` (`152/152`) e reteste em Chromium `1360×780 → 390×400 → 1360×780` confirmando `scrollTop 33 → 33`, controle de re-ancoragem ao trocar seleção no celular, foco visível r2 (`390×400`, `667×375`, `1279/1280`) e fluxo 09A `Mover → Ver detalhes → Desfazer`.
