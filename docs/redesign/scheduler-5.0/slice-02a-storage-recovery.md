# StudyCore 5.0 — Fatia 02A: Armazenamento Local da Grade e Recuperação de Backup

**Status:** Camada de dados isolada concluída localmente (sem alterações de UI, sem ativação em `window.localStorage` real, não é uma release).  
**Branch local:** `redesign/5.0-storage-recovery`  
**Commit base verificado (Fatia 01):** `ec8bee058b92148744bccb16562dcfcc59582adc` (branch original `redesign/5.0-scheduler-slice` preservada intacta)  
**Disjunção garantida:** Zero sobreposição com os arquivos tocados nas correções de Mac (`a8c362e524edc866bc7f7001a1884fa2fc41a58b`: `SchedulerPreviewApp`, `MobileInspectorSheet`, `WeekFocusView` e `scheduler-preview-ui.test`).

---

## 1. Contrato Implementado (Somente Camada de Dados sobre Adaptadores Injetados)

1. **Chaves versionadas e preservação legada byte a byte**
   - `studycore:v1` (`schemaVersion: 1`) permanece legível byte a byte sem migração implícita.
   - Nova chave separada para a grade: `studycore:schedule:v1` (`schemaVersion: 1`, `timezone: "America/Sao_Paulo"`, `timeFormat: "24h"`, `updatedAt` ISO-8601, `items: PersistedScheduleItem[]`).
   - Reutiliza a semântica do modelo da Fatia 01 (`TimedScheduleItem`, `AllDayScheduleItem`, recorrência semanal, minutos `0..1440`, IDs estáveis) com vínculo opcional `subjectId?: string | null` para disciplinas em `studycore:v1`.
   - **Sem seed automático de demonstração:** armazenamento vazio retorna `isEmpty: true` com `items: []` e zero escritas.
   - **Leitura estritamente não mutante:** JSON corrompido ou `schemaVersion` futura/desconhecida (`unsupported-version`) retornam erro tipado preservando `rawPayload` intacto, com zero escritas ou fallbacks que sobrescrevam corrupção.
   - **Erros de escrita distintos:** `quota-exceeded` (`QuotaExceededError` / `NS_ERROR_DOM_QUOTA_REACHED`) e `unavailable` (`SecurityError` e demais falhas) são classificados separadamente, deixando os valores anteriores intactos.

2. **Backup completo 5.0 + reconhecimento de backups legados v1 (sem fork do validador legado)**
   - Formato completo JSON (`StudyCoreFullBackupV5`): `{ backupFormat: "studycore-full-backup", backupFormatVersion: 5, exportedAt, legacy, schedule }`.
   - Validação integral antes de gerar qualquer plano (`parseBackupPayload`):
     - Reutiliza `validateStudyCoreEnvelope` de `src/lib/validation` **como está** via injeção (`LegacyEnvelopeValidator`) e ponte dedicada `legacy-validator-bridge.ts` (`DEFAULT_LEGACY_ENVELOPE_VALIDATOR`), sem fork do schema legado.
     - Rejeita JSON malformado, datas civis inválidas (`2026-02-30`, `2026-13-01`, etc., via `isValidLocalDate` de `src/lib/domain/dates`), horários inválidos (`start >= end`, `< 0`, `> 1440`, não inteiros), IDs duplicados na grade, versões não suportadas (`backupFormatVersion: 6`, `schemaVersion: 99`) e payloads de versão mista (`schemaVersion: 1` misturado com `schedule`, ou `backupFormatVersion: 5` com `legacy.schemaVersion: 2` / `schedule.schemaVersion: 2`).
   - **Significado distinto para backup legado v1:** ausência de seção `schedule` significa `mode: "legacy-only-preserve-schedule"` (`scheduleAction: "preserve-existing"`). A grade local existente **não** é apagada nem modificada.
   - **Integridade de referências entre lojas sem mutação silenciosa:** `createRestorePlan` inspeciona todos os `subjectId` da grade resultante (grade preservada no legado v1 ou grade recebida no backup 5.0) contra `targetLegacy.subjects`. Referências ausentes retornam `status: "pending-review-required"` com `referenceIssues` detalhados; `applyRestorePlan` bloqueia por padrão (`unacknowledged-reference-issues`) e **nunca** descarta, remapeia ou mescla registros silenciosamente.

3. **Plano obsoleto (stale-plan) e recuperação explícita em duas chaves (sem alegar atomicidade)**
   - `localStorage` multi-chave **não é atômico**. Para restauração completa em duas chaves (`studycore:v1` + `studycore:schedule:v1`), `applyRestorePlan` implementa um mecanismo explícito e verificável sobre adaptadores injetados:
     1. Verifica ausência de registro de recuperação pendente (`studycore:recovery:v1`) e compara byte a byte o estado atual de ambas as chaves com `plan.expectedSnapshot`. Qualquer alteração concorrente aborta com `reason: "stale-plan"` e zero escritas.
     2. **Fase 1:** grava `RestoreRecoveryJournalV1` em `studycore:recovery:v1` contendo `previousLegacyRaw`, `previousScheduleRaw`, `targetLegacyRaw` e `targetScheduleRaw`. Se falhar, nenhuma chave de dados é tocada (`recoveryState: "untouched"`).
     3. **Fase 2:** grava `studycore:v1`. Se falhar, remove o journal e aborta limpo (`recoveryState: "clean-aborted"`).
     4. **Fase 3:** grava `studycore:schedule:v1`. Se falhar (escrita parcial), tenta reversão imediata de `studycore:v1` para `previousLegacyRaw`:
        - Se a reversão passar: limpa o journal e retorna `recoveryState: "rolled-back"` com ambas as chaves idênticas byte a byte ao estado anterior.
        - Se a reversão também falhar (falha dupla): mantém `studycore:recovery:v1` intacto (`reason: "partial-write-recovery-required"`, `journalPreserved: true`), bloqueia novos planos (`blocked-pending-recovery`) e permite recuperação explícita posterior via `recoverInterruptedRestore(adapter, "rollback" | "complete")`.
     5. Se o próprio journal estiver corrompido, `recoverInterruptedRestore` retorna `journal-corrupted` e não apaga o registro silenciosamente.

---

## 2. Arquivos Criados (Estritamente Disjuntos)

- `src/features/scheduler-preview/persistence/types.ts`
- `src/features/scheduler-preview/persistence/adapters.ts`
- `src/features/scheduler-preview/persistence/validation.ts`
- `src/features/scheduler-preview/persistence/schedule-storage.ts`
- `src/features/scheduler-preview/persistence/backup-recovery.ts`
- `src/features/scheduler-preview/persistence/legacy-validator-bridge.ts`
- `src/features/scheduler-preview/persistence/fixtures.ts`
- `src/features/scheduler-preview/persistence/index.ts`
- `tests/unit/scheduler-storage-recovery.test.ts`
- `docs/redesign/scheduler-5.0/slice-02a-storage-recovery.md`

**Diretórios protegidos e arquivos de UI intocados:** `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/state`, `src/types`, `package.json`, `package-lock.json`, rotas legadas, UI compartilhada e toda a UI da Fatia 01.

---

## 3. Verificações Executadas vs. Cobertura Bloqueada

| Verificação | Resultado real observado |
|---|---|
| Base Git (`ec8bee058b92148744bccb16562dcfcc59582adc`) e árvore limpa | **PASS** — Branch `redesign/5.0-storage-recovery` criada sem alterar `redesign/5.0-scheduler-slice`. |
| Harness executável em Node `v22.23.5` (sem `npm ci`) sobre `src/features/scheduler-preview/persistence/*` + `src/lib/domain/{dates,integrity,demo-data}.ts` | **PASS (13/13 cenários)** — Cobriu: carga vazia sem seed, salvar/reabrir bloco movido + IDs estáveis + `studycore:v1` intacto byte a byte, corrupção e versão futura sem mutação, `quota-exceeded` vs `unavailable` com snapshots pré/pós idênticos, importação legado v1 preservando grade, round-trip completo `export -> restore -> export`, rejeição de JSON/datas/horários/IDs duplicados/versões mistas, referências de disciplina ausentes (`preserved-existing-schedule` e `incoming-backup-schedule`), plano obsoleto (`stale-plan`), aborto limpo na 1ª chave, rollback automático na 2ª chave, falha dupla + recuperação via `rollback` e `complete`, e preservação de journal corrompido. |
| Regressão do motor da Fatia 01 em Node `v22.23.5` | **PASS (6/6)** — Motor puro de conflitos e recorrência da Fatia 01 intacto. |
| Parse sintático via `prettier --parser typescript` nos 9 novos arquivos `.ts` | **PASS (9/9)** — Zero erros sintáticos. |
| Verificação estática `rg` | **PASS** — Zero chamadas a `window.localStorage` / `globalThis.localStorage` / `sessionStorage` e zero usos de `any`. |
| `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test` (Vitest com `validateStudyCoreEnvelope` real via Zod), `npm run build` | **NÃO EXECUTADO / BLOQUEADO NESTE VM** — Ambiente Cloud sem `node_modules/` e sem DNS para `registry.npmjs.org` (confirmado na Fatia 01; não repetimos instalações longas). A execução real de Vitest com o validador Zod legado, `tsc --noEmit` e ESLint permanece pendente para o ambiente do coordenador (Node >= 24). |

---

## 4. Plano para Integração Real Futura e Interações Entre Abas (Parada Antes de Código Protegido)

Nenhuma chave real de `window.localStorage` foi ativada nesta fatia. Para integrar no produto real após aprovação:

1. **Adaptador de navegador isolado:** criar um wrapper mínimo `BrowserLocalStorageAdapter` (com guarda `typeof window !== "undefined"` e captura de `SecurityError`) apenas na fatia de integração de UI, nunca durante SSR.
2. **Interações entre abas (`storage` event) e prevenção de sobrescrita silenciosa:**
   - Um futuro `ScheduleProvider` deve ouvir `window.addEventListener("storage")` para `studycore:schedule:v1` e `studycore:recovery:v1`, reidratando a grade e invalidando qualquer `RestorePlan` aberto (o guardião `stale-plan` já garante recusa no `applyRestorePlan`).
   - **Atenção crítica ao código protegido (`src/state/studycore-context.tsx`):** hoje `StudyCoreProvider` persiste `state.envelope` em `studycore:v1` no `useEffect` sempre que `state.envelope` muda e escuta eventos `storage` de *outras* abas (mas o evento `storage` do navegador **não** dispara na mesma aba que chamou `setItem`). Portanto, ao integrar uma restauração 5.0 na mesma aba, será obrigatório coordenar o `StudyCoreProvider` (despachando `HYDRATE_SUCCESS` / pausa de persistência durante `applyRestorePlan` e `recoverInterruptedRestore`) para evitar que um re-render da aba ativa sobrescreva `studycore:v1` com o estado anterior em memória!
3. **Arquivos protegidos que exigirão autorização explícita na fatia de integração (não tocados aqui):**
   - `src/state/studycore-context.tsx` — suporte a pausa/reidratação coordenada na mesma aba durante restauração em duas chaves e detecção de `studycore:recovery:v1` pendente na inicialização.
   - `src/features/settings/` (e eventualmente `src/lib/storage/backup.ts`) — substituir/estender a UI de exportar/importar para exibir a prévia de `RestorePlan`, aviso explícito de `referenceIssues` (`pending-review-required`), confirmação do estudante e fluxo de recuperação caso `inspectRecoveryJournal` encontre restauração interrompida.
   - `src/features/scheduler-preview/SchedulerPreviewApp.tsx` — ligar carregamento/gravação explícita da grade via adaptador do navegador apenas após decisão do Gate 2.

---

## 5. Handoff para o Coordenador (Combinar com Mac `a8c362e` e Retestar)

1. Aplicar o bundle/patch incremental baseado em `ec8bee058b92148744bccb16562dcfcc59582adc` sobre a branch combinada com `a8c362e524edc866bc7f7001a1884fa2fc41a58b` (sem conflitos esperados por disjunção total de arquivos).
2. Rodar em Node >= 24 com `node_modules` instalado:
   ```bash
   npm run lint
   npm run typecheck
   npm run test
   npm run build
   ```
3. Confirmar especificamente que `tests/unit/scheduler-storage-recovery.test.ts` passa contra o `validateStudyCoreEnvelope` real (Zod) e que todos os testes preexistentes seguem verdes sem alteração.
