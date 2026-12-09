# StudyCore 5.0 — Slice 12: Cópia Guiada Única de `studycore:v1` e Ensaio de Rollback Não Destrutivo

- **Data:** 2026-12-07
- **Branch local:** `redesign/5.0-persistent-daily-work`
- **Base / parent exato:** `197251e4254b2028c453085fb7fc219746d3122d` (tree `55365c9b0a557a084d01de6e56000c69c61620e6` — Slice 11D r3)
- **Autorização de fase e limites (`AGENTS.md`, `PROJECT.md`, `studycore-development`):** escopo estritamente aprovado por Tonim exclusivamente para implementar a cópia guiada única somente leitura de `studycore:v1` e o suporte de ensaio de rollback dentro do preview isolado e protegido `/scheduler-preview/local`, usando apenas registros fictícios — sem alterar `src/lib/{domain,storage,validation}`, `src/state`, `src/types`, rotas legadas (`/` e subrotas), demo público `/scheduler-preview`, CSS compartilhado (`scheduler-preview.css`), dependências, versões de schema ou Vercel, e sem push, PR, merge, deploy ou decisão de release.

---

## 1. Arquitetura e Garantias Implementadas

Todas as alterações de produto permaneceram estritamente dentro de `src/features/scheduler-preview/idb-preview/`, **sem alteração de schema**:

- `IDB_PREVIEW_DB_VERSION` permanece `1`, `IDB_PREVIEW_STORE_NAME` permanece `"workspace"`, `IDB_PREVIEW_RECORD_VERSION` permanece `1`, `IdbWorkspaceSnapshotRecord` permanece inalterado e os envelopes `StudyCoreEnvelope` (v1), `StudyCoreScheduleEnvelopeV1` (v1) e `StudyCoreFullBackupV5` (v1) permanecem intactos.
- O recibo de cópia única (`GuidedTransferReceipt`, `receiptVersion: 1`) é armazenado na chave `"guided-transfer-receipt"` dentro do mesmo `objectStore` `"workspace"` e gravado/removido na **mesma transação `readwrite` atômica** do `"snapshot"`.

### Módulos Criados / Atualizados

1. **Leitor somente leitura e detecção de divergência (`src/features/scheduler-preview/idb-preview/guided-transfer.ts` — novo):**
   - `ReadOnlyLegacySourceReader` / `createBrowserReadOnlyLegacySourceReader()`: expõe exclusivamente `readRawLegacy()` (`window.localStorage.getItem("studycore:v1")` em `try/catch`). Não possui métodos de escrita, remoção ou limpeza — garantindo estruturalmente que `studycore:v1` nunca é modificada ou apagada.
   - `computeDeterministicTextFingerprint()` + `measureUtf8ByteLength()`: gera assinatura determinística de 128 bits (`fnv128:...`) e tamanho UTF-8 para revisão e auditoria, enquanto as verificações de igualdade usam comparação exata byte a byte contra `sourceRawJson`.
   - `validateGuidedTransferReceipt()`: valida estritamente o recibo armazenado no IndexedDB (`fail-closed` em estado corrompido).
   - `evaluateGuidedTransferDivergence()`: classifica de forma determinística e somente leitura o estado pós-cópia em `"in-sync"`, `"diverged-commit-boundary"`, `"diverged-modified"`, `"diverged-corrupted"`, `"diverged-removed"` ou `"source-unavailable"`. Nunca recopia silenciosamente nem mescla automaticamente.
2. **Transação atômica com recibo (`src/features/scheduler-preview/idb-preview/types.ts`, `driver.ts`, `controller.ts`):**
   - `BrowserIndexedDbDriver` e `InMemoryTransactionalIdbDriver` implementam `readWorkspaceWithReceipt()` e `runReadWriteTransactionWithReceipt()` em uma única transação sobre `"workspace"`. Em aborto ou `QuotaExceededError`, nem `"snapshot"` nem `"guided-transfer-receipt"` são persistidos.
   - `clearWorkspace()` remove atomicamente `"guided-transfer-receipt"` junto com o reset do `"snapshot"` mediante confirmação explícita do usuário.
   - `inspectGuidedLegacyTransfer()`: somente leitura (zero escritas em `localStorage` ou IndexedDB); reutiliza `parseBackupPayload`, `validateLegacyEnvelope` e `findDanglingSubjectReferences`; bloqueia com segurança em destino ocupado (`destination-occupied`), transferência já concluída (`already-transferred`), ausência (`no-source`), vazio (`empty-source`), JSON/versão/tamanho inválido (`invalid-source`) ou referências ausentes contra grade já existente no 5.0 (`rejected-dangling-references`).
   - `confirmGuidedLegacyTransfer()`:
     - Revalida os bytes exatos aprovados de `studycore:v1` **antes** de abrir a transação e **sincronamente dentro** da transação logo antes de `store.put(...)` (`source-changed-before-commit` / `source-missing` / `source-invalid` abortam com zero gravações).
     - Revalida dentro da transação ausência de recibo (`already-transferred`), revisão exata (`stale-revision`), destino acadêmico livre (`destination-occupied`) e integridade com eventual grade 5.0 preservada (`rejected-dangling-references`).
     - Preserva integralmente IDs, referências, disciplinas arquivadas e qualquer grade semanal já presente no 5.0 (sem sobrescrever nem mesclar automaticamente).
     - **Limite entre abas tratado com honestidade:** não afirma que um Web Lock legado protege contra uma aba antiga aberta. Imediatamente após `tx.oncomplete`, realiza uma leitura pós-commit de `studycore:v1`; caso outra aba legada tenha gravado exatamente no limite não atômico entre `localStorage` e `IndexedDB`, sinaliza imediatamente `commitBoundaryDrift: true` / `"diverged-commit-boundary"`, preservando ambos os conjuntos com caminhos de exportação recuperáveis e sem recópia silenciosa.
   - `checkGuidedTransferDivergence()`: quando não há recibo em IndexedDB, retorna `{ status: "not-transferred" }` **sem ler `localStorage`** (preservando zero acesso não solicitado a `localStorage`).
3. **Interface pt-BR em `Configurações` (`LocalGuidedTransferPanel.tsx` — novo, `LocalSettingsSection.tsx`, `IdbSchedulerPreviewApp.tsx`):**
   - Descoberta explícita via botão `"Verificar dados legados (somente leitura)"`; revisão com contagens exatas (disciplinas + arquivadas, atividades, avaliações, sessões, grade 5.0 preservada), opção `"Exportar cópia do legado (JSON)"`, confirmação explícita `"Confirmar cópia única para o StudyCore 5.0"` e `"Cancelar"` (com suporte a `Escape` e restauração de foco no botão de descoberta).
   - Monitoramento pós-cópia automático em recarga, `focus`, `visibilitychange` e evento `storage` para `studycore:v1` (ativo **somente** após existir recibo confirmado no IndexedDB), além de botão `"Verificar divergência agora"`, oferecendo exportação individual para backup completo 5.0, estado atual do legado e cópia exata transferida.
   - Cartão dedicado de **Ensaio de rollback não destrutivo** com link direto `<a href="/">Reabrir StudyCore legado (/)</a>` e checklist em 3 passos.
   - Nota honesta de escopo em `LocalSettingsSection.tsx` atualizada para refletir a entrega da cópia guiada única, mantendo pendente a preferência de tema persistida.

---

## 2. Procedimento Verificável de Rollback Não Destrutivo

Em nenhum momento o rollback apaga ou sobrescreve `studycore:v1` ou o banco IndexedDB 5.0:

1. Em `/scheduler-preview/local` → **Configurações**, exporte o **Backup completo 5.0** (`Exportar backup completo 5.0`) e, se desejar, a cópia atual do legado (`Exportar estado atual do legado (JSON)`).
2. Reabra a aplicação legada inalterada em `/` (pelo botão **Reabrir StudyCore legado (/)** ou abrindo `/` em outra aba no mesmo perfil de navegador).
3. Confirme que os registros originais em `studycore:v1` abrem intactos na interface legada (sem alterações nem remoção).
4. Reabra `/scheduler-preview/local`: confirme que o banco IndexedDB 5.0, a revisão mais recente e todas as edições pós-cópia permanecem intactas e exportáveis; se o legado tiver sido editado durante o rollback, a prévia 5.0 exibirá a divergência recuperável sem jamais recopiar silenciosamente.

---

## 3. Cobertura de Testes e Verificações Executadas vs. Pendentes

### Cobertura Adicionada (sem enfraquecer nenhum teste existente; `202` testes esperados na suíte Vitest)
- `tests/unit/scheduler-idb-preview.test.ts` (`+3` testes, `15 → 18` blocos `it(...)`):
  1. Caminho feliz com preservação de grade 5.0 já existente, IDs/referências/bytes exatos de `studycore:v1`, zero leitura não solicitada antes da cópia, edição pós-cópia 5.0, recarga e roundtrip de backup completo 5.0 (`exportConsistentBackup` → `clearWorkspace` limpando recibo → `confirmBackupImport`).
  2. Fail-closed em ausência, vazio, JSON corrompido, `schemaVersion` desconhecida, referência ausente contra grade 5.0, destino ocupado e transações interrompidas (`aborted` e `quota-exceeded`) mantendo atomicidade de snapshot + recibo.
  3. Corridas e divergência: edição legada pós-revisão antes do Confirmar (`source-changed-before-commit`), edição concorrente 5.0 (`stale-revision`), confirmações duplicadas concorrentes (exatamente 1 vencedor), drift no limite do commit (`diverged-commit-boundary`), edição legada pós-cópia com edições 5.0 mais novas (`diverged-modified`, `diverged-corrupted`, `diverged-removed`).
- `tests/integration/scheduler-idb-preview-ui.test.tsx` (`+3` testes, `35 → 38` blocos `it(...)`, mais alinhamento pontual da asserção de pendências de `Configurações` na linha ~1173):
  1. Caminho feliz completo em `window.localStorage` real (`studycore:v1`), exportação do legado pré-cópia, confirmação atômica com `setItem`/`removeItem`/`clear` nunca chamados, link de rollback `href="/"`, edição pós-cópia 5.0, recarga e exportação de backup completo 5.0.
  2. Sem origem, origem inválida (`fail-closed` com exportação bruta), revisão + cancelamento por `Escape` restaurando foco no botão de descoberta (`0` commits) e bloqueio de destino ocupado sem sobrescrita/mesclagem.
  3. Edição legada pré-commit rejeitada na UI, recuperação de transação interrompida (`quota-exceeded`), edição 5.0 mais nova pós-cópia e detecção de divergência via evento `focus` com exportação para ambos os conjuntos e zero recópia silenciosa.

### PASS nesta VM (Node `v22.23.5`, offline, sem `node_modules/` nem Chromium)
- `prettier --parser typescript`: **10/10** arquivos `.ts`/`.tsx` modificados/criados OK.
- Auditoria estática + `git diff --check`: **PASS** (`260/260` named imports usados em 9 arquivos, `0` `setItem`/`removeItem`/`.clear()` em `idb-preview/`, `0` `navigator.locks`, `IDB_PREVIEW_DB_VERSION = 1`, `IDB_PREVIEW_RECORD_VERSION = 1`, `0` `any` nos novos módulos, zero arquivos protegidos alterados, contagem exata `18` unit + `38` integration `it(...)`).
- Harnesses Node `v22.23.5` (`--experimental-strip-types`):
  - `verify-slice-10a-guard.mjs`: **9/9 PASS**
  - `audit-backup-runtime.mjs`: **21/21 PASS**
  - `verify-slice-11a-controller.mjs`: **23/23 PASS**
  - `verify-slice-11b-assessments.mjs`: **12/12 PASS**
  - `verify-slice-11c-study-performance.mjs`: **10/10 PASS**
  - `verify-slice-11d-dashboard-calendar.mjs`: **7/7 PASS**
  - `verify-slice-12-guided-transfer.mjs`: **8/8 PASS** *(durante o desenvolvimento do harness, dois ajustes foram diagnosticados e corrigidos: ausência do campo `summary` no validador sintético do harness e chamada `exportFullBackupV5` corrigida para o nome real do método `exportConsistentBackup` tanto no harness quanto no novo teste unitário — retestado com `8/8 PASS`)*.

### Não executado nesta VM (pendente para QA independente em Node 24 + Chromium)
- `npm run lint` (ESLint 9 / `eslint-config-next`)
- `npm run typecheck` (TypeScript strict)
- `npm run test` (suíte completa Vitest + jsdom + Zod real — esperado `202/202`)
- `npm run build` (build padrão desabilitado e build com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`)
- Ensaio real em perfis isolados de Chromium mesma-origem (dados fictícios apenas): caminho feliz, cancelar/sem origem/origem inválida, edição legada pós-revisão/pré-confirmar e no limite do commit, edições concorrentes 5.0/duplo clique, edição legada pós-cópia com edições 5.0 mais novas, recarga, transação interrompida, reabertura do legado `/` preservando ambos os conjuntos, backup completo/restauração, teclado/foco, `axe` e layout mobile `320×568` / `390×400` em Claro/Escuro/OLED.

---

## 4. Reparo Pontual Pós-QA Independente (Slice 12 r2)

- **Data:** 2026-12-07
- **Base / parent exato:** `e0c9ab8afa1ea8110bb63ae83de60e1281929930` (tree `9313205d52a82c7f03ccad33442c4518b85ce946` — Slice 12).
- **Resultados do QA independente anterior (Node 24 + Chromium):** `typecheck` e ambos os builds passaram; `200/202` testes Vitest passaram; no Chromium mesma-origem sintético, edição antiga pré-commit foi bloqueada, confirmação dupla gravou uma única vez, ambos os conjuntos pós-cópia foram exportados, rollback/recarga preservaram ambos os conjuntos e todas as 9 varreduras `axe` (Claro/Escuro/OLED × `1440×900`, `390×400`, `320×568`) passaram sem violações. *(Nota honesta: interrupção real de transação IndexedDB no navegador não foi verificada em Chromium real; apenas em driver determinístico em memória.)*
- **Quatro correções exclusivas autorizadas por Tonim:**
  1. `tests/integration/scheduler-idb-preview-ui.test.tsx` (linha ~413, teste de hidratação SSR): spy atualizado de `driver.readSnapshot` (obsoleto após `readCommittedWorkspaceWithReceipt`) para `driver.readWorkspaceWithReceipt`, preservando `0` leituras no SSR, exatamente `1` leitura pós-hidratação, `0` erros React e `0` acessos a `localStorage`.
  2. `tests/integration/scheduler-idb-preview-ui.test.tsx` (linha ~6389, teste de carregamento do Dashboard R01): adiamento atualizado de `driver.readSnapshot` para `driver.readWorkspaceWithReceipt`, preservando integralmente a verificação do estado `[data-sc5-dashboard-loading="true"]` sem zeros falsos e todas as asserções seguintes.
  3. `src/features/scheduler-preview/idb-preview/LocalGuidedTransferPanel.tsx` (linha ~666, ESLint `@next/next/no-html-link-for-pages`): substituído `<a href="/">` por `<Link href="/">` de `next/link`, preservando `data-sc5-guided-rollback-reopen-legacy`, classes/foco e navegação real para `/` (sem alterar comportamento nem persistência).
  4. `tests/unit/scheduler-idb-preview.test.ts` (linha 1887, ESLint `prefer-const`): `let liveLegacyRaw` corrigido para `const liveLegacyRaw`. *(Aviso preexistente em `persistence/validation.ts` mantido fora de escopo.)*
- **Verificações executadas nesta VM (Node `v22.23.5`, offline, sem `node_modules/` nem Chromium):** `prettier --parser typescript` (`3/3` `.ts`/`.tsx` modificados OK), auditoria estática (`next/link` em `LocalGuidedTransferPanel.tsx` sem `<a href="/">`, `const liveLegacyRaw` na linha 1887, ambos os spies observando `readWorkspaceWithReceipt`, paridade exata de `18` `it(...)` unitários e `38` de integração), `git diff --check` limpo e todos os 7 harnesses Node 22 (`9/9`, `21/21`, `23/23`, `12/12`, `10/10`, `7/7` e `8/8 PASS`).
- **Não executado nesta VM (pendente para reteste independente em Node 24 + Chromium):** `npm run lint` (`0` erros), `npm run typecheck`, `npm run test` (`202/202`), `npm run build` (padrão e com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`) e confirmação em Chromium de que `<Link href="/">` realmente navega para a aplicação legada preservando ambos os conjuntos.
