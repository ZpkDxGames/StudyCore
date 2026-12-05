# StudyCore 5.0 — Slice 07: Navegação Compacta, Movimento Proposital e Polimento de Desempenho

- **Data:** 2026-12-05
- **Branch local:** `redesign/5.0-navigation-motion-performance`
- **Base verificada:** `origin/redesign/5.0-beta` obtida via fetch somente leitura em `316d57f72bfb005948c93791ed15adb20902aecb` (tree `3f01fdf840bbcdcdeb4975e943da69cbf0ca93b8`)
- **Direção aprovada por Tonim:** *"compact topbar dropdown, animation, richer colorful details, and better performance charts"*
- **Escopo:** apenas apresentação/casca de UI, CSS escopado, testes direcionados e documentação da prévia em memória `/scheduler-preview`. Nenhuma alteração no motor/domínio/matemática/fixtures, `persistence/`, `idb-preview/`, `src/app`, `src/lib`, `src/state`, `src/types`, rotas legadas, dependências, CI ou Vercel.

---

## 1. Melhorias implementadas

### 1.1 Navegação compacta (`<768px` disclosure + `768..1279px` inline + `>=1280px` sidebar)
- Novo componente `src/features/scheduler-preview/components/CompactSectionNav.tsx` renderizado dentro do único `<header data-sc5-compact-bar>` (`relative z-30 xl:hidden`), expondo estritamente **um** `<nav aria-label="ÁREA DE ESTUDO">` visível em cada breakpoint (`767/768 px` e `1279/1280 px`), sem divergência de SSR/hidratação e sem overflow em `320 px`.
- **Abaixo de `768 px` (`md:hidden`):** substitui a grade de 6 botões por um único botão disclosure acessível (`data-sc5-compact-nav-trigger`, alvo mínimo `44 px` / `min-h-11`, `aria-expanded`, `aria-controls="sc5-compact-section-list"`) exibindo ícone colorido da seção atual, rótulo ativo e contagem ativa (atividades pendentes / lembretes / disciplinas ativas).
  - Usa botões nativos dentro de `<nav>` (nenhum uso indevido de `role="menu"` / `role="menuitem"`).
  - Painel popover (`data-sc5-compact-nav-panel`, `.sc5-popover-surface`) com rolagem e limite de altura em viewports curtas (`max-h-[min(65dvh,calc(100dvh-10rem))] overflow-y-auto overscroll-contain`).
  - Indicador não dependente de cor na seção atual (`aria-current="page"`, barra lateral, ícone `Check` e selo textual `"Atual"`).
  - Teclado e saída: `Tab`/`Enter`/`Space` nativos; `Escape` fecha e restaura foco ao botão acionador exato; clique/toque externo (`pointerdown`/`mousedown`) e perda de foco fecham sem roubar foco; mudança de breakpoint para `>=768 px` (`matchMedia("(min-width: 768px)")`) encerra o painel automaticamente; seleção de outra seção move o foco de forma útil para `#sc5-main-schedule` (`preventScroll: true`), preservando hashes diretos, `hashchange` e `popstate` Voltar/Avançar.
- **`768–1279 px` (`hidden md:grid md:grid-cols-6`):** mantém a navegação inline de 6 seções para tablet, preservando `Voltar ao StudyCore atual`, alternador de tema, contagens de lembretes e controles de dados fictícios.

### 1.2 Movimento proposital e profundidade visual colorida (`Claro`, `Escuro`, `OLED`)
- Tokens semânticos de duração em `src/features/scheduler-preview/scheduler-preview.css`: `--sc5-dur-feedback: 130ms` (`100–160 ms`) e `--sc5-dur-component: 210ms` (`180–260 ms`), usando apenas transições interrompíveis de `opacity`/`transform` (e `width`/`height` nas barras de gráfico), sem deslocamento de layout, sem loops e sem nova biblioteca de movimento.
- Entrada sutil de seção (`.sc5-section-enter`, `190 ms`) acionada **somente** em trocas explícitas de seção (`sectionTransitionSeq > 0`), preservando a pintura inicial estável de `Planejar`, o rodapé fixo do sheet móvel e mover/desfazer.
- Camada Tahoe sutil (`.sc5-popover-surface` com fallback sólido e desligamento automático em `prefers-reduced-transparency: reduce` e `forced-colors: active`) e paleta colorida harmônica nos 3 temas (102 tokens em `Claro` com paridade completa em `Escuro` e `OLED`, mantendo canvas `#000000` puro em `OLED`).
- `@media (prefers-reduced-motion: reduce)` remove qualquer deslocamento (`transform: none !important`), animação (`animation: none !important`) e atraso (`transition-duration: 0.01ms !important; transition-delay: 0ms !important`) em todas as classes animadas.

### 1.3 Polimento dos gráficos de `Desempenho` e correção de `aria-prohibited-attr`
- Em `src/features/scheduler-preview/components/PerformanceAcademicView.tsx`:
  - **Semântica preservada e corrigida:** mantém os 4 KPIs em `<dl> > <div> > [<dt>, <dd>]` válidos (r2) com cartões coloridos por categoria, e elimina o aviso incompleto do `axe` (`aria-prohibited-attr` em `<div aria-label>` genérico) tornando os gráficos visuais decorativos (`aria-hidden="true"`) pareados com as 2 tabelas semânticas completas e nomeadas logo abaixo.
  - **Gráfico de médias (`0–10`):** escala explícita `0`, `2,5`, `5`, `7,5`, `10` com linhas de grade e eixo de origem; nota real **`0,00` marcada na origem (`data-sc5-perf-zero-origin` + `data-sc5-perf-origin-marker`) sem barra de comprimento diferente de zero** (`[data-sc5-perf-grade-fill="subj-bd"]` ausente); disciplinas sem nota (`—`) listadas separadamente na faixa `data-sc5-perf-ungraded-strip` (nunca plotadas como zero).
  - **Gráfico semanal de estudo real (`Seg–Dom`):** escala dinâmica no eixo Y (`60m`/`90m`/`120m`/múltiplos de `30m`/`60m`), linhas de grade tracejadas, linha de base sólida, valores exatos em minutos e dias do mês visíveis sem hover, dias zerados apoiados na base sem barra falsa, e resumos claros para estados `empty` (todos zero), `single` (registro único), `normal` e `heavy` (semana intensa).
  - Valores exatos e links legados preservados integralmente: `270 min` (`4h 30min`) iniciais, amostra opt-in `8,00` / `8,50` / `0,00` / `—` e média geral `5,50`, `/avaliacoes` e `/desempenho`.

---

## 2. Arquivos alterados e asserções de teste

- **Código UI/CSS:**
  - `src/features/scheduler-preview/components/CompactSectionNav.tsx` *(novo)*
  - `src/features/scheduler-preview/SchedulerPreviewApp.tsx`
  - `src/features/scheduler-preview/components/SchedulerSidebar.tsx`
  - `src/features/scheduler-preview/components/PerformanceAcademicView.tsx`
  - `src/features/scheduler-preview/components/StudyLogView.tsx`
  - `src/features/scheduler-preview/scheduler-preview.css`
- **Testes (`tests/integration/scheduler-preview-ui.test.tsx`, 140 testes esperados no total = 138 base + 2 novos):**
  - Test 15 atualizado para refletir a interação do disclosure em `390 px` e manter a navegação inline de 6 seções em `768 px` (preservando link legado e navegação real).
  - Test 18 ampliado para cobrir `[320, 390, 767, 768, 1279, 1280, 1440]` e garantir exatamente 1 `<nav aria-label="ÁREA DE ESTUDO">` na barra compacta.
  - Novo Test 21: disclosure `<768 px` (`min-h-11`, `Atual` + `aria-current="page"`, scroll clamping, `Escape` devolvendo foco ao trigger, clique externo, saída automática em `>=768 px`, foco em `#sc5-main-schedule` após seleção e `hashchange`).
  - Novo Test 22: semântica dos gráficos de `Desempenho` (zero `<div aria-label>` genérico sem role, gráficos `aria-hidden="true"` + 2 tabelas, escala `0–10`, zero na origem sem barra preenchida, separação de não avaliadas `—`, estados `normal` / `single` / `empty`).
- **Documentação:** `docs/redesign/scheduler-5.0/slice-07-nav-motion-performance.md` e `DEVELOPMENT_LOG.md`.

---

## 3. Verificações executadas nesta VM vs. pendentes na nuvem

### Executado e aprovado nesta VM (Node `v22.23.5`, `node_modules/` ausente)
1. **Parse sintático (`prettier --parser css` e `prettier --parser typescript`):** aprovado (exit `0`) nos 7 arquivos CSS/TS/TSX criados ou modificados.
2. **Auditoria estática automatizada (Node 22):**
   - `102` tokens CSS em `Claro` com `0` tokens faltantes em `Escuro` e `0` em `OLED`.
   - `0` variáveis `--sc5-*` não definidas nos componentes.
   - `0` imports não utilizados e `0` anotações `any`.
   - `0` usos de `role="menu"`/`role="menuitem"` em `CompactSectionNav.tsx`.
   - `0` `<div aria-label>` genéricos sem `role` em `PerformanceAcademicView.tsx` e `0` `<p>` irmãos de `<dt>`/`<dd>` em `<dl>`.
   - `100%` das classes animadas cobertas por `@media (prefers-reduced-motion: reduce)`.
   - `0` chamadas em execução a `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`/`StudyCoreProvider`.
   - `0` arquivos fora do escopo modificados (`engine/`, `persistence/`, `idb-preview/`, `src/app`, `src/lib`, `src/state`, `src/types`, `package.json` intactos).
3. **Regressão do preview IndexedDB (`verify-slice-03.mjs`):** `6/6` cenários aprovados (`60/60` corridas, `10/10` aborts).
4. **Integridade Git/bundle:** `git diff --check 316d57f7..HEAD` limpo e `git bundle verify` aprovado.

### Bloqueado nesta VM offline (pendente para QA independente na nuvem em Node >=24 + Chromium)
- Ambiente local mantém Node `v22.23.5` (projeto exige `>=24.0.0`) e `node_modules/` ausente (rede offline; nenhuma configuração de sistema alterada).
- Não executados nesta VM (não alegados como aprovados): `npm run lint`, `npm run typecheck`, `npm run test` (Vitest — 140 testes esperados), `npm run build`, auditoria real em Chromium/`axe` nas larguras `320, 390, 767, 768, 1024, 1279, 1280, 1440, 1920` (3 temas + movimento reduzido + dropdown aberto + gráficos vazio/carregado/filtrado) e capturas de tela antes/depois em `390` e `1440`.

---

## 4. Correção pós-QA na nuvem (r2, 2026-12-05, sobre `2ae80076`)

Após o QA independente na nuvem (140/140 testes Vitest, `typecheck`, `build` e `lint` aprovados), foram aplicadas exclusivamente as duas correções solicitadas para o dropdown compacto (mantendo `Desempenho`, movimento, dados `270 min` / `0,00` vs `—` / `5,50` e persistência intocados):

1. **Continuidade de foco por teclado entre breakpoints (`767 ↔ 768 px` e `1279 ↔ 1280 px`):**
   - `SchedulerPreviewApp.tsx` controla `mobileNavOpen` e rastreia via `focusin`/`pointerdown` apenas o controle de navegação atualmente focado (`phone-trigger`, `phone-option`, `tablet-inline`, `desktop-sidebar`).
   - Quando a mudança de breakpoint oculta exatamente a superfície de navegação focada (incluindo quando o Chromium redefine `document.activeElement` para `BODY` antes do evento `matchMedia` change), o foco é transferido com `preventScroll: true` (e confirmado no frame seguinte) para o controle visível correspondente:
     - `767 → 768`: opção `Planejar` (ou trigger na seção atual) → botão inline correspondente (`[data-sc5-compact-nav-section]`), fechando o dropdown.
     - `768 → 767`: botão inline `Desempenho` → botão trigger móvel (`[data-sc5-compact-nav-trigger]`).
     - `1279 ↔ 1280`: botão inline ↔ botão correspondente da sidebar desktop (`[data-sc5-nav-section]`).
   - Nunca rouba foco de conteúdo de `<main>`, diálogos, controles de tema ou qualquer controle que permaneça visível.
2. **Clamping real pelo `visualViewport` e posicionamento dinâmico do dropdown:**
   - `CompactSectionNav.tsx` exporta o cálculo puro `computeDropdownViewportLayout(triggerRect, viewport)` (gap `8 px`, margem `12 px`, sem offsets mágicos) medido no clique de abertura (zero salto no primeiro frame e zero `setState` em efeito) e atualizado dinamicamente em `window` `resize`/`scroll`, `visualViewport` `resize`/`scroll` e `ResizeObserver` no trigger.
   - Clamping verificado: `320×568` (`trigger.bottom = 196`) → `below`, `maxHeight = 352 px` (`y = 204..556 <= 568`); `390×400` → `below`, `maxHeight = 184 px` (`y = 204..388 <= 400`); `667×375` (`trigger.bottom = 132`) → `below`, `maxHeight = 223 px` (`y = 140..363 <= 375`); rolagem para `trigger.bottom = 96` → `284 px`; âncora baixa/zoom (`trigger.top = 290` em `390×400`) → inverte para `above` (`maxHeight = 270 px`, `y = 12..282`), com `scroll-py-1.5` e animação `.sc5-disclosure-panel[data-sc5-panel-placement="above"]` em `scheduler-preview.css` respeitando `prefers-reduced-motion: reduce`.
3. **Regressões adicionadas em `tests/integration/scheduler-preview-ui.test.tsx` (142 testes esperados):**
   - Test 23: transferência real de foco em `767→768` (opção e trigger), `768→767`, `1279→1280`, `1280→1279` com simulação de blur para `BODY` + garantia de não roubar foco de controles em `<main>`.
   - Test 24: geometria e DOM vivo de `computeDropdownViewportLayout` em `320×568`, `390×400`, `667×375`, rolagem dinâmica (`scroll`) e zoom/âncora baixa (`above`).

- **Executado nesta VM (Node `v22.23.5`, `node_modules/` ausente):** `prettier --parser css/typescript` nos 4 arquivos alterados, auditoria estática de imports/`any`/`prefers-reduced-motion`, verificação em Node 22 de `computeDropdownViewportLayout` (6 cenários incluindo `visualViewport.offsetTop`), revalidação de domínio (`270 min`, `0,00` vs `—`, `5,50`), `verify-slice-03.mjs` (`6/6`) e `git diff --check`.
- **Pendente para QA independente na nuvem (Node >=24 + Chromium/`axe`):** `npm run lint`, `typecheck`, `test` (142 testes), `build` e inspeção real em Chromium nos viewports `320×568`, `390×400`, `667×375`, `767/768`, `1279/1280`, rolagem, texto grande/zoom e `prefers-reduced-motion`.
