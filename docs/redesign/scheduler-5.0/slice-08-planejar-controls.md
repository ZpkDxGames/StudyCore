# StudyCore 5.0 — Slice 08 (Split): Controles Compartilhados em `Planejar`

## 1. Decisão de separação e contexto factual

- **Data:** 2026-12-05
- **Base pública verificada (`origin/redesign/5.0-beta`, intocada):**
  - Commit: `d103a4b2acfdfe039f200d4c7489a3e39de4a3b4`
  - Tree: `3b80ae094571e00d85d31207eb1171a057e231cb`
- **Branch local deste split:** `redesign/5.0-planejar-controls` (criada diretamente sobre `d103a4b2acfdfe039f200d4c7489a3e39de4a3b4`)
- **Branch anterior preservada intacta:** `redesign/5.0-shared-controls` em `762884c04b617ec850eacd3285ff07820e97f2b4` (tree `23e7c0b8ad4ad2c14cb64ec78cf30c4c86d865ba`), com seus artefatos r1/r2/r3 preservados.
- **Resultado real da r3 e escolha explícita de Tonim:**
  - No QA independente da r3 (`762884c0`), a suíte Vitest passou **`144/144` três vezes seguidas**, e o fluxo de `Planejar` (botões, banner de status, folha móvel, foco exato no fechamento inicial e pós-Mover -> Desfazer -> `Escape`) validou corretamente.
  - Entretanto, no Chromium real em `390×400` tema escuro sob **200% de zoom**, o dropdown customizado de `Desempenho` ainda saltou/fechou ao tentar reabrir após o pan, motivo pelo qual a r3 **não foi publicada**.
  - Tonim escolheu explicitamente: ***"Keep the current dropdown and verify the other controls separately."***
  - Este branch isola **exclusivamente** os controles compartilhados e o endurecimento de foco de `Planejar` portados de `762884c0`, mantendo `Desempenho` (`PerformanceAcademicView.tsx`) e o `<select>` nativo de filtro por disciplina **byte a byte idênticos** ao beta publicado `d103a4b2`.

## 2. Escopo cumulativo e mudanças na casca compartilhada

### Novos primitivos escopados em `src/features/scheduler-preview/components/primitives/`
1. **`PreviewButton.tsx`** — botão semântico escopado (`primary`, `soft`, `secondary`, `resolved`, `icon`, `size="md" | "sm"`, `fullWidth`, encaminhamento de `ref`, atributos `data-*` tipados, alvos táteis `>= 44 px` em mobile e estados explícitos de foco/pressionado/desabilitado).
2. **`PreviewStatusBanner.tsx`** — superfície visual estável para feedback operacional de `Planejar` (`tone="neutral" | "conflict" | "resolved"`, altura mínima `min-h-[54px]` sem refluxo vertical ou variante compacta no inspetor). Intencionalmente sem `role="status"` ou `aria-live`, mantendo a única região viva polida em `SchedulerPreviewApp.tsx`.
3. **`PreviewSheetSurface.tsx`** — folha inferior acessível sobre `@radix-ui/react-dialog` (portal temático `.sc5-root[data-sc5-theme]` em `Claro`/`Escuro`/`OLED`, superfície `.sc5-sheet-surface`, suporte a rodapé sticky, `SheetUnmountFocusGuard` montado dentro de `Dialog.Content` com callback estável `onContentUnmount`, e `onCloseAutoFocus` com `event.preventDefault()` que protege contra regressão a `BODY` sem jamais roubar foco de outro alvo focado pelo usuário).

### Adoção exclusiva em `Planejar`
- **`src/features/scheduler-preview/components/MobileInspectorSheet.tsx`:** delega a renderização para `PreviewSheetSurface`, preservando 100% da assinatura `MobileInspectorSheetProps` (retrocompatível com `IdbSchedulerPreviewApp.tsx`, intocado).
- **`src/features/scheduler-preview/components/ConflictInspectorContent.tsx`:** adota `PreviewButton` (fechar, carregar cenário, confirmar movimento e desfazer inline/sticky) e `PreviewStatusBanner` (cartões de conflito e conflito resolvido).
- **`src/features/scheduler-preview/scheduler-preview.css`:** adiciona **exclusivamente** `.sc5-sheet-surface` e sua inclusão nos blocos `@media (prefers-reduced-transparency: reduce)` e `@media (forced-colors: active)` — **zero** regras ou tokens `.sc5-select-*`.

### Mudanças na casca compartilhada (`src/features/scheduler-preview/SchedulerPreviewApp.tsx`) e justificativa
1. **Faixa operacional de `Planejar` (linhas 1172–1298):** substitui os wrappers/botões manuais do cabeçalho de `Planejar` por `PreviewStatusBanner` e `PreviewButton`, mantendo intacta a única região viva polida (`<div role="status" aria-live="polite" aria-atomic="true">`). Necessário porque a faixa operacional de `Planejar` reside na casca principal.
2. **Ciclo de foco da folha móvel de `Planejar` (`sheetTriggerKind`, `pendingRescheduleFocusRafRef`, `cancelPendingRescheduleFocus`, `handleMobileSheetOpenChange`, `getReturnFocusTarget` com `resolveFirstVisibleFocusable`):** necessário para restaurar exatamente o gatilho original quando ainda conectado, ou o substituto visível correspondente (`[data-sc5-header-conflict-action]` / `[data-sc5-conflict-trigger]` -> evento selecionado -> `Desfazer` -> `<main id="sc5-main-schedule">`) após `Mover -> Desfazer -> Escape`, cancelando qualquer `requestAnimationFrame` pendente para evitar roubo tardio de foco.
3. **Cancelamento explícito de `initialHashRafId` via `window.cancelAnimationFrame` no cleanup de `useEffect` (linhas 275–312):** higiene estrita da casca compartilhada para impedir callbacks de navegação pendentes após desmontagem.

### Explicitamente intocado (byte a byte idêntico a `d103a4b2`)
- `PerformanceAcademicView.tsx` (incluindo o `<select id="sc5-perf-study-subject-filter">` nativo, gráficos, tabelas e métricas `270 min`, `5,50`, `0,00` vs `—`).
- `CompactSectionNav.tsx` e continuidade de foco de `767/768` e `1279/1280` (Slice 07 r2).
- `engine/`, `types.ts`, `persistence/`, `idb-preview/`, rotas legadas (`src/app`), `src/lib`, `src/state`, `src/types`, `package.json`, `package-lock.json`, CI e configuração Vercel.
- Nenhum `PreviewSelect.tsx`, nenhum estilo `.sc5-select-*` e nenhum range slider sintético (`rg -n 'type="range"' src/` = `0`).

## 3. Testes de regressão independentes

Em `tests/integration/scheduler-preview-ui.test.tsx`:
- Todos os **142 testes** originais do beta (`d103a4b2`) permanecem inalterados (incluindo Testes 19 e 22 exercitando o `<select>` nativo de `Desempenho`), com apenas `window.history.replaceState(null, "", "/")` adicionado em `afterEach` para isolamento limpo.
- Adicionados **2 testes focados e independentes de `Planejar`** (total esperado: **144 testes**):
  - **Teste 25 (`Planejar` mobile):** verifica `PreviewStatusBanner` (`neutral`/`conflict`/`resolved`), `PreviewButton` (`primary`/`resolved`/`icon`), `PreviewSheetSurface` em tema `Escuro`, rodapés sticky, exatamente `1` região viva `[role="status"]` polida, restauração exata no `Escape` pré-desfazer (`reviewBtn`), restauração exata no `Mover -> Desfazer -> Escape` (`restoredReviewBtn`) após aguardar o ciclo completo de fechamento assíncrono do Radix Dialog (`vi.waitFor` + verificação pós-`setTimeout(0)` contra clobber para `BODY`), e fechamento via botão `X` no estado resolvido (foco conectado dentro de `#sc5-main-schedule`).
  - **Teste 26 (`Planejar` desktop + não roubo de foco + filtro nativo intacto):** verifica o inspetor desktop `1440 px` (`PreviewButton`, `PreviewStatusBanner`, move/undo, fechamento ordinário e `1` `[role="status"]`), confirma que o `<select id="sc5-perf-study-subject-filter">` nativo em `Desempenho` segue funcional (`4h 30min -> 2h -> 4h 30min`), e valida diretamente em `PreviewSheetSurface` (tema `OLED`) que fechar a folha enquanto o foco já foi transferido para outro controle vivo do usuário (`userTargetEl`) não rouba foco.

## 4. Verificações executadas nesta VM e pendentes na nuvem

### Executado e aprovado nesta VM (Node `v22.23.5`)
- `prettier --parser typescript` (7/7 arquivos TS/TSX alterados/criados) e `prettier --parser css` (`scheduler-preview.css`): exit `0`.
- Verificação estrita de isolamento: `git diff d103a4b2 -- PerformanceAcademicView.tsx CompactSectionNav.tsx engine persistence idb-preview package.json package-lock.json` vazio; `0` arquivos ou referências a `PreviewSelect` / `sc5-select` em `src/` e `tests/`.
- Auditoria estática: `102` variáveis `--sc5-*` definidas, `0` ausentes, `0` imports não utilizados, `0` `any`, exatamente `1` `role="status"` e `1` `aria-live` em `SchedulerPreviewApp.tsx` (`0` em `PreviewStatusBanner.tsx` e `ConflictInspectorContent.tsx`).
- Matemática de domínio em Node 22 (`270/120/90/0 min`, `5,50`, `0,00`, `—`) e `verify-slice-03.mjs` (`6/6`, `60/60` corridas, `10/10` aborts): exit `0`.
- `git diff --check d103a4b2..HEAD`: limpo.

### Não executado nesta VM (pendente para QA independente na nuvem)
- Limitação de ambiente: VM offline com Node `v22.23.5` (projeto requer `>=24.0.0`), `node_modules/` ausente e sem Chromium interativo.
- Obrigatório na nuvem antes de qualquer aprovação/publicação: `npm run lint`, `npm run typecheck`, `npm run build`, **3 execuções completas** de `npm run test` (`144/144`), e auditoria real em Chromium (toque, teclado e `axe-core`) em telefone curto, fronteiras tablet (`767/768`, `1279/1280`) e desktop (`1440×900`), nos 3 temas e movimento reduzido, confirmando inclusive que o filtro nativo original de `Desempenho` segue funcionando normalmente.

## 5. Correção pós-QA na nuvem (r2 — 2026-12-05, sobre `9bd4deb2`)

- **Contexto verificado no candidato `9bd4deb2`:** `lint`, `typecheck`, `build` e a validação em Chromium de `Planejar` (incluindo `Mover -> Desfazer -> Escape`) e do filtro nativo de `Desempenho` passaram. Em 3 execuções completas de Vitest na nuvem o resultado foi `143/144` na mesma linha do novo teste desktop (Teste 26, linha 2576), pois o seletor genérico `aside` capturava a navegação lateral em vez do inspetor de conflitos; uma cópia diagnóstica independente apenas com essas duas correções passou no teste direcionado, restando as 3 suítes completas sobre o commit corrigido.
- **Alteração estrita (zero mudanças em código de produto, CSS, dependências, persistência ou deploy):**
  - Em `tests/integration/scheduler-preview-ui.test.tsx` (apenas Teste 26):
    1. Seletor alterado de `aside` para `aside[aria-label="Detalhes do compromisso e resolução de conflitos"]`.
    2. Asserção após fechar o inspetor desktop alinhada ao texto real do estado vazio em `i18n/pt-BR.ts`: `"Nenhum compromisso selecionado"` (antes `"Selecione um bloco"`).
- **Verificações executadas nesta VM (Node `v22.23.5`, `node_modules/` ausente):**
  - `prettier --parser typescript tests/integration/scheduler-preview-ui.test.tsx`: exit `0`.
  - Confirmação de zero alterações em `src/`, `package.json` e `package-lock.json`; correspondência exata das strings verificada em `SchedulerPreviewApp.tsx:1379` e `i18n/pt-BR.ts:235`.
  - `git diff --check 9bd4deb2..HEAD`: limpo.
- **Pendentes na nuvem (bloqueados nesta VM por Node 22 / falta de `node_modules/`):** 3 execuções completas de `npm run test` (`144/144`) sobre o commit r2, além de reconfirmação de `lint`, `typecheck` e `build`.
