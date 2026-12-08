# StudyCore 5.0 — Slice 11A: `Disciplinas` e `Atividades` Persistentes em `/scheduler-preview/local`

- **Data:** 2026-12-06
- **Branch local:** `redesign/5.0-persistent-daily-work`
- **Base / parent exato:** `1906c677126c896fa2bde537f4ddd998a40ff6db` (tree `60905a306d2f006aab824c395b632f1a5cf50203` — Slice 10B r2)
- **Escopo autorizado por Tonim:** integrar fluxos persistentes de **`Disciplinas`** e **`Atividades`** exclusivamente na prévia local protegida (`/scheduler-preview/local`) sobre o mesmo protocolo atômico de IndexedDB com revisão verificada, como pré-requisito para a futura transferência guiada — sem implementar detecção de origem legada, UI de transferência, migração, outros módulos persistentes (`Avaliações`, `Estudos`, `Desempenho`) nem publicação.

---

## 1. Arquitetura e Alterações Realizadas

Todas as alterações de produto permaneceram estritamente dentro de `src/features/scheduler-preview/idb-preview/` (zero alterações em `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/state`, `src/types`, `guard.ts`, `persistence/`, beta público `/scheduler-preview`, rotas legadas, `package*.json` ou Vercel):

1. **Transações atômicas com checagem de revisão (`src/features/scheduler-preview/idb-preview/controller.ts`):**
   - Adicionada `checkSubjectDeletionSafety(subjectId, academic, schedule)` reutilizando `getSubjectDependencyCounts` de `@/lib/domain` e contabilizando **todos** os vínculos na agenda (`schedule.items`, tanto cronometrados quanto dia inteiro) além de atividades, avaliações e sessões de estudo.
   - Adicionado protocolo único `runRevisionCheckedWorkspaceMutation` sobre `driver.runReadWriteTransaction`, exigindo `live.revision === expectedRevision` (sem retry silencioso e sem alteração de bytes em erro/cancelamento/conflito de revisão), validando integridade de envelope (`validateLegacyEnvelope`), zero referências órfãs (`findDanglingSubjectReferences`) e registro completo (`validateStoredSnapshotRecord`) antes de confirmar `revision + 1` (zerando `lastMove` para evitar `Desfazer` obsoleto).
   - Adicionados 8 métodos atômicos em `IdbPreviewController`:
     - Disciplinas: `commitCreateSubject` (funciona inclusive sobre banco não inicializado `revisão #0 → #1`, sem inventar horários), `commitUpdateSubject` (propaga renomeação para `subjectLabel` e títulos espelhados dos blocos vinculados em `schedule.items` na mesma transação), `commitToggleSubjectArchive` (arquivar/reativar preservando histórico), `commitDeleteSubject` (bloqueia com `rejected-dangling-references` se `counts.total > 0`).
     - Atividades: `commitCreateAssignment` (bloqueia disciplina inexistente ou arquivada via `canLinkNewRecordToSubject`), `commitUpdateAssignment` (permite manter disciplina arquivada em registro histórico existente ou reatribuir para disciplina ativa, bloqueando novos vínculos com disciplina arquivada), `commitToggleAssignmentStatus` (concluir/reabrir), `commitDeleteAssignment`.
2. **Interfaces persistentes locais (`LocalSubjectsView.tsx` e `LocalAssignmentsView.tsx`):**
   - `LocalSubjectsView.tsx` (novo): reutiliza layout pt-BR, paleta de cores (`SUBJECT_COLOR_PALETTE`), validação (`validatePreviewSubjectInput`), `DailyWorkConfirmDialog` e foco sincronizado pós-commit (`useEffect` aguardando `!busy && deleteDialog === null`), sem sucesso otimista (o modal só fecha após `res.ok === true`; erros de validação ou `stale-revision` aparecem em `role="alert"`). Permite criar disciplinas mesmo com workspace vazio, além de manter a semana fictícia opt-in.
   - `LocalAssignmentsView.tsx` (novo): reutiliza `filterAndSortAssignments`, `validateDailyAssignmentInput`, `isAssignmentOverdue`, `formatSubjectOptionLabel`, `formatLocalDatePtBR` e `DailyWorkConfirmDialog`, com criação/edição/reatribuição/conclusão/reabertura/exclusão confirmada, filtros por status (`Todas`, `Pendentes`, `Atrasadas`, `Concluídas`) e por disciplina (incluindo arquivadas que possuem histórico), aviso de atraso apenas para pendentes com prazo anterior à data de referência, exclusão de disciplinas arquivadas da criação de novas atividades e foco sincronizado pós-commit.
3. **Navegação e integração no shell local (`LocalPreviewSidebar.tsx`, `IsolatedBackupPanel.tsx`, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`):**
   - Navegação desktop e compacta (`grid-cols-2 sm:grid-cols-4`) com `Planejar`, `Disciplinas`, `Atividades` e `Configurações` (`aria-current="page"`, contadores de disciplinas ativas e atividades pendentes, região única `role="status"`/`aria-live="polite"`, botão `Voltar ao Planejar` com retorno de foco a `#sc5-idb-main`).
   - Projeção de `Planejar` reflete imediatamente renomeações de disciplina nos blocos vinculados e projeta atividades pendentes como entregas de dia inteiro (sem duplicar entradas existentes da agenda nem alterar `record.schedule.items`).
   - Sobrescrita por semana fictícia agora exige confirmação explícita tanto sobre dados importados quanto sobre registros criados localmente.
   - `IsolatedBackupPanel.tsx` exibe `"Registros locais salvos"` quando há registros criados localmente sem alterar `IdbWorkspaceDataOrigin` ou `IDB_PREVIEW_RECORD_VERSION`.
   - `LocalSettingsSection.tsx` atualiza o aviso honesto de escopo: `Planejar`, `Disciplinas`, `Atividades` e `Configurações/backups` persistem hoje; `Avaliações`, `Estudos`, `Desempenho`, preferência de tema e transferência guiada de `studycore:v1` permanecem pendentes.

---

## 2. Cobertura de Testes Adicionada e Preservada

Todas as `165` asserções existentes foram preservadas sem enfraquecimento (reforçando os 2 testes de guarda bloqueada/porta errada para exigir ausência dos controles de `Disciplinas` e `Atividades` quando a guarda falha fechado):

- **`tests/unit/scheduler-idb-preview.test.ts` (+3 testes):**
  1. Ciclo completo `Disciplinas` & `Atividades`: criação desde banco vazio (`rev 0`), bloqueio de exclusão com vínculo, arquivamento preservando histórico, rejeição de novos vínculos/reatribuição para arquivada, edição histórica permitida, reatribuição para disciplina ativa liberando exclusão segura, concluir/reabrir, persistência após recarregamento, contagem de vínculos da agenda (inclusive dia inteiro) e propagação de renomeação para `schedule.items`.
  2. Rejeição de escritas obsoletas entre 2 abas (`stale-revision`), corrida concorrente `Promise.all` (exatamente 1 vencedor e 1 `stale-revision`) e payloads inválidos com `0` bytes/revisões alterados.
  3. Round-trip completo de backup `5.0` com workspace editado (`Disciplinas` + `Atividades` + `Planejar`) e importação legado `v1` preservando a agenda movida.
- **`tests/integration/scheduler-idb-preview-ui.test.tsx` (+4 testes; `172` testes esperados na suíte completa):**
  1. CRUD persistente de `Disciplinas`, validação/cancelamento sem gravação, bloqueio de exclusão com atividade vinculada, arquivamento pelo diálogo, exclusão de arquivada do seletor de nova atividade, reatribuição de atividade histórica para disciplina ativa, renomeação visível, exclusão segura confirmada (cancelamento com `0` commits) e sobrevivência a recarregamento com `0` acessos a `localStorage`.
  2. `Atividades` persistentes: filtro `Atrasadas`, `Concluir`/`Reabrir`, filtro `Concluídas`, exclusão com diálogo de confirmação (`Cancelar` = `0` gravações + foco exato; `Confirmar exclusão` = `1` gravação + foco vivo).
  3. Rejeição de edição obsoleta entre 2 abas na UI de `Disciplinas` (sem sucesso otimista, preservando revisão `#2` da Aba B) + navegação compacta (`390×844`) entre as 4 seções com `aria-current="page"`, anúncios `role="status"` e retorno de foco ao `#sc5-idb-main`.
  4. Round-trip completo via UI em `Configurações`: exportar backup `5.0` do workspace editado (`Disciplinas` + `Atividades` + `Planejar`), limpar confirmado, importar `5.0`, recarregar confirmando os 3 módulos, e importar legado `v1` preservando o bloco movido em `16:00–17:30`.

---

## 3. Verificações Executadas nesta VM vs. Pendências para QA (Node 24 + Chromium)

### Executado nesta VM (Node `v22.23.5`, offline, sem `node_modules/`)
- `prettier --parser typescript`: **9/9 arquivos `.ts`/`.tsx` OK** (`controller.ts`, `LocalSubjectsView.tsx`, `LocalAssignmentsView.tsx`, `LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `IsolatedBackupPanel.tsx`, `IdbSchedulerPreviewApp.tsx`, `scheduler-idb-preview.test.ts`, `scheduler-idb-preview-ui.test.tsx`).
- Auditoria estática: `0` imports não utilizados (`263/263` usados), `0` `any`, `0` `eslint-disable`, `0` `suppressHydrationWarning`, `0` acessos a `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`, `0` leituras/escritas de `.current` no render, `0` `setState` em `useEffect`, exatamente `1` região `role="status"`/`aria-live="polite"`, `0` edições em caminhos protegidos, `git diff --check` limpo.
- Harnesses Node 22 `--experimental-strip-types`:
  - `verify-slice-10a-guard.mjs`: **9/9 PASS**
  - `audit-backup-runtime.mjs`: **21/21 PASS**
  - `verify-slice-11a-controller.mjs` *(executando o código real de `controller.ts`/`driver.ts`/`@/lib/domain`)*: **23/23 PASS** (capturou e permitiu corrigir na hora a ordem dos parâmetros de `findDanglingSubjectReferences` em `runRevisionCheckedWorkspaceMutation`).

### Não executado nesta VM (pendente para QA independente em Node 24 + Chromium)
- `npm run lint` (ESLint 9 / `eslint-config-next`)
- `npm run typecheck` (TypeScript strict)
- `npm run test` (suíte completa Vitest + jsdom + Zod real — esperado `172/172`)
- `npm run build` (build padrão desabilitado e build com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`)
- QA real em Chromium (desktop e compacto `390×844`, temas claro/escuro/OLED, movimento reduzido, teclado/foco, recarregamento real em IndexedDB, 2 abas e guarda bloqueada/porta errada).

---

## 4. Correção Pós-QA Independente (Slice 11A r2 — 2026-12-06)

- **Base / parent exato:** `024e07c39ccfede3a51dfd309ce2d096e0a5e598` (tree `5bfaf698a397edf858c02dad14ea0657628fc427`).
- **QA independente da base:** `lint` `0`, Vitest `172/172`, Chromium criou registros, recarregou e fechou round-trip completo 5.0 + legado `v1` preservando agenda; falharam `typecheck` e ambos os `build` (`TS2345` em `controller.ts:1121`) e foi reproduzido lost update em rascunhos obsoletos.

### Bloqueadores corrigidos
1. **Tipagem estrita sem casts (`src/features/scheduler-preview/idb-preview/controller.ts`):**
   - Importados `SubjectStatus` e `AssignmentStatus` de `@/types`.
   - Em `commitToggleSubjectArchive` (linha ~1136) e por simetria em `commitToggleAssignmentStatus` (linha ~1385), tipados explicitamente `nextStatus: SubjectStatus` / `updatedSubject: Subject` / `nextSubjects: Subject[]` e `nextStatus: AssignmentStatus` / `updatedAssignment: Assignment` / `nextAssignments: Assignment[]`, eliminando o alargamento para `string` (`TS2345`) sem nenhum cast (`as` / `unknown`), supressão ou mudança de configuração/dependência.
2. **Prevenção de lost updates em formulários e confirmações obsoletas (`IdbSchedulerPreviewApp.tsx`, `LocalSubjectsView.tsx`, `LocalAssignmentsView.tsx`):**
   - Todos os 8 handlers acadêmicos em `IdbSchedulerPreviewApp.tsx` passaram a exigir `expectedRevision: number` explícito (removendo `currentRevision` das closures/dependências), além do callback somente leitura `handleRejectStaleDraft` (sem qualquer gravação em IndexedDB).
   - Em `LocalSubjectsView.tsx` e `LocalAssignmentsView.tsx`, a revisão de origem (`formAnchorRevision` + `formAnchorRevisionRef`) fica fixada no momento em que o modal é aberto, e `deleteDialog.expectedRevision` / `deleteTarget.expectedRevision` ficam fixados no momento em que o diálogo de exclusão/arquivamento é aberto.
   - Se outra aba confirmar uma nova revisão — tanto antes do primeiro clique em salvar (via `BroadcastChannel` ou `window focus`) quanto após a primeira rejeição `stale-revision` que atualiza a lista — o rascunho permanece marcado como obsoleto (`isDraftStale`), não é re-enviado nem rebaseado silenciosamente, exibe alerta pt-BR conciso (`data-sc5-stale-draft-alert="true"`) com ação explícita de recuperação (`Fechar e revisar`, `data-sc5-stale-draft-recover`), mantém foco de teclado utilizável pós-commit e só permite novo salvamento após fechar e reabrir o registro atualizado na revisão vigente.
   - Diálogos ancorados de exclusão (Disciplinas e Atividades) e arquivamento secundário (Disciplinas) também mantêm a revisão original fixada, exibem aviso de defasagem quando o banco avança enquanto abertos e falham com `stale-revision` sem gravar caso confirmados.

### Testes adicionados na r2 (+4 testes; `176` esperados na suíte completa)
- `tests/unit/scheduler-idb-preview.test.ts` (+1 teste): `commitToggleSubjectArchive` (`active ↔ archived`) + rejeição de múltiplas tentativas obsoletas repetidas (`commitUpdateSubject`, `commitToggleSubjectArchive`, `commitUpdateAssignment`, `commitDeleteAssignment`) comprovando `commits` inalterado e revisão/dados recentes preservados.
- `tests/integration/scheduler-idb-preview-ui.test.tsx` (+3 testes):
  1. Ciclo completo de rascunho obsoleto em `Disciplinas`: 1ª rejeição, 2ª tentativa repetida bloqueada pós-refresh (com prova em IndexedDB e `commits`), recuperação por `Fechar e revisar` + reabertura salvando rev `#3`, e refresh via `window focus` antes do 1º Save bloqueado + reabertura salvando rev `#5`.
  2. Ciclo completo equivalente em `Atividades`, incluindo refresh via `BroadcastChannel` chegando antes do 1º Save (rascunho não rebaseado, 0 commits, dados novos intactos, foco em `Fechar e revisar`, reabertura salvando rev `#5`).
  3. Confirmações ancoradas de arquivamento secundário de disciplina, exclusão segura de disciplina e exclusão de atividade rejeitadas após refresh externo com 0 commits, revisão/dados recentes preservados e foco restaurado.

### Verificações executadas nesta VM na r2 vs. pendências
- **Executado (Node `v22.23.5`, offline, sem `node_modules/`):** `prettier --parser typescript` (`6/6` arquivos `.ts`/`.tsx` OK), auditoria estática (`229/229` imports usados, `0` `any`, `0` casts/supressões, `0` `localStorage`/`sessionStorage`, `1` `role="status"`, zero arquivos protegidos alterados), `git diff --check` limpo, harnesses Node 22 (`verify-slice-10a-guard.mjs` `9/9`, `audit-backup-runtime.mjs` `21/21`, `verify-slice-11a-controller.mjs` `23/23` e harness r2 de controller `15/15 PASS`).
- **Não executado nesta VM (pendente para QA independente em Node 24 + Chromium):** `npm run lint`, `npm run typecheck`, `npm run test` (`176/176` Vitest + jsdom + Zod real), `npm run build` (com e sem `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`) e reteste em Chromium real.

---

## 5. Correção Pós-QA Independente (Slice 11A r3 — 2026-12-06)

- **Base / parent exato:** `a068ed17aa0b4fd573ad665351a33eb5524cf5c5` (tree `a0fc4f7bcffa797381492a992dac295307f5443c`).
- **Causa reproduzida em Chromium (QA independente):** ao carregar a semana fictícia, editar `Cálculo II` e `Lista 3`, mover o bloco de quarta-feira para `16:00–17:30` e clicar em `Restaurar conflito inicial`, a revisão avançava sem confirmação e revertia as edições acadêmicas para os fixtures originais, pois ambos os bindings `onResetFixture` em `IdbSchedulerPreviewApp.tsx` apontavam para `handleRequestLoadFixture` (que recarregava o snapshot inteiro via `loadFictionalFixture`).

### Reparo aplicado
1. **`src/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp.tsx`:**
   - Ambos os bindings `onResetFixture` (sidebar desktop `LocalPreviewSidebar` e seção `LocalSettingsSection`, usada no modo compacto e desktop) passaram a chamar `handleUndoReschedule` (mesmo caminho seguro `controller.commitUndoLastMove(expectedRevision)` já usado por `Desfazer movimentação`), sem nunca acionar `loadFictionalFixture`, `clearWorkspace` ou criar novo caminho de persistência.
   - `handleUndoReschedule` foi endurecido com trava síncrona `undoSubmittingRef` contra duplo clique/corrida, retorno antecipado sem escrita quando não há `lastReschedule`, revisão fixada em `lastReschedule.revision` (nunca rebaseando sobre revisão mais nova), feedback visível (`clearBanner` + `panelSuccess`/`panelError` + `role="status"`) e retorno determinístico de foco pós-commit (`undo-return` via `scheduleFocusIntent`: `confirmButtonRef` em `Planejar`, `[data-sc5-idb-settings-load-fixture]` em `Configurações` ou `#sc5-idb-main` nas demais seções).
   - Mantidos inalterados o carregamento explícito de demonstração (`onLoadFixture={handleRequestLoadFixture}` com confirmação de sobrescrita) e a limpeza explícita com confirmação (`onClearFixture` / `onRequestClearDb`).
2. **`src/features/scheduler-preview/idb-preview/LocalPreviewSidebar.tsx` e `LocalSettingsSection.tsx`:**
   - Adicionada prop `busy` em `LocalPreviewSidebar` desabilitando os controles enquanto uma gravação está em curso, e atributos estáveis `data-sc5-idb-reset-conflict="sidebar"|"settings"` e `data-sc5-idb-settings-load-fixture`.
3. **Testes (`tests/integration/scheduler-idb-preview-ui.test.tsx`; +2 testes, `178` esperados na suíte completa):**
   - Atualizado o gatilho do teste existente de confirmação de sobrescrita sobre dados importados para usar o botão explícito `Carregar semana fictícia` em `Configurações` (mantendo 100% das asserções de diálogo e zero gravações).
   - Adicionados 2 testes de regressão (desktop sidebar + compacto `Configurações`) reproduzindo `seed → editar Cálculo II e Lista 3 → mover bloco de quarta para 16:00–17:30 → clicar em Restaurar conflito inicial` (incluindo duplo clique rápido, `no-undo-available`, rejeição `stale-revision` entre abas e foco de teclado), comprovando: zero chamadas a `loadFictionalFixture`/`clearWorkspace`, incremento único de revisão e `commits`, igualdade byte-a-byte de `academic`, restauração exata do slot `13:30–15:00` (`810..900`) e preservação integral dos demais itens da agenda.

### Verificações executadas nesta VM na r3 vs. pendências
- **Executado (Node `v22.23.5`, offline, sem `node_modules/`):** `prettier --parser typescript` (`4/4` arquivos `.ts`/`.tsx` modificados OK), auditoria estática (`0` imports não utilizados, `0` `any`, `0` casts/supressões, `1` `role="status"`, zero arquivos protegidos modificados), `git diff --check` limpo, harnesses Node 22 (`verify-slice-10a-guard.mjs` `9/9`, `audit-backup-runtime.mjs` `21/21`, `verify-slice-11a-controller.mjs` `23/23` e harness r3 de undo pós-edições `10/10 PASS`).
- **Não executado nesta VM (pendente para QA independente em Node 24 + Chromium):** `npm run lint`, `npm run typecheck`, `npm run test` (`178/178` Vitest + jsdom + Zod real), `npm run build` (padrão e com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`) e reteste em Chromium real.
