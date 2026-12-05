# StudyCore 5.0 — Fatia 03: Prévia Local Isolada com IndexedDB (`/scheduler-preview/local`)

**Status:** Prévia local-only pronta para QA independente no Mac/Chrome. Não é uma release, não altera rotas/dados legados e permanece desativada na build padrão.  
**Branch local:** `redesign/5.0-isolated-indexeddb-preview`  
**Commit base verificado (Fatia 02A):** `9e931fa02d281bc4c21bbaaf6ee1f63aef05e58f` (NÃO herda a Fatia 02B nem o `StudyCoreProvider` com Web Locks)  
**Disjunção com o patch de foco do Mac (`a8c362e524edc866bc7f7001a1884fa2fc41a58b`):** 100% aditivo — zero edições em `SchedulerPreviewApp.tsx`, `MobileInspectorSheet.tsx`, `WeekFocusView.tsx` ou `scheduler-preview-ui.test.tsx`. O patch `a8c362e` **não** está nesta branch e pode ser combinado pelo coordenador sem conflito.

---

## 1. Isolamento e Guarda Fail-Closed

- **Rota dedicada:** `/scheduler-preview/local` (`src/app/scheduler-preview/local/page.tsx`).
- **Zero carregamento legado sem editar arquivos existentes:** `src/components/layout/RootShellGate.tsx` e `public/theme-init.js` já isolam qualquer caminho sob `/scheduler-preview/`, impedindo a montagem de `StudyCoreProvider`/`AppShell` e qualquer leitura de `localStorage.getItem("studycore:v1")`.
- **Guarda rígido (`src/features/scheduler-preview/idb-preview/guard.ts`):**
  - Exige `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1` na build/execução local **e** protocolo `http:`/`https:` em host estritamente loopback (`127.0.0.1`, `localhost`, `::1`, `[::1]`).
  - Suporta restrição opcional de porta dedicada (`NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=3050`) para isolar fisicamente a origem do IndexedDB em relação ao app atual (`http://localhost:3000`).
  - Na build padrão (sem `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`) ou em qualquer origem não-loopback, falha fechado sem abrir IndexedDB, sem ler `localStorage` e sem expor controles da prévia persistente.
- **Zero arquivos protegidos alterados:** `src/state`, `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/types`, `package.json`, `package-lock.json`, rotas legadas e testes existentes permanecem intocados.

---

## 2. Modelo Transacional Único em IndexedDB

- **Banco único isolado:** `studycore-5-0-isolated-preview` (v1), object store `workspace`, chave única `snapshot`.
- **Registro atômico único (`IdbWorkspaceSnapshotRecord`):**
  - `recordVersion: 1`, `revision` monotônica compartilhada, `updatedAt`, `dataOrigin` (`empty` | `fictional-fixture` | `imported-legacy` | `imported-full-v5`), `academic` (`StudyCoreEnvelope` schemaVersion 1), `schedule` (`StudyCoreScheduleEnvelopeV1` schemaVersion 1) e `lastMove` (`committedAtRevision` para desfazer após recarregamento sem sobrescrever edições de outra aba).
- **Transação única `readwrite` (`BrowserIndexedDbDriver`):**
  - Lê o snapshot atual, valida o estado salvo, verifica `currentRevision === expectedRevision`, revalida referências de disciplina e grava o novo snapshot dentro da mesma transação `readwrite`.
  - Resolve `ok: true` **somente em `tx.oncomplete`**. Em `stale-revision`, `QuotaExceededError`, `AbortError`, `VersionError` ou estado inválido, aborta sem fallback oculto para outro armazenamento gravável, preservando ambos os fluxos e a revisão.
- **Reuso puro dos codecs 02A:** reutiliza `parseBackupPayload`, `exportFullBackupV5`, `findDanglingSubjectReferences`, `validateScheduleEnvelope` e `DEFAULT_LEGACY_ENVELOPE_VALIDATOR` (Zod real via `validateStudyCoreEnvelope`). Não usa o caminho multi-chave com journal `localStorage` da 02A.
- **Atualização entre abas (`hints.ts`):** `BroadcastChannel` + `window.focus` + `visibilitychange` servem **apenas como dica de atualização de UI**; a correção é garantida exclusivamente pela transação `readwrite` + `revision` do IndexedDB.
- **Fluxos na UI (`/scheduler-preview/local`):**
  - Abre vazio sem semear dados até ação explícita de opt-in.
  - Fluxo aprovado do agendador (Estudo A desktop / Estudo B mobile, semana fictícia, conflito `14:00–15:00`, mover `16:00–17:30`, desfazer inclusive após reload).
  - Painel isolado de backup (`IsolatedBackupPanel.tsx`): exportação consistente 5.0, importação v1 (preserva grade; rejeita referências ausentes sem alterar bytes) e 5.0 (substitui ambos após confirmação), aviso explícito de substituição ao carregar semana fictícia sobre dados importados (sem mesclagem automática) e seção opt-in claramente rotulada **"Somente para testes QA"** para baixar fixtures sintéticos v1 e 5.0.

---

## 3. Escopo de Arquivos Criados (100% Aditivo)

- `src/app/scheduler-preview/local/page.tsx`
- `src/features/scheduler-preview/idb-preview/guard.ts`
- `src/features/scheduler-preview/idb-preview/types.ts`
- `src/features/scheduler-preview/idb-preview/driver.ts`
- `src/features/scheduler-preview/idb-preview/controller.ts`
- `src/features/scheduler-preview/idb-preview/hints.ts`
- `src/features/scheduler-preview/idb-preview/browser-controller.ts`
- `src/features/scheduler-preview/idb-preview/IsolatedBackupPanel.tsx`
- `src/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp.tsx`
- `src/features/scheduler-preview/idb-preview/index.ts`
- `tests/unit/scheduler-idb-preview.test.ts`
- `tests/integration/scheduler-idb-preview-ui.test.tsx`
- `docs/redesign/scheduler-5.0/slice-03-isolated-indexeddb-preview.md`

---

## 4. Comandos Executados, Resultados e Limitações Reais

| Verificação | Resultado observado |
|---|---|
| Base Git (`9e931fa02d281bc4c21bbaaf6ee1f63aef05e58f`) e nova branch `redesign/5.0-isolated-indexeddb-preview` | **PASS** — Ramificada exatamente da 02A; 02B não herdada; zero arquivos existentes alterados. |
| Harness Node `v22.23.5` (`verify-slice-03.mjs`, sobre `IdbPreviewController` + `InMemoryTransactionalIdbDriver`) | **PASS (6/6 grupos)** — Guarda de build/loopback/porta, abertura vazia sem seed, mover/reload/desfazer e bloqueio de desfazer obsoleto (`stale-revision`), **60/60 corridas forçadas** (20 restore/restore, 20 save/restore, 20 restore/save -> **0/60 commits duplos**), **10/10 aborts/quota** preservando ambos os fluxos e revisão, legado v1 preservando grade e rejeitando referências ausentes com 0 bytes alterados, round-trip completo 5.0 após reload, JSON malformado/misto rejeitado e falha fechada em `unavailable` / `unsupported-version` / `invalid-stored-state`. |
| Regressão Fatia 01 (`verify-engine.mjs`) e Fatia 02A (`verify-storage-recovery.mjs`) em Node `v22.23.5` | **PASS** — 6/6 motor + 13/13 persistência 02A. |
| Parse sintático `prettier --parser typescript` (12 arquivos `.ts`/`.tsx` novos) | **PASS (12/12)** — Zero erros sintáticos. |
| Auditoria estática `rg` em `src/features/scheduler-preview/idb-preview/` e `src/app/scheduler-preview/local/` | **PASS** — Zero chamadas a `localStorage`, `sessionStorage`, `window.confirm`, `window.alert` ou tipo `any`. |
| `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test` (Vitest com Zod real + jsdom), `npm run build`, QA real em 2 abas no Chrome com `BrowserIndexedDbDriver` | **NÃO EXECUTADO / BLOQUEADO NESTE VM** — Ambiente remoto sem `node_modules/`, sem DNS para `registry.npmjs.org` (`EAI_AGAIN`) e com Node `v22.23.5` (projeto declara `>=24.0.0`). Nota: a asserção conhecida do teste de tutorial original permanece corrigida apenas no patch separado do Mac (`a8c362e`), não nesta branch. |

---

## 5. Instruções de Execução Local Isolada e Limites (Mac QA)

```bash
# 1. Importar bundle sobre a base 9e931fa02d281bc4c21bbaaf6ee1f63aef05e58f
git fetch studycore-5.0-slice-03.bundle redesign/5.0-isolated-indexeddb-preview:redesign/5.0-isolated-indexeddb-preview
git checkout redesign/5.0-isolated-indexeddb-preview
# (Combinar o patch de foco mobile a8c362e524edc866bc7f7001a1884fa2fc41a58b em branch de integração do coordenador)

# 2. Validação completa (Node >= 24)
npm ci
npm run lint
npm run typecheck
npm run test
npm run build

# 3. Verificar bloqueio na build padrão (sem NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW):
npm run start
# Abrir http://127.0.0.1:3000/scheduler-preview/local -> deve exibir tela bloqueada (fail-closed)

# 4. Rodar prévia persistente isolada em origem loopback dedicada (porta separada 3050):
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1 NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=3050 npm run dev -- -H 127.0.0.1 -p 3050
# Abrir http://127.0.0.1:3050/scheduler-preview/local em duas abas para QA de corridas, reload, v1/v5 e isolamento de origem
```

**Limites:** esta entrega é uma prévia isolada de QA, não ativa migração de `studycore:v1`, não sincroniza com o app atual e não deve ser exposta em produção/deploy antes do QA independente no Mac e decisão de Gate posterior.
