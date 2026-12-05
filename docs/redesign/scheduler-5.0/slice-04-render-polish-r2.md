# StudyCore 5.0 — Correção Direcionada de QA (`redesign/5.0-render-polish` r2)

- **Data:** 2026-12-05
- **Branch local:** `redesign/5.0-render-polish`
- **Base local verificada:** `322d6b471be1052b5a00015eda16a41c18cfe309` (árvore `64e01e010e10382976d2e5accf8d4117dbf4dbba`), sobre `origin/redesign/5.0-ui-review` (`c4a13c39f204fdc17a0fcdbc0838c43204a3b8b7`)
- **Escopo:** correção cirúrgica exclusiva dos dois bloqueadores encontrados no QA real em Chromium em nuvem (`1024×900` e `390×844`), preservando todos os ganhos verificados anteriormente (0 layout shifts em `390×844`, 0 violações `axe` em `1440` claro, 3 temas `Claro`/`Escuro`/`OLED`, movimento reduzido, layout desktop amplo em `1440+` e isolamento total de persistência/legado).

---

## 1. Bloqueador 1 — Largura intermediária `1024×900`

### Causa
Em `1024px`, a grade de 3 painéis (`sidebar 216px + inspetor 292px + padding/gaps 80px = 588px`) deixava apenas `436px` para toda a grade semanal (`54px`/coluna e `~19px` por bloco sobreposto na quarta-feira).

### Correção
- Promovido o limiar da grade desktop de 3 painéis em `/scheduler-preview` de `1024px` (`lg:`) para **`1280px` (`xl:`)**, mantendo **equivalência exata 1:1** entre CSS (`xl:hidden` / `hidden xl:flex` / `hidden xl:block`) e JS (`DESKTOP_MEDIA_QUERY = "(min-width: 1280px)"`):
  - **`<1280px` (`320`, `390`, `768`, `1024`):** primeiro paint SSR e estado hidratado renderizam a faixa semanal compacta + agenda focada do dia (`WeekFocusView`) com barra utilitária (`SchedulerThemeControl` de 3 opções) e folha acessível (`MobileInspectorSheet` centralizada até `sm:max-w-xl`, oculta apenas em `xl:hidden`). Títulos completos, horários 24h completos e ações de conflito ficam 100% legíveis sem cards sub-24px e sem depender de hover ou cor.
  - **`1280px–1399px` (`xl:`):** grade semanal de 3 painéis com sidebar `216px`, inspetor `292px` e espaçamento `16px` (`~708px` para a grade; colunas de `~93px` e cartões sobrepostos de `~40px`).
  - **`1440px+` (`min-[1400px]:`):** sidebar `232px`, inspetor `324px`, padding/gaps `20px` — **idêntico ao layout desktop amplo aprovado**.
- **Compatibilidade com `/scheduler-preview/local`:** `desktopBreakpoint?: "lg" | "xl"` foi adicionado como prop opcional (padrão `"lg"`) em `SchedulerSidebar` e `MobileInspectorSheet`, mantendo `IdbSchedulerPreviewApp.tsx` e seus testes 100% intactos.

---

## 2. Bloqueador 2 — CTA fora da dobra em `390×844` na folha de conflito

### Causa
Em `390×844`, a folha `max-h-[86dvh]` (`726px`) empilhava cabeçalho, caixa de conflito, mini-timeline e resumo completo antes do botão `Mover bloco de estudo`, empurrando o início do CTA para `y = 912` (abaixo do rodapé `844`).

### Correção
- Adicionado rodapé de ação fixo sólido (`.sc5-sheet-sticky-footer`, `data-sc5-sheet-action-footer`, `background-color: var(--sc5-surface)`, borda superior forte e sombra direcional) dentro de `ConflictInspectorContent` quando `stickyActionFooter` está ativo (exclusivamente em `MobileInspectorSheet`, nunca no `<aside>` desktop):
  - **Estado de conflito:** exibe em uma linha compacta o bloco e os horários Antes → Depois (`Revisão de cálculo · 13:30–15:00 → 16:00–17:30`) imediatamente acima do botão 44px **`Mover bloco de estudo`** (`confirmButtonRef`), visível sem rolagem em `390×844` (`y < 844`).
  - **Estado resolvido:** transiciona o mesmo rodapé sólido para **`Conflito resolvido · 13:30–15:00 → 16:00–17:30`** + **`Desfazer movimentação`** (`undoButtonRef`), mantendo o foco dentro do diálogo sem remontar a folha.
- **Proteção de foco, `320px` e zoom:**
  - `MobileInspectorSheet` aplica `.sc5-sheet-scroll` (`scroll-padding-bottom: 9.5rem`) para que controles focados por teclado dentro da área rolável nunca fiquem ocultos atrás do rodapé fixo.
  - Em viewports curtos ou com zoom elevado (`@media (max-height: 520px)`), `.sc5-sheet-sticky-footer` volta automaticamente para `position: static` (rolagem normal como fallback), evitando reduzir a área útil.
  - Suporte explícito em `@media (forced-colors: active)` (`Canvas` / `CanvasText`).

---

## 3. Verificações executadas vs. bloqueios locais

**Executado nesta VM:**
- `prettier --parser typescript` nos 5 arquivos `.ts`/`.tsx` modificados e `prettier --parser css` em `scheduler-preview.css`: **OK**.
- Validação estática de imports não utilizados, variáveis `--sc5-*` e classes `.sc5-*`: **OK**.
- Motor puro em Node `v22.23.5`: `verify-engine.mjs` (**6/6 PASS**) e `verify-slice-03.mjs` (**6/6 PASS**).
- Auditoria de isolamento (`rg`): zero `localStorage`, `sessionStorage`, `any` ou alterações fora de `/scheduler-preview`.

**Bloqueado nesta VM (validação pendente no ambiente em nuvem do coordenador):**
- Embora `/usr/bin/google-chrome` exista na VM, `node_modules/` está ausente e o acesso externo a `registry.npmjs.org` é bloqueado por permissões padrão (`EAI_AGAIN`), impedindo executar `next build`/Vitest/servidor local e capturar a aplicação real em Chromium aqui.

---

## 4. Critérios de aceitação em navegador para o coordenador
1. **`1024×900` (carregar semana fictícia):**
   - Primeiro paint SSR e pós-hidratação mostram a agenda compacta + faixa semanal de 7 dias (`0` layout shifts, `0` cards sub-24px ou títulos/horários ilegíveis).
   - Clicar em `Revisar conflito` ou `Resolver conflito` abre a folha acessível (`[role="dialog"]`), permite mover/desfazer e restaura o foco ao fechar ou pressionar `Escape`.
2. **`390×844` (folha de conflito aberta sem rolar):**
   - `[data-sc5-sheet-action-footer="move"]` e o botão `Mover bloco de estudo` ficam totalmente visíveis acima de `y = 844`, junto com `13:30–15:00 → 16:00–17:30`.
   - Ao confirmar, `[data-sc5-sheet-action-footer="undo"]` exibe `Desfazer movimentação` com foco preservado dentro do diálogo; ao rolar/tabular para cima, nenhum controle focado fica encoberto pelo rodapé.
3. **`320×480` / zoom `200%` (`height <= 520px`):**
   - Rodapé retorna a `position: static`, preservando toda a altura útil para rolagem.
4. **`1280×900` e `1440×900`:**
   - Layout desktop de 3 painéis intacto em `1440×900` (`axe` com `0` violações); em `1280×900`, blocos da grade mantêm largura legível (`~40px` nos sobrepostos, `~85px` nos ordinários) sem abrir a folha móvel.
