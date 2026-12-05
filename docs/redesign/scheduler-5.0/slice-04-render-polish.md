# StudyCore 5.0 — Polimento Visual e Confiabilidade de Renderização (`redesign/5.0-render-polish`)

- **Data:** 2026-12-05
- **Branch local:** `redesign/5.0-render-polish`
- **Base verificada (fetch read-only de `origin/redesign/5.0-ui-review`):**
  - Commit base: `c4a13c39f204fdc17a0fcdbc0838c43204a3b8b7`
  - Árvore base: `729de9b5214aac7705348adce2511ca72188085a`
- **Status:** Implementado localmente na branch `redesign/5.0-render-polish` com bundle incremental pronto para verificação, QA em navegador real e publicação pelo coordenador. Nenhum push, PR, deploy ou alteração em Vercel/produção foi realizado nesta tarefa.

---

## 1. Prioridade 1 — Diagnóstico de flashes e correções estruturais

A auditoria direta do código implantado em `c4a13c39f204fdc17a0fcdbc0838c43204a3b8b7` identificou **sete causas concretas** de flashes, saltos de layout e perda de foco:

| # | Causa raiz observada (Antes) | Correção aplicada (Depois) |
|---|---|---|
| 1 | **Desacordo SSR vs. hidratação em `<1024px` (`SchedulerPreviewApp.tsx`):** `getServerDesktopSnapshot()` retornava `true`, renderizando `WeekClockGrid`, `<aside>` e o alternador `Dia/Semana` no HTML inicial de telefones/tablets (`320/390/768px`) e desmontando tudo na hidratação para montar a barra compacta e `WeekFocusView`. | Substituída a renderização condicional dependente de `isDesktop` no layout por visibilidade puramente CSS alinhada ao mesmo breakpoint (`lg:` = `1024px`): barra compacta (`lg:hidden`), alternador de visão (`hidden lg:inline-flex`), inspetor `<aside>` (`hidden lg:block`), breadcrumb e shells `WeekClockGrid` (`hidden lg:flex`) / `WeekFocusView` (`flex lg:hidden`) no modo padrão `week`. O HTML SSR e o primeiro paint hidratado são estruturalmente idênticos de `320px` a `1920px`. |
| 2 | **Vazamento do canvas legado e salto de scrollbar (`base.css` + `tokens.css` vs. `scheduler-preview.css`):** `body` pintava `--bg-canvas` legado (`#f5f1e6` claro / `#102627` escuro via `prefers-color-scheme`) atrás de `.sc5-root` no primeiro paint, overscroll e trocas de tema; além disso, abrir diálogos ou alternar semanas alterava a presença da barra de rolagem. | Adicionadas regras pré-pintura isoladas via `:has(.sc5-root)` em `scheduler-preview.css` sincronizando `background-color` e `color-scheme` de `html`/`body` para `light` (`#ebeff7`), `dark` (`#0b101d`) e `oled` (`#000000`), junto com `scrollbar-gutter: stable`. Rotas legadas permanecem 100% intocadas. |
| 3 | **Remontagem integral da grade semanal a cada clique de dia (`WeekClockGrid.tsx`):** `key={`${weekDates[0]}-${navSequence}`}` no container da grade fazia o React destruir e remontar cabeçalhos, colunas e os 10 blocos de evento até ao clicar em outro dia da **mesma** semana, disparando `opacity: 0.76 -> 1`, reanimando `sc5-overlap-band` a partir de `opacity: 0` e destruindo o foco do cabeçalho clicado. | Removida a `key` de remontagem e estabilizadas as chaves das 7 colunas por `day.weekday` (`1..7`). O deslize direcional agora usa Web Animations API (`element.animate`, `opacity: 0.92 -> 1`, `translateX(±10px -> 0)`, `210ms`) sobre `[data-sc5-week-grid-body]` **somente quando `weekMonday` muda**, cancelando qualquer animação em curso em cliques rápidos repetidos e respeitando `prefers-reduced-motion: reduce`. |
| 4 | **Remontagem do cartão externo em `WeekFocusView.tsx`:** `key={`${activeDay.date}-${navSequence}`}` no `<section role="tabpanel">` fazia o fundo/borda/sombra do painel piscar a cada troca de dia. | O `<section role="tabpanel" className="sc5-panel">` permanece montado e estável; apenas o container interno `[data-sc5-focus-day-body]` recebe deslize WAAPI interrompível (`200ms`, `opacity: 0.92 -> 1`, `±8px`) quando `activeDay.date` muda. |
| 5 | **Remontagem do inspetor em cliques de evento (`ConflictInspectorContent.tsx`):** `key={selectedOccurrence.occurrenceId}` + animação `sc5-inspector-motion` desmontavam e remontavam o conteúdo do inspetor tanto no `<aside>` desktop quanto na folha móvel, perdendo rolagem e gerando animação dupla ao abrir o sheet. | Removidos `key` de remontagem e `sc5-inspector-motion`; `[data-sc5-inspector-body]` permanece montado entre trocas de evento, movimentações e desfazer. |
| 6 | **Salto vertical de `<main>` ao mover/desfazer (`SchedulerPreviewApp.tsx`):** um segundo banner verde (`state.lastReschedule`) montava abaixo de `<header>` com `opacity: 0 -> 1`, empurrando toda a grade ~64px para baixo ao mover e puxando de volta ao desfazer. | Confirmação e ação `Desfazer movimentação` unificadas no único slot operacional estável (`[data-sc5-week-status]`, `min-h-[54px]`) dentro de `<header>`, preservando `role="region"`, `aria-label="Confirmação de reagendamento"`, `Sem conflitos na semana` e `bannerUndoButtonRef`, sem deslocar `<main>`. |
| 7 | **Blur animado no scrim da folha móvel (`MobileInspectorSheet.tsx`):** `Dialog.Overlay` combinava `backdrop-blur-[2px]` com animação de opacidade, causa conhecida de flicker de compositor no Chromium; adicionalmente, refs de foco precisavam ficar isoladas do `<aside>` oculto por CSS em telas `<1024px`. | Removido `backdrop-blur-[2px]` do overlay animado (mantido scrim sólido `bg-slate-950/60`); `confirmButtonRef`/`undoButtonRef` são conectados ao `<aside>` apenas quando `isDesktop` é verdadeiro e à folha móvel quando aberta, mantendo foco interno em mover/desfazer e retorno exato ao fechar via `getReturnFocusTarget`. |

> **Nota sobre fontes:** `src/app/layout.tsx` já usa `GeistSans` e `GeistMono` auto-hospedados via pacote `geist` (sem chamadas externas de Google Fonts). Nenhuma alteração foi necessária em `src/app/layout.tsx`.

---

## 2. Prioridade 2 — Polimento visual, temas e acessibilidade

### 2.1 Três temas efêmeros (`Claro`, `Escuro`, `OLED`) + controle rotulado
- Novo componente compartilhado [`SchedulerThemeControl.tsx`](file:///home/antigravity/ZpkDxGames/StudyCore/src/features/scheduler-preview/components/SchedulerThemeControl.tsx) usado tanto em [`SchedulerSidebar.tsx`](file:///home/antigravity/ZpkDxGames/StudyCore/src/features/scheduler-preview/components/SchedulerSidebar.tsx) (desktop) quanto na barra compacta de [`SchedulerPreviewApp.tsx`](file:///home/antigravity/ZpkDxGames/StudyCore/src/features/scheduler-preview/SchedulerPreviewApp.tsx) (`<1024px`), eliminando o botão cíclico de ícone único no mobile.
- Alvos de toque mínimos de `44px` (`min-h-11`), `role="group"`, `aria-pressed` e rótulos visíveis (`Claro`, `Escuro`, `OLED`) cabendo sem rolagem horizontal desde `320px`.
- Estado estritamente efêmero em memória (`SchedulerTheme = "light" | "dark" | "oled"`); zero leitura ou gravação em `localStorage`.

### 2.2 Profundidade, acentos semânticos e vidro fosco estilo Tahoe (restrito)
- **Vidro fosco restrito (`.sc5-chrome`, `.sc5-control-group`):** aplicado apenas às superfícies estáticas de cromo (barra lateral desktop, barra utilitária compacta e grupos de controle do cabeçalho) via `@supports (backdrop-filter: blur(12px))`. Nunca aplicado à grade semanal nem a camadas animadas.
- **Fallbacks explícitos:** cor sólida legível por padrão (`--sc5-chrome-bg`), desativação completa de blur/transparência em `@media (prefers-reduced-transparency: reduce)` e fallback de alto contraste do sistema em `@media (forced-colors: active)`.
- **Paletas distintas e contraste WCAG 2.1 verificado matematicamente (28 pares de tokens × 3 temas = 84 pares, 0 falhas):**
  - **Claro (`light`):** acentos semânticos reforçados nos blocos, sombras direcionais suaves (`--sc5-shadow-panel`, `--sc5-shadow-event`, `--sc5-shadow-primary-btn`); contraste mínimo de texto = **6.06:1** (`--sc5-text-muted` sobre `--sc5-canvas`).
  - **Escuro (`dark`):** azul-ardósia mais nítido (`#0b101d` / `#121a2d`) com separação tonal clara e blocos luminosos de alto contraste; contraste mínimo de texto = **6.19:1** (`--sc5-text-muted` sobre `--sc5-surface-subtle`).
  - **OLED (`oled`):** canvas preto puro (`#000000`), superfícies obsidiana (`#080a0f`), bordas nítidas e cartões de evento escuros tintados com listras semânticas luminosas e tipografia clara; contraste mínimo de texto = **7.31:1** (`--sc5-text-muted` sobre `--sc5-surface-subtle`).

### 2.3 Correção dos 17 botões com `label-content-name-mismatch` (WCAG 2.5.3)
- **Diagnóstico exato no estado populado com conflito (desktop claro):**
  - **7 botões de cabeçalho de dia (`WeekClockGrid.tsx`):** tinham texto visível `SEG 7 2h30` / `QUA 9 1`, mas `aria-label` começava por `Segunda-feira, 7 de dezembro…`, quebrando WCAG 2.5.3.
  - **10 botões de bloco de evento (`WeekClockGrid.tsx`):** tinham texto visível `Cálculo II 08:00–09:30 · 1h30 Aula · B204` (ou `Laboratório de dados 14:00 Conflito de horário`), mas `aria-label` inseria a data no meio antes do horário.
  - **Total exato:** `7 + 10 = 17` botões (mais 7 abas da faixa semanal em `WeekFocusView.tsx`).
- **Correção:**
  - Nos **7 cabeçalhos de dia** e **7 abas da faixa semanal**, removido o `aria-label` sobrescritor; o nome acessível agora deriva diretamente do texto visível nativo acrescido de `<span className="sr-only">` com data por extenso e contagem de conflitos.
  - Nos **10 blocos de evento**, o `aria-label` inicia literalmente com os mesmos tokens de texto visíveis renderizados (`visibleLabelPrefix`), seguido após ` — ` da data completa, faixa integral (`14:00–16:00` / `13:30–15:00`, preservando compatibilidade com testes existentes) e metadados adicionais.

### 2.4 Temporização de movimento
- Feedback tátil/hover (`.sc5-press`, elevação de eventos): `120–150ms` (dentro da faixa `100–160ms`).
- Transições significativas (geometria de eventos `230ms`, deslize de semana `210ms`, deslize de dia `200ms`, entrada de folha `220ms`, pulso de confirmação/desfazer `280ms`): dentro de `180–280ms`, interrompíveis e sem bloqueio de entrada.
- `prefers-reduced-motion: reduce`: desativação imediata em CSS (`animation: none !important; transition-duration: 0.01ms !important`) e saída imediata antes de `el.animate(...)` em JS.

---

## 3. Verificações executadas vs. limitações do ambiente

### Executado e aprovado nesta VM
1. **Sintaxe AST (`prettier` global):** todos os 10 arquivos `.ts`/`.tsx` modificados/criados + `scheduler-preview.css` validados sem erros.
2. **Motor puro e persistência isolada em Node `v22.23.5`:**
   - `verify-engine.mjs`: **6/6 PASS**.
   - `verify-slice-03.mjs`: **6/6 PASS** (60/60 races, 10/10 aborts; guarda de prévia IndexedDB preservada).
   - Teste direto do `schedulerPreviewReducer` com `SET_THEME` (`light -> dark -> oled -> light`): **PASS**.
3. **Auditoria WCAG 2.1 programática:** **84/84 pares** aprovados (`light >= 6.06:1`, `dark >= 6.19:1`, `oled >= 7.31:1`, foco `>= 3:1`).
4. **Auditoria estática (`rg` + AST/regex):** **0** imports não utilizados; todas as variáveis `--sc5-*` e classes `.sc5-*` definidas; **0** ocorrências de `localStorage`, `sessionStorage`, `window.confirm`, `window.alert`, `any` ou `restoreFocusTo` na camada de prévia.

### Não executado nesta VM (ambiente offline sem `node_modules/` ou Chromium)
- A VM não possui `node_modules/` instalado, tem acesso bloqueado a `registry.npmjs.org` (`EAI_AGAIN`) sob permissões padrão e roda Node `v22.23.5` (projeto requer `>=24.0.0`).
- **Pendente para execução pelo coordenador em nuvem/CI:**
  - `npm run lint`
  - `npm run typecheck`
  - `npm run test` (incluindo os 4 novos testes de regressão adicionados em `tests/integration/scheduler-preview-ui.test.tsx`)
  - `npm run build`
  - Inspeção real em Chromium + `axe-core` nos viewports `320`, `390`, `768`, `1024`, `1440`, `1920`, em `Claro`, `Escuro`, `OLED`, movimento normal/reduzido, recarregamento (`F5`), cliques rápidos repetidos e validação de zero flashes em vídeo/trace.

---

## 4. Riscos de design e QA a validar no navegador real

1. **Suporte e legibilidade do vidro `.sc5-chrome`:** validar visualmente em Chromium/WebKit que a barra compacta (`<1024px`) e a barra lateral (`>=1024px`) mantêm contraste confortável sobre o canvas em `Claro`, `Escuro` e `OLED`, inclusive com `Emulate CSS media feature prefers-reduced-transparency: reduce` e `forced-colors: active`.
2. **Duplicação controlada no DOM no modo `week` (`hidden lg:flex` + `flex lg:hidden`):** em navegadores reais, `display: none` remove completamente o shell inativo de layout, foco e `axe-core`. Vale confirmar no QA real em `1024px` exato (fronteira do breakpoint) que exatamente um dos dois shells aparece e que não há duplicidade de landmarks acessíveis ou conflito de atalhos de teclado.
3. **Transição WAAPI em cliques rápidos repetidos:** testar 5+ cliques rápidos em `Próxima semana` / `Semana anterior` e nas abas de dia em `390px` e `1440px` para confirmar cancelamento limpo sem engasgos, e validar ausência total de movimento com `prefers-reduced-motion: reduce`.
4. **Reauditoria `axe-core` completa:** confirmar queda de `17` para `0` violações de `label-content-name-mismatch` no desktop claro populado com conflito, bem como `0` violações novas em `Escuro`, `OLED` e `390px` (incluindo folha móvel aberta).
5. **Isolamento de `IdbSchedulerPreviewApp`:** `/scheduler-preview/local` não foi modificado; confirmar no build hospedado que a rota continua falhando fechada sem `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW`.
