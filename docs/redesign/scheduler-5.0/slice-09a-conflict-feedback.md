# StudyCore 5.0 — Slice 09A: Feedback de Conflito e Detalhes do Compromisso (`Planejar`)

- **Data:** 2026-12-06
- **Branch local:** `redesign/5.0-conflict-feedback`
- **Base pública verificada:** `origin/redesign/5.0-beta` @ `0a17ad38457b19db9dd6dbd5ec67d5b800bc6cf3` (tree `5625bbed57aa8bec48be4851cb2c9b5273c1a037`)
- **Escopo:** apenas apresentação, testes de integração direcionados e documentação do fluxo em memória de `Planejar` em `/scheduler-preview`.
- **Fora de escopo (intactos byte a byte):** `reducer.ts`, `types.ts`, motor de conflitos/horários, grade semanal (`WeekClockGrid.tsx`, `WeekFocusView.tsx`), barra lateral (`SchedulerSidebar.tsx`), navegação compacta (`CompactSectionNav.tsx`), `Desempenho` e seu `<select>` nativo (`PerformanceAcademicView.tsx`), `persistence/`, `idb-preview/` (prévia local desabilitada permanece desabilitada), rotas legadas, CSS global/preview, `package.json`, CI e configuração Vercel.

---

## 1. Problema resolvido

Após resolver um conflito na prévia em memória de `Planejar`:
1. Existiam duas superfícies verdes concorrentes de sucesso e até dois botões `Desfazer movimentação` (um na faixa superior de `Planejar` e outro no inspetor lateral no desktop ou atrás do modal no celular).
2. A cópia de confirmação usava particípio masculino fixo (`"movido"` / `"foi movido"`), inadequado para títulos de gênero neutro ou feminino em pt-BR (ex.: *"Revisão de cálculo"*).
3. Como `CONFIRM_RESCHEDULE` mantém o compromisso fixo (`Laboratório de dados`) selecionado no inspetor, o cartão verde completo substituía visualmente o contexto do compromisso selecionado e também aparecia ao inspecionar outros compromissos do mesmo dia que não participaram do conflito.

---

## 2. Solução implementada

### 2.1. Dono único do feedback de sucesso e exatamente um `Desfazer` acessível por contexto
- **Sem temporizadores nem perda automática do `Desfazer`:** o único botão `Desfazer movimentação` permanece disponível durante a sessão em memória sem auto-fechamento, sem múltiplas pilhas de histórico e sem armazenamento extra.
- **Desktop (`>=1280px`) e folha móvel fechada (`<1280px`):** a faixa operacional do cabeçalho de `Planejar` (`[data-sc5-week-status="clear"]`) é a única dona do status verde (`Conflito resolvido · Sem conflitos na semana · Novo horário de ...`) e do botão `[data-sc5-undo-action="banner"]`. O `<aside>` lateral passa `showUndoAction={false}` e `compactChangeSummary` — nunca exibe cartão verde concorrente nem segundo `Desfazer`.
- **Folha móvel aberta (`<1280px`, `effectiveSheetOpen === true`):** enquanto o diálogo modal está aberto sobre a tela, a faixa de `Planejar` oculta seu botão de desfazer (evitando botão oculto/duplicado no DOM atrás do modal). Quando o compromisso aberto é o evento ajustado ou sua contraparte de sobreposição, o rodapé fixo da folha (`[data-sc5-sheet-action-footer="undo"]`) mantém o único `[data-sc5-undo-action="sheet"]` dentro da armadilha de foco do modal. Ao fechar a folha (`Escape`, `X` ou redimensionamento para desktop), `[data-sc5-undo-action="banner"]` reaparece imediatamente na faixa de `Planejar`.

### 2.2. Cópia neutra em pt-BR e anunciador único
- Em `src/features/scheduler-preview/i18n/pt-BR.ts`, foram removidas as ocorrências de `"movido"` / `"foi movido"` na faixa de `Planejar`, no resumo do inspetor e no anúncio educado (`announcements.rescheduled`), adotando formato neutro em pt-BR: `Novo horário de <título>: <intervalo>`.
- Mantida exatamente **1** região viva educada (`[role="status"][aria-live="polite"]`) em `SchedulerPreviewApp.tsx`, sem anunciadores duplicados.

### 2.3. Detalhes sempre sobre o compromisso selecionado + nota secundária compacta
- Em `src/features/scheduler-preview/components/ConflictInspectorContent.tsx`:
  - O cabeçalho do inspetor mantém título (`<h2>`), disciplina (`[data-sc5-inspector-subject]`), categoria/duração e horário próprio (`[data-sc5-inspector-time]`) como informação primária.
  - No modo `compactChangeSummary`, compromissos sem conflito sempre mostram seu próprio status primário (`Horário livre de conflitos`).
  - Se o compromisso selecionado **é** o compromisso ajustado (`Revisão de cálculo`), exibe apenas a nota compacta `[data-sc5-last-move-note="self"]` (*Último ajuste nesta sessão: Antes -> Depois*).
  - Se o compromisso selecionado **era a contraparte sobreposta** do ajuste (`Laboratório de dados`), exibe a nota compacta `[data-sc5-last-move-note="other"]` (*Último ajuste do dia (outro compromisso)*), nomeando explicitamente `Revisão de cálculo`, seus horários antigo/novo e o botão real `[data-sc5-inspect-moved-event]` (`Ver detalhes de Revisão de cálculo`), que dispara a ação existente `SELECT_OCCURRENCE` do reducer.
  - Compromissos não relacionados — tanto em outro dia (ex.: segunda `07/12`, mesmo com título igual `Revisão de cálculo`) quanto no mesmo dia fora da faixa anterior de sobreposição (ex.: `Cálculo II` quarta `09:00–10:30`) — exibem **zero** nota de último ajuste, mantendo `Desfazer` acessível na faixa de `Planejar`.
- **Compatibilidade com `IdbSchedulerPreviewApp.tsx`:** as novas props (`showUndoAction = true`, `compactChangeSummary = false`, `onSelectMovedEvent`, `headingRef`) são opcionais com padrões retrógrados; `IdbSchedulerPreviewApp.tsx` permanece intocado.

### 2.4. Continuidade de foco
- Em `SchedulerPreviewApp.tsx`, `isDeeplyVisibleFocusable` / `resolveDeeplyVisibleFocusable` verificam ancestralidade oculta (`display: none` / `visibility: hidden`) para que recuperação de foco após `Mover`, `Desfazer`, `Ver detalhes de ...`, fechamento do `<aside>` desktop, `Escape`/`X` na folha móvel e transição `<1280 ↔ >=1280` sempre chegue a um controle conectado e visível, nunca caindo para `BODY` nem roubando foco de um alvo ativo do usuário.

---

## 3. Arquivos alterados

1. `src/features/scheduler-preview/i18n/pt-BR.ts` — chaves e cópia neutra em pt-BR (`newTimePrefix`, `lastAdjustmentSelfHeading`, `lastAdjustmentOtherHeading`, `inspectMovedEventAction`, `conflictResolvedBody`, `announcements.rescheduled`).
2. `src/features/scheduler-preview/components/ConflictInspectorContent.tsx` — detalhes primários do compromisso (incluindo disciplina), nota secundária compacta (`self`/`other`), navegação real para o compromisso ajustado, checagem geométrica da contraparte anterior e controle único de `Desfazer` com compatibilidade total para `IdbSchedulerPreviewApp.tsx`.
3. `src/features/scheduler-preview/SchedulerPreviewApp.tsx` — dono único do banner/`Desfazer` na faixa de `Planejar`, passagem limpa do `Desfazer` entre modal móvel e banner, recuperação de foco visível em profundidade (`resolveDeeplyVisibleFocusable`) e foco no título ao abrir detalhes do compromisso ajustado ou fechar o inspetor desktop.
4. `tests/integration/scheduler-preview-ui.test.tsx`:
   - **2 asserções substituídas (explicitamente documentadas):** no Teste 25 (folha móvel) e no Teste 26 (desktop), as asserções antigas da Slice 08 que esperavam um segundo cartão verde `[data-sc5-status-tone="resolved"]` / segundo botão `Desfazer` dentro do corpo do inspetor foram atualizadas para validar a regra da Slice 09A (nota compacta `[data-sc5-last-move-note="other"]` + exatamente 1 `[data-sc5-undo-action]` no contexto ativo).
   - **2 novos testes de regressão (Testes 27 e 28 — 146 testes esperados na suíte completa):** cobrem cópia neutra sem `"movido"`, anunciador educado único, `Desfazer` único no banner desktop e na transição modal↔banner em `390px`, detalhes primários + navegação real para `Revisão de cálculo`, isolamento de compromissos não relacionados (mesmo dia `09:00` e segunda `07/12` com título igual) e continuidade de foco sem cair em `BODY`.
5. `docs/redesign/scheduler-5.0/slice-09a-conflict-feedback.md` e `DEVELOPMENT_LOG.md`.

---

## 4. Verificações executadas nesta VM vs. pendentes na nuvem

### Executado nesta VM (offline, Node `v22.23.5`, sem `node_modules/` e sem Chromium interativo)
- Formatação/sintaxe via `prettier --parser typescript` nos 4 arquivos `.ts`/`.tsx` alterados.
- Auditoria estática: `0` imports não utilizados, `0` `any`, `0` ocorrências de `"movido"` em `pt-BR.ts`, `ConflictInspectorContent.tsx` e `SchedulerPreviewApp.tsx`, exatamente `1` `role="status"` / `aria-live` em `SchedulerPreviewApp.tsx`, e diff vazio em `reducer.ts`, `types.ts`, `WeekClockGrid.tsx`, `WeekFocusView.tsx`, `SchedulerSidebar.tsx`, `CompactSectionNav.tsx`, `PerformanceAcademicView.tsx`, `persistence/`, `idb-preview/`, `src/app/`, `src/lib/`, `src/state/`, `package*.json` e configurações de deploy.
- Verificação em runtime (Node 22 `--experimental-strip-types`): validação de `PT_BR_COPY.announcements.rescheduled`, `PT_BR_COPY.inspector.conflictResolvedBody` e `inspectMovedEventAction` (cópia neutra sem `"movido"`), geometria de conflito/contraparte em `fixture.ts`/`conflicts.ts` (`14:00–15:00` → `16:00–17:30`, `Laboratório de dados` sobreposto e `Cálculo II` 09:00 isolado), médias ponderadas em `src/lib/domain/grades.ts` (`5,50`, `0,00` vs `—`) e `verify-slice-03.mjs` (`6/6`).
- `git diff --check 0a17ad38..HEAD` sem problemas de espaço em branco ou conflitos.

### Pendente para QA independente na nuvem (Node `>=24.0.0` + `node_modules/` + Chromium/`axe`)
- `npm run lint`, `npm run typecheck`, `npm run build` e execuções completas de `npm run test` (esperados `146/146`, incluindo Testes 25–28 atualizados/novos).
- Verificação em Chromium real + `axe-core` nos viewports `390×400`, `390×844`, `767/768`, `1279/1280` e `1440×900`, nos 3 temas (`Claro`, `Escuro`, `OLED`) e com movimento reduzido:
  - Exatamente 1 `Desfazer` visível/acionável em cada estado (banner no desktop, rodapé do modal quando aberto no celular, banner imediato ao fechar o modal, zero `Desfazer` oculto/duplicado atrás do modal).
  - Detalhes primários em `Laboratório de dados` após mover, clique em `Ver detalhes de Revisão de cálculo` mudando para `Revisão de cálculo`, isolamento em compromisso não relacionado (quarta `09:00` e segunda `07/12`) com `Desfazer` intacto na faixa de `Planejar`.
  - Continuidade de foco por teclado em `Mover`, `Desfazer`, `Ver detalhes`, `Escape`, `X` e redimensionamento `<1280 ↔ >=1280` sem cair para `BODY`.
  - Preservação do filtro `<select>` nativo em `Desempenho` e do bloqueio da prévia local desabilitada.

---

## 5. Revisão r2 (pós-QA independente na nuvem, sobre `6b20a610`)

Na auditoria independente na nuvem sobre `6b20a610`, `lint`, `typecheck`, `build` e os fluxos principais em Chromium (`Claro`/`Escuro`/`OLED`, breakpoints e 17 varreduras `axe-core`) passaram sem violações reportadas, mas foram registrados 1 bug real de visibilidade em telefone curto e 2 falhas determinísticas de asserção na suíte Vitest (`144/146` em 3 execuções):

1. **Bug real de visibilidade em `390×400` escuro (`SchedulerPreviewApp.tsx`):** após `Carregar semana fictícia → Resolver conflito → Mover bloco de estudo` e rolar a folha até `"Ver detalhes de Revisão de cálculo"` (`scrollTop = 130`), `handleSelectMovedEvent` focava o título com `preventScroll: true` deixando-o recortado fora da folha (`y = -24.5..3.5` com folha em `y = 56..400`).
   - **Correção:** adicionados `computeSheetLocalScrollTop` e `scrollHeadingIntoSheetViewport` em `SchedulerPreviewApp.tsx`, acionados em `handleSelectMovedEvent` antes de `target.focus({ preventScroll: true })`. Ajusta **apenas** `scrollTop` de `[data-sc5-sheet-surface]` o mínimo necessário (com margem de `16px` do topo da folha e acima de `[data-sc5-sheet-action-footer]`, sem `scrollIntoView()` para não mover a rolagem global da página, sem animação de rolagem para respeitar `prefers-reduced-motion` e sem alterar o comportamento no `<aside>` desktop). Na geometria real `390×400`, reduz `scrollTop` de `130` para `33`, posicionando o título focado em `y = 72.5..100.5`.
2. **Duas asserções determinísticas em `tests/integration/scheduler-preview-ui.test.tsx`:**
   - Linha ~324 (Teste 5): após o gatilho `[data-sc5-header-conflict-action]` desaparecer com `Mover` e fechar o modal, o retorno deliberado de foco é o único `[data-sc5-undo-action="banner"]`; preservada a preparação real de foco (`focus()` antes de `click()`) e atualizada a asserção para esse controle exato.
   - Linha ~2921 (Teste 28): `sheet.querySelector("h2")` resolvia o `<h2 class="sr-only">` interno de `Dialog.Title` do Radix; atualizado para `[data-sc5-inspector-body] h2` mantendo a verificação exata de foco contido na folha.
3. **Nova regressão (Teste 29 — `147` testes esperados):** valida a reprodução exata `390×400` (`scrollTop = 130`, `y = -24.5..3.5` → `scrollTop = 33`, `y = 72.5..100.5`), foco exato em `[data-sc5-inspector-body] h2`, ausência de salto em `window.scrollTo`/`window.scrollBy`/`window.scrollY` e fronteiras de `computeSheetLocalScrollTop` (já visível, oclusão por rodapé fixo, clamp em `0` e geometria não medida).

### Verificações r2 executadas nesta VM vs. pendentes na nuvem
- **Nesta VM (offline, Node `v22.23.5`, `node_modules/` ausente):** `prettier --parser typescript` (2/2 arquivos alterados OK), auditoria estática (`0` imports não utilizados, `0` `any`, `0` ocorrências de `scrollIntoView`, `0` `"movido"` em `pt-BR.ts`/`ConflictInspectorContent.tsx`/`SchedulerPreviewApp.tsx`, exatamente `1` `role="status"`/`aria-live` em `SchedulerPreviewApp.tsx`), execução em Node 22 da lógica pura `computeSheetLocalScrollTop` nos 5 cenários geométricos (incluindo `390×400` `130 -> 33` e oclusão de rodapé fixo `0 -> 27`) e `git diff --check 6b20a610..HEAD`.
- **Pendente na nuvem (Node `>=24.0.0` + `node_modules/` + Chromium):** `npm run lint`, `npm run typecheck`, `npm run build`, execuções completas de `npm run test` (`147/147`) e reteste real em Chromium `390×400` escuro confirmando visibilidade imediata do título focado sem salto de página nem oclusão do rodapé fixo.
