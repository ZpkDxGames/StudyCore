# StudyCore 5.0 — Slice 11B: `Avaliações` Persistentes em `/scheduler-preview/local`

- **Data:** 2026-12-06
- **Branch local:** `redesign/5.0-persistent-daily-work`
- **Base / parent exato:** `75dff2659aa223d55a937e8f81d8ee5c22943e29` (tree `a4fce583fe221d37e0144ce6732c324db9c32357` — Slice 11A r3)
- **Autorização de fase e requisitos (`AGENTS.md`, `PROJECT.md`, `studycore-development`):** escopo explicitamente aprovado por Tonim exclusivamente para **`Avaliações` persistentes** na prévia local protegida (`/scheduler-preview/local`), atendendo aos requisitos funcionais e de confiabilidade **R04** (avaliações, notas opcionais `0,00` vs ausente `null`/`—`, pesos positivos, médias ponderadas por disciplina e média geral, e lembretes derivados no aplicativo), **R08** (preservação de histórico de disciplinas arquivadas sem novos vínculos), **R09** (backups completos `5.0` e importação legado `v1` preservando grade) e **R10** (persistência local-first sem `localStorage`/`studycore:v1`, confirmações explícitas e proteção contra lost update entre abas) — sem `Estudos`, sem `Desempenho`, sem migração/transferência, sem alterações no schema/guard/legado/beta público/Vercel e sem publicação.

---

## 1. Arquitetura e Alterações Realizadas

Todas as alterações de produto permaneceram estritamente dentro de `src/features/scheduler-preview/idb-preview/` (zero alterações em `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/state`, `src/types`, `guard.ts`, `persistence/`, beta público `/scheduler-preview`, rotas legadas, `package*.json` ou configuração Vercel):

1. **Transações atômicas de `Avaliações` com revisão verificada (`src/features/scheduler-preview/idb-preview/controller.ts`):**
   - Adicionados 3 métodos atômicos sobre o protocolo existente `runRevisionCheckedWorkspaceMutation` (`driver.runReadWriteTransaction`, `live.revision === expectedRevision`, validação integral de envelope e zero referências órfãs antes de confirmar `revision + 1`):
     - `commitCreateAssessment(expectedRevision, input, options?)`: exige disciplina existente e ativa (`canLinkNewRecordToSubject`), título não vazio (`1..140`), data civil válida (`isValidLocalDate`), nota `null` ou finita em `[0, 10]` (normalizando `-0 → 0`) e peso finito `> 0`.
     - `commitUpdateAssessment(expectedRevision, assessmentId, input, options?)`: permite editar avaliações históricas mantendo o vínculo atual com disciplina arquivada ou reatribuindo para disciplina ativa, bloqueando novos vínculos com disciplina arquivada; preserva distinção explícita entre `grade: 0` e `grade: null` (`"grade" in input`).
     - `commitDeleteAssessment(expectedRevision, assessmentId, options?)`: remove apenas a avaliação alvo após verificação de revisão.
   - Tipagem estrita completa (`Assessment`, `Assessment[]`) sem casts (`as`/`unknown`) e sem supressões; toca somente `live.academic.assessments`, preservando byte-a-byte disciplinas, atividades, sessões de estudo, grade (`schedule.items`) e o fluxo de desfazer movimentação (`commitUndoLastMove`).
2. **Interface persistente de `Avaliações` (`src/features/scheduler-preview/idb-preview/LocalAssessmentsView.tsx` — novo):**
   - Reaproveita integralmente os cálculos e validadores de domínio existentes (`calculateOverallAverage`, `calculateSubjectAverage`, `canLinkNewRecordToSubject`, `countUngradedAssessments`, `formatGradePtBR`, `formatLocalDatePtBR`, `formatSubjectOptionLabel`, `getActiveSubjects`, `parseOptionalGradeInput`, `parsePositiveWeightInput`, `createAssessmentInputSchema`) e o diálogo acessível compartilhado `DailyWorkConfirmDialog`.
   - Distingue explicitamente nota **`0,00`** (`data-sc5-assessment-graded="true"`, `Nota 0,00`, entrando no cálculo ponderado) de **nota ausente** (`grade === null`, `data-sc5-assessment-graded="false"`, `Sem nota (—)`, excluída da média).
   - Exibe médias ponderadas por disciplina (incluindo disciplinas arquivadas com histórico) e média geral das disciplinas ativas, filtros por situação da nota (`Todas`, `Com nota`, `Sem nota`) e por disciplina, painel de detalhes e atalho `Ver na agenda`.
   - **Lembretes no aplicativo puramente derivados:** calcula lembretes da janela de 7 dias diretamente dos registros `Assessment` persistidos via `computeAssessmentReminders` + `formatReminderTimingPtBR` (zero notificações externas, zero campos extras no schema).
   - **Proteção contra lost update (revisão fixada na abertura):** o modal de criação/edição fixa `formAnchorRevision` (`state` + `ref`) e o diálogo de exclusão fixa `deleteTarget.expectedRevision`; se outra aba avançar a revisão (antes do primeiro `Salvar` via `BroadcastChannel`/`focus` ou após uma primeira rejeição `stale-revision`), o rascunho é sinalizado em `role="alert"` (`[data-sc5-stale-draft-alert="true"]`) com ação explícita `Fechar e revisar` (`[data-sc5-stale-draft-recover]`), bloqueando novas tentativas repetidas com `0` commits até fechar e reabrir o registro atualizado, e restaurando foco de teclado pós-commit via `useEffect`.
3. **Integração no shell local (`LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`):**
   - Adicionada a seção `"assessments"` (`Avaliações`) na navegação desktop (`data-sc5-idb-nav-section="assessments"`, com contador de avaliações) e na navegação compacta/mobile (`data-sc5-idb-compact-nav="assessments"`, `grid-cols-2 sm:grid-cols-5`), com `aria-current="page"`, cabeçalho contextual, botão `Voltar ao Planejar` e anúncio único `role="status"`/`aria-live="polite"`.
   - Conectados `handleCreateAssessment`, `handleUpdateAssessment` e `handleDeleteAssessment` exigindo `expectedRevision: number` explícito (sem capturar `currentRevision`).
   - Projeção somente leitura de avaliações datadas como marcadores de dia inteiro (`allday-assessment-${id}`) em `Planejar` deduplicada por data/título, sem mutar `record.schedule.items` nem interferir em `handleUndoReschedule` / `onResetFixture`.
   - Atualizado o aviso honesto de escopo em `LocalSettingsSection.tsx` (`Planejar`, `Disciplinas`, `Atividades`, `Avaliações` e backups persistem hoje; `Estudos`, `Desempenho`, preferência de tema e transferência guiada permanecem pendentes).

---

## 2. Cobertura de Testes Adicionada e Preservada

Todos os `178` testes existentes foram preservados sem enfraquecimento (reforçando os testes de guarda bloqueada/porta errada para exigir ausência dos botões desktop e compactos de `Avaliações` quando a guarda falha fechado):

- **`tests/unit/scheduler-idb-preview.test.ts` (+2 testes):**
  1. CRUD atômico de `Avaliações`: criação `0,00` (`-0 → 0`) vs `null` (nota ausente), preservação byte-a-byte de registros não relacionados e agenda, rejeição de nota fora de `[0, 10]`, peso `<= 0` e criação/reatribuição em disciplina arquivada com `0` commits, edição histórica em disciplina arquivada preservando vínculo, transições explícitas `0 → null` e `null → 0`, corrida concorrente `Promise.all` (exatamente `1` vencedor e `1` `stale-revision`), exclusão obsoleta repetida com `0` commits, exclusão segura e regressão de `commitStudyBlockMove` + `commitUndoLastMove` preservando `academic` byte-a-byte.
  2. Round-trip completo de backup `5.0` e importação legado `v1` preservando exatamente `grade: 0` vs `grade: null`, pesos (`1,5` e `2,5`) e bloco movido para `16:00–17:30`.
- **`tests/integration/scheduler-idb-preview-ui.test.tsx` (+4 testes; `184` testes esperados na suíte completa):**
  1. CRUD persistente em `Avaliações` diferenciando `0,00` de `Sem nota (—)`, validação de entradas inválidas + `Cancelar` + `Escape` com `0` commits e retorno de foco, exclusão de arquivada na criação + edição histórica permitida, exclusão com diálogo de confirmação (`Cancelar` = `0` commits + foco exato; `Confirmar exclusão` = `1` commit + foco vivo), lembretes derivados de 7 dias (`Em 6 dias` / `Em 3 dias`) e sobrevivência a recarregamento com `0` acessos a `localStorage`.
  2. Proteção contra lost update em `Avaliações`: 1ª rejeição `stale-revision`, 2ª tentativa repetida bloqueada pós-refresh (`0` commits, rev `#2` intacta), recuperação via `Fechar e revisar` + reabertura salvando rev `#3`, refresh via `BroadcastChannel` antes do 1º `Salvar` bloqueado com `0` commits e confirmação ancorada de exclusão obsoleta após `focus` rejeitada com `0` commits e dados recentes intactos no IndexedDB.
  3. Navegação mobile/compacta (`390×844`) para `Avaliações`, edição `null → 0,00`, `Voltar ao Planejar` focando `#sc5-idb-main`, e regressão Slice 11A r3 (`mover bloco → Restaurar conflito inicial` em `Configurações` restaura `13:30–15:00` preservando `grade: 0` da avaliação editada).
  4. Round-trip completo via UI em `Configurações`: exportar backup `5.0`, limpar confirmado, importar `5.0`, recarregar verificando `0,00` (`1,5`) vs `Sem nota (—)` (`2,5`) na UI e no IndexedDB, e importar legado `v1` preservando o bloco movido em `16:00–17:30`.

---

## 3. Verificações Executadas nesta VM vs. Pendências para QA (Node 24 + Chromium)

### Executado nesta VM (Node `v22.23.5`, offline, sem `node_modules/`)
- `prettier --parser typescript`: **7/7 arquivos `.ts`/`.tsx` OK** (`controller.ts`, `LocalAssessmentsView.tsx`, `LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`, `scheduler-idb-preview.test.ts`, `scheduler-idb-preview-ui.test.tsx`).
- Auditoria estática: `222/222` imports utilizados, `0` `any`, `0` casts em `controller.ts` e `LocalAssessmentsView.tsx`, `0` `eslint-disable`/`@ts-*`, `0` `suppressHydrationWarning`, `0` acessos a `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`, `11/11` handlers acadêmicos exigindo `expectedRevision: number` explícito sem capturar `currentRevision`, `0` `setState` em `useEffect`, exatamente `1` região `role="status"`/`aria-live="polite"`, `0` edições em caminhos protegidos, `git diff --check` limpo.
- Harnesses Node `v22.23.5` (`--experimental-strip-types`):
  - `verify-slice-10a-guard.mjs`: **9/9 PASS**
  - `audit-backup-runtime.mjs`: **21/21 PASS**
  - `verify-slice-11a-controller.mjs`: **23/23 PASS**
  - `verify-slice-11b-assessments.mjs` *(executando `controller.ts`, `driver.ts`, `backup-recovery.ts`, `fixtures.ts` e `@/lib/domain/grades.ts`)*: **12/12 PASS**

### Não executado nesta VM (pendente para QA independente em Node 24 + Chromium)
- `npm run lint` (ESLint 9 / `eslint-config-next`)
- `npm run typecheck` (TypeScript strict)
- `npm run test` (suíte completa Vitest + jsdom + Zod real — esperado `184/184`)
- `npm run build` (build padrão desabilitado e build com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`)
- QA real em Chromium (desktop e compacto `390×844`, temas claro/escuro/OLED, movimento reduzido, teclado/foco, recarregamento real em IndexedDB, 2 abas, `0,00` vs `—`, lembretes derivados e guarda bloqueada/porta errada).
