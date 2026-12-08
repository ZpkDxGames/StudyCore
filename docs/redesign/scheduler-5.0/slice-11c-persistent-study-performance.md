# StudyCore 5.0 — Slice 11C: `Estudos` Persistentes e `Desempenho` Alimentado pelo IndexedDB em `/scheduler-preview/local`

- **Data:** 2026-12-06
- **Branch local:** `redesign/5.0-persistent-daily-work`
- **Base / parent exato:** `59961dcfe22b6f6336474fdd6f0992e0d531ca28` (tree `7ed49d32904eb2c5645d601d153ba6586c4bd0fc` — Slice 11B)
- **Autorização de fase e requisitos (`AGENTS.md`, `PROJECT.md`, `studycore-development`):** escopo explicitamente aprovado por Tonim exclusivamente para **`Estudos` persistentes** e **`Desempenho` somente leitura** na prévia local protegida (`/scheduler-preview/local`), atendendo aos requisitos **R06** (CRUD de sessões manuais efetivamente realizadas com duração inteira `1–1440` min, data civil pt-BR, disciplina ativa, total semanal Seg–Dom e distribuição por disciplina), **R07** (gráficos e tabelas acessíveis de médias ponderadas e minutos estudados Seg–Dom derivados exclusivamente dos registros confirmados, sem valores ou métodos inventados, distinguindo `0,00` de ausência `—` e preservando histórico arquivado fora da média geral), **R08/R09/R10** (arquivamento preservando histórico sem novos vínculos, backups completos `5.0` e restauração legado `v1` preservando grade, zero `localStorage`/`studycore:v1`, confirmação destrutiva com foco restaurado, temas e movimento reduzido, proteção contra lost update entre abas) — sem migração, sem dashboard/calendário mensal, sem alterações em schema/guard/legado/beta público/dependências/Vercel e sem publicação.

---

## 1. Arquitetura e Alterações Realizadas

Todas as alterações de produto permaneceram estritamente dentro de `src/features/scheduler-preview/idb-preview/` (zero alterações em `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/state`, `src/types`, `guard.ts`, `persistence/`, `components/` do beta público, rotas legadas, `package*.json` ou Vercel):

1. **Transações atômicas de `Estudos` com revisão verificada (`src/features/scheduler-preview/idb-preview/controller.ts`):**
   - Adicionados 3 métodos atômicos sobre `runRevisionCheckedWorkspaceMutation` com tipagem estrita (`StudySession`, `StudySession[]`, zero casts):
     - `commitCreateStudySession(expectedRevision, input, options?)`: exige disciplina existente e ativa (`canLinkNewRecordToSubject`), data civil válida (`isValidLocalDate`), duração inteira `1..1440` e anotações opcionais aparadas até `500` caracteres.
     - `commitUpdateStudySession(expectedRevision, sessionId, input, options?)`: permite editar sessões históricas mantendo o vínculo atual com disciplina arquivada ou reatribuir para disciplina ativa, bloqueando novos vínculos com arquivada.
     - `commitDeleteStudySession(expectedRevision, sessionId, options?)`: remove apenas a sessão alvo após verificação de revisão.
   - **Separação rigorosa de agenda/undo:** todas as mutações de `Estudos` tocam somente `live.academic.studySessions`, deixando byte-a-byte intocados `live.schedule`, `subjects`, `assignments` e `assessments`; blocos planejados em `Planejar` nunca entram em `studySessions` nem em `Desempenho`, e `commitUndoLastMove` restaura somente a agenda preservando `studySessions` integralmente.
2. **Interface persistente de `Estudos` (`src/features/scheduler-preview/idb-preview/LocalStudyLogView.tsx` — novo):**
   - Reaproveita `@/lib/domain` (`calculateWeeklyStudyMinutes`, `calculateDailyStudyBreakdown`, `calculateStudyDistributionBySubject`, `formatLocalDatePtBR`, `formatStudyDurationPtBR`, `formatSubjectOptionLabel`, `getActiveSubjects`, `getWeekBounds`, `isDateWithinRange`), `engine/academic-tools` (`filterAndSortStudySessions`, `validatePreviewStudySessionInput`) e `DailyWorkConfirmDialog`.
   - Exibe totais semanal (`Seg–Dom`) e acumulado, navegação semanal (`Anterior` / `Hoje` / `Próxima`), filtros por período (`Semana selecionada` / `Todo o histórico`) e por disciplina (incluindo arquivadas com histórico), ritmo diário Seg–Dom e distribuição semanal por disciplina.
   - Modal de criação/edição com atalhos (`30`, `45`, `60`, `90` min), validação sem escrita (`0`, negativos, `1441`, decimais, data inválida, notas `>500`), trava síncrona contra duplo envio (`submittingRef`), `Cancel`/`Escape` sem escrita e retorno de foco ao gatilho, e revisão ancorada na abertura (`formAnchorRevision` + `formAnchorRevisionRef`, `[data-sc5-stale-draft-alert="true"]`, `[data-sc5-stale-draft-recover]` `"Fechar e revisar"`) impedindo sobrescrita em tentativas repetidas ou refreshes externos (`BroadcastChannel`/`focus`) até reabertura explícita.
   - Confirmação de exclusão ancorada (`deleteTarget = { session, expectedRevision }`, trava `deleteSubmittingRef`) com aviso de defasagem quando outra aba avança a revisão e retorno de foco sincronizado pós-commit via `useEffect`.
3. **Interface somente leitura de `Desempenho` (`src/features/scheduler-preview/idb-preview/LocalPerformanceView.tsx` — novo):**
   - 100% somente leitura e derivada exclusivamente do snapshot confirmado no IndexedDB (`record?.academic`), atualizando automaticamente em commits na mesma aba e entre abas (`BroadcastChannel`/`focus`) — **zero modelos fictícios adicionados implicitamente** (sem injeção de amostras ocultas nem links para rotas legadas; `Carregar semana fictícia` opt-in aparece apenas se `subjects.length === 0`).
   - Reaproveita literalmente os cálculos de domínio existentes (`calculatePerformanceGradeData`, `calculateOverallAverage`, `formatGradePtBR`, `calculateDailyStudyBreakdown`, `calculateWeeklyStudyMinutes`, `calculateStudyDistributionBySubject`, `formatStudyDurationPtBR`, `formatLocalDatePtBR`, `getWeekBounds`):
     - Gráfico de médias ponderadas `0–10` com marcador de origem explícito para **`0,00`** (`[data-sc5-perf-zero-origin]`) distinto de disciplinas sem nota (**`—`**, fora da escala e da média geral) + tabela semântica acessível incluindo histórico de disciplinas arquivadas (`[data-sc5-perf-archived-row]`, fora da média geral).
     - Gráfico de colunas de minutos estudados `Seg–Dom` (eixo Y, linha de base, estado vazio/único/intenso/normal, navegação semanal, filtro por disciplina com `effectiveStudySubjectFilter` resiliente a exclusões) + tabela diária acessível (`[data-sc5-perf-study-row]`) + tabela semanal de distribuição por disciplina (`[data-sc5-perf-study-distribution]`).
     - Compatível com temas claro/escuro/OLED (`--sc5-*`) e `prefers-reduced-motion` (`sc5-bar-fill`).
4. **Integração no shell local (`LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`):**
   - Adicionadas as seções `"study"` (`Estudos`) e `"performance"` (`Desempenho`) na navegação desktop (`data-sc5-idb-nav-section="study"|"performance"`) e compacta (`data-sc5-idb-compact-nav="study"|"performance"`, `grid-cols-2 sm:grid-cols-4`), com `aria-current="page"`, cabeçalhos contextuais, botão `Voltar ao Planejar` (`#sc5-idb-main`), anúncio único `role="status"`/`aria-live="polite"`, e handlers `handleCreateStudySession`/`handleUpdateStudySession`/`handleDeleteStudySession` exigindo `expectedRevision: number` explícito (sem capturar `currentRevision`).
   - Atualizado o aviso honesto de escopo em `LocalSettingsSection.tsx`.

---

## 2. Cobertura de Testes Adicionada e Preservada

Todos os `184` testes existentes foram preservados sem enfraquecimento (reforçando ambos os testes de guarda bloqueada/porta errada para exigir ausência dos controles desktop e compactos de `Estudos` e `Desempenho`):

- **`tests/unit/scheduler-idb-preview.test.ts` (+2 testes):**
  1. CRUD atômico de `StudySession`: limites `1` e `1440` min, isolamento byte-a-byte de `schedule`/`subjects`/`assignments`/`assessments`, rejeição com `0` commits de durações inválidas (`0`, `-10`, `1441`, `45.5`), data inválida, notas `>500` e criação/reatribuição em disciplina arquivada, edição histórica em arquivada, corrida concorrente `Promise.all` (exatamente `1` vencedor e `1` `stale-revision`), exclusão obsoleta repetida com `0` commits, exclusão segura e preservação byte-a-byte após `commitStudyBlockMove` + `commitUndoLastMove`.
  2. Round-trip completo de backup `5.0` e importação legado `v1` preservando sessões exatas (`durationMinutes`, `date`, `notes`) e bloco movido `16:00–17:30`.
- **`tests/integration/scheduler-idb-preview-ui.test.tsx` (+4 testes; `190` testes esperados na suíte completa):**
  1. CRUD de `Estudos` (totais antes/depois de criar `270 → 315`, editar `315 → 345`, excluir `345 → 270`, validação de `0`/`1441`/`45.5` + `Cancelar`/`Escape` com `0` commits e foco exato, arquivada fora da criação + edição histórica em `Todo o histórico`) alimentando `Desempenho` (média geral `6,00`, `—` sem nota, arquivada `8,75` fora da média geral, Seg–Dom `90`/`180` min, filtro por disciplina `90 min` + `100%`, navegação semana anterior `0 min` / `Hoje`, recarga e `0` acessos a `localStorage`).
  2. Colisão entre 2 abas em `Estudos` (1ª rejeição, retentativa bloqueada pós-refresh com `0` commits, `Fechar e revisar` + reabertura salvando rev `#3`, refresh via `BroadcastChannel` antes do 1º `Salvar`, confirmação ancorada de exclusão obsoleta pós-`focus`) e atualização ao vivo de `Desempenho` via `BroadcastChannel` (avaliação real `0,00` em `Banco de Dados` marcando origem `[data-sc5-perf-zero-origin]` e média geral `6,00 → 4,00`, além de `+50 min` semanais `300 → 350 min`).
  3. Mobile/compacto (`390×844`) em `Estudos` e `Desempenho`, foco em `#sc5-idb-main` via `Voltar ao Planejar`, alternância de tema (`light → dark`) e separação rigorosa de blocos planejados (`commitStudyBlockMove` mantém `285 min` intactos em `Desempenho`; `Restaurar conflito inicial` restaura `13:30–15:00` preservando `105 min` da sessão editada).
  4. Round-trip completo via UI em `Configurações`: exportar backup `5.0`, limpar confirmado, importar `5.0`, recarregar validando `325 min` (`270 + 55`) em `Desempenho`, e importar legado `v1` preservando o bloco movido `16:00–17:30`.

---

## 3. Verificações Executadas nesta VM vs. Pendências para QA (Node 24 + Chromium)

### Executado nesta VM (Node `v22.23.5`, offline, sem `node_modules/`)
- `prettier --parser typescript`: **8/8 arquivos `.ts`/`.tsx` OK** (`controller.ts`, `LocalStudyLogView.tsx`, `LocalPerformanceView.tsx`, `LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`, `scheduler-idb-preview.test.ts`, `scheduler-idb-preview-ui.test.tsx`).
- Auditoria estática: `262/262` imports utilizados, `0` `any`, `0` casts em `LocalStudyLogView.tsx`, `LocalPerformanceView.tsx` e novos métodos de `controller.ts`, `0` supressões (`eslint-disable`/`@ts-*`), `0` `suppressHydrationWarning`, `0` acessos a `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`, `14/14` handlers acadêmicos exigindo `expectedRevision: number` explícito sem capturar `currentRevision`, `0` `setState` em `useEffect`, exatamente `1` região `role="status"`/`aria-live="polite"`, `0` edições em caminhos protegidos, `git diff --check` limpo.
- Harnesses Node `v22.23.5` (`--experimental-strip-types`):
  - `verify-slice-10a-guard.mjs`: **9/9 PASS**
  - `audit-backup-runtime.mjs`: **21/21 PASS**
  - `verify-slice-11a-controller.mjs`: **23/23 PASS**
  - `verify-slice-11b-assessments.mjs`: **12/12 PASS**
  - `verify-slice-11c-study-performance.mjs` *(executando `controller.ts`, `driver.ts`, `fixtures.ts`, `@/lib/domain/study.ts` e `@/lib/domain/grades.ts`)*: **10/10 PASS**

### Não executado nesta VM (pendente para QA independente em Node 24 + Chromium)
- `npm run lint` (ESLint 9 / `eslint-config-next`)
- `npm run typecheck` (TypeScript strict)
- `npm run test` (suíte completa Vitest + jsdom + Zod real — esperado `190/190`)
- `npm run build` (build padrão desabilitado e build com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`)
- QA real em Chromium (desktop e compacto `390×844`, temas claro/escuro/OLED, movimento reduzido, teclado/foco, recarga real em IndexedDB, 2 abas, `0,00` vs `—`, filtros/semanas e guarda bloqueada/porta errada).

---

## 4. Alinhamento de Asserções Pós-QA Independente (Slice 11C r2 — 2026-12-06)

- **Base / parent exato:** `0e27cbe6508a51fdb46422266ef79c676365041e` (tree `6ec3d7165dd0cf53ecd8f726314eb9d6656be79f`).
- **QA independente da base:** `188/190` testes passaram; em cópia diagnóstica com apenas as duas correções abaixo em `tests/integration/scheduler-idb-preview-ui.test.tsx`, `37/37` testes de integração passaram. Zero alterações em produto (`src/`), rótulos, armazenamento, rotas, dependências, testes adjacentes ou quantidade total de testes (`190`).
- **Correções aplicadas exclusivamente em `tests/integration/scheduler-idb-preview-ui.test.tsx`:**
  1. **Linha ~1148 (`Configurações`):** substituída a busca obsoleta no singular `"permanece pendente"` pela verificação da mensagem atual completa de pendências (`"Preferência de tema persistida, dashboard/calendário mensal e transferência guiada de dados legados permanecem pendentes"`), mantendo integral a cobertura do que continua pendente.
  2. **Linha ~6011 (alternância de tema no modo compacto):** substituído o seletor incorreto `button[aria-label^="Alternar tema"]` pela busca no escopo da barra compacta (`compactPerfBtn.closest("nav")?.parentElement`) pelo elemento de papel `button` com o nome acessível exato `"Tema da prévia: mudar para Escuro"`, preservando todas as asserções de tema (`data-sc5-theme="dark"`), foco, comportamento e dados.
- **Verificações executadas nesta VM na r2 vs. pendências:**
  - **Executado (Node `v22.23.5`, offline, sem `node_modules/`):** `prettier --parser typescript` em `tests/integration/scheduler-idb-preview-ui.test.tsx` OK, auditoria estática confirmando `0` alterações fora de `tests/integration/scheduler-idb-preview-ui.test.tsx` e docs, contagem de testes preservada (`31` `it(...)` neste arquivo, `190` esperados no Vitest), `git diff --check` limpo e harnesses Node 22 (`verify-slice-10a-guard.mjs` `9/9`, `audit-backup-runtime.mjs` `21/21`, `verify-slice-11a-controller.mjs` `23/23`, `verify-slice-11b-assessments.mjs` `12/12`, `verify-slice-11c-study-performance.mjs` `10/10 PASS`).
  - **Pendente para QA independente em Node 24 + Chromium:** `npm run lint`, `npm run typecheck`, `npm run test` (`190/190` Vitest), `npm run build` (com e sem `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`) e auditoria real em Chromium.
