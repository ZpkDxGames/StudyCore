# StudyCore 5.0 — Slice 10A: Correção de Hidratação (#418) e Confirmação Obrigatória de Limpeza em `/scheduler-preview/local`

**Status:** Commit local apenas na branch `redesign/5.0-local-startup-reset` (sem push, PR, merge ou deploy); aguardando validação independente (Node 24 + Vitest + build de produção + Chromium) e revisão de Tonim.  
**Parent exato:** `44b7db07bbe42a48b8b0c4c1550dec515f57bdaf` (mesma tree `e672f992a46536f55c70d18cba59060020eccfa6` do beta público verificado `origin/redesign/5.0-beta` `389dff725ba77db5a64206e125bcabb662cbdbd6`).  
**Escopo estrito:** exclusivamente os dois defeitos aprovados por Tonim na rota local isolada `/scheduler-preview/local`, mais testes de regressão dedicados e documentação factual. Zero alterações na casca pública (`/scheduler-preview`), rotas/navegação legadas, dependências, semântica do controlador/banco IndexedDB ou `Configurações`.

---

## 1. Defeito 1 — Eliminação do Erro de Hidratação React #418 no Carregamento e Recarregamento

### Diagnóstico
- Em build de produção com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1` e porta loopback dedicada, o SSR executava `evaluateRuntimeIdbPreviewGuard()` com `typeof window === "undefined"` e renderizava o cartão bloqueado `"Verificando origem local..."` (inclusive exibindo o cabeçalho falso `"Prévia Isolada Bloqueada"`).
- No primeiro render do cliente durante a hidratação, `useState(() => guardOverride ?? evaluateRuntimeIdbPreviewGuard())` lia `window.location` síncronamente e retornava `{ allowed: true }`, renderizando a interface completa da prévia em desacordo com o HTML do SSR e disparando **React #418** a cada carregamento/recarregamento.

### Correção Aplicada
- **`src/features/scheduler-preview/idb-preview/guard.ts`:**
  - Adicionado tipo explícito `RuntimePreviewGuardState` (`status: "checking"` | `status: "resolved"`) e os snapshots cacheados/estáveis para `useSyncExternalStore`: `getServerRuntimeIdbPreviewGuardSnapshot`, `getClientRuntimeIdbPreviewGuardSnapshot` e `subscribeRuntimeIdbPreviewGuard`.
  - Quando a flag de build está ausente/desativada, tanto o SSR quanto o cliente falham fechado imediatamente (`status: "resolved"`, `reason: "build-flag-disabled"`).
  - Quando a flag de build está ativa (`NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`), o SSR e a primeira passagem de hidratação no cliente renderizam identicamente o estado neutro `status: "checking"` (`"Verificando origem local..."`, sem `"Prévia Isolada Bloqueada"`, sem controles da prévia e sem abrir/ler/gravar IndexedDB ou `localStorage`).
  - Somente após o commit da hidratação o React avalia `getClientRuntimeIdbPreviewGuardSnapshot()` contra `window.location`, mantendo bloqueio fail-closed para host não-loopback, porta incorreta ou protocolo inválido, sem `suppressHydrationWarning`.
- **`src/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp.tsx`:**
  - Substituído `useState` do guard por `useSyncExternalStore`.
  - `loadingDb` derivado de `loadedOrigin !== resolvedOrigin` (evitando `setState` síncrono em `useEffect` e preservando indicador de carregamento fiel até a leitura do IndexedDB concluir).
  - Tela neutra `data-sc5-idb-guard="checking"` (`aria-busy="true"`) separada da tela fail-closed `data-sc5-idb-guard="blocked"`.

---

## 2. Defeito 2 — Confirmação Acessível Compartilhada Antes de Qualquer Limpeza/Reset

### Diagnóstico
- No desktop `1440×900`, o botão `Limpar prévia` da barra lateral (`SchedulerSidebar`) estava ligado diretamente a `handleClearDb()`, apagando dados acadêmicos e grade de horários do IndexedDB isolado em um único clique sem confirmação.
- O painel de backup (`IsolatedBackupPanel`) possuía um mini-controle inline separado que não nomeava explicitamente ambos os conjuntos (`dados acadêmicos` + `grade de horários`), não isolava o escopo da prévia local e não ancorava a revisão esperada no momento do consentimento.

### Correção Aplicada
- **Fluxo único compartilhado sem alterar a casca pública (`SchedulerSidebar.tsx` intocado):**
  - Tanto `Limpar prévia` (sidebar desktop) quanto `Limpar banco isolado` (`IsolatedBackupPanel.tsx`, desktop e mobile/compacto, `data-sc5-idb-clear-trigger="backup-panel"`) abrem o mesmo `DailyWorkConfirmDialog` (`@radix-ui/react-alert-dialog`, `role="alertdialog"`) em `IdbSchedulerPreviewApp.tsx`.
  - O diálogo nomeia explicitamente os **dados acadêmicos** (contagens de disciplinas, atividades, avaliações e sessões de estudo) e a **grade de horários** (contagem de compromissos), informando que a limpeza afeta **somente o IndexedDB isolado desta prévia local** na revisão ancorada e **não altera o StudyCore atual**.
  - Foco inicial seguro em `Cancelar` (`AlertDialog.Cancel`). Abrir o diálogo, acionar `Cancelar`, `Escape` ou fechar nunca muta dados nem revisão e restaura o foco para o gatilho original.
  - Confirmar (`Confirmar limpeza`) é protegido por guarda síncrona (`clearSubmittingRef`) para invocar `controller.clearWorkspace(consent.expectedRevision)` **uma única vez**, exibe feedback visível acessível (`[data-sc5-idb-clear-feedback="success"]` + `panelSuccess`) com um único anúncio educado (`role="status"`), restaura foco útil após fechamento (botão do painel de backup ou o novo botão `Carregar semana fictícia` da sidebar quando `Limpar prévia` é desmontado; nunca `document.body`) e mantém `0` acessos a `localStorage`.
  - **Proteção contra aba obsoleta (duas camadas):**
    1. A confirmação ancora `expectedRevision` na abertura; se outra aba avançar a revisão e o refresh chegar (`syncFromRecord`), o diálogo pendente é invalidado/fechado imediatamente com aviso visível (`[data-sc5-idb-clear-feedback="warning"]`) e anúncio acessível, sem chamar `clearWorkspace`.
    2. Se o usuário confirmar antes do refresh chegar, `clearWorkspace(consent.expectedRevision)` rejeita atomicamente na transação `readwrite` com `stale-revision`, preservando os dados mais recentes da outra aba e recarregando a revisão atual.
  - A confirmação explícita de sobrescrita antes de carregar a semana fictícia sobre dados importados (`Substituir dados importados pela semana fictícia?`) foi preservada e ancorada à revisão.

---

## 3. Escopo Exato de Arquivos Alterados

- `src/features/scheduler-preview/idb-preview/guard.ts`
- `src/features/scheduler-preview/idb-preview/IsolatedBackupPanel.tsx`
- `src/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp.tsx`
- `tests/unit/scheduler-idb-preview.test.ts` (+1 teste de unidade para snapshots determinísticos de hidratação)
- `tests/integration/scheduler-idb-preview-ui.test.tsx` (+6 testes de regressão: SSR→`hydrateRoot` habilitado sem #418, SSR→`hydrateRoot` desabilitado/porta errada fail-closed, confirmação compartilhada sidebar/painel + Cancel/Escape/Confirm único/foco, proteção de 2 abas obsoletas por submissão ancorada e invalidação por refresh, preservação do diálogo de sobrescrita de importados, e fluxo mobile/compacto)
- `docs/redesign/scheduler-5.0/slice-10a-local-startup-reset.md`
- `DEVELOPMENT_LOG.md`

---

## 4. Verificações Executadas nesta VM e Pendências para QA Independente

| Verificação | Resultado |
|---|---|
| Parse TypeScript/TSX (`prettier --parser typescript` nos 5 arquivos `.ts`/`.tsx` alterados) | **PASS (5/5)** |
| Harness Node `v22.23.5` (`verify-slice-10a-guard.mjs` sobre `guard.ts` real) | **PASS (9/9)** — SSR desabilitado, SSR habilitado neutro (`checking`), cliente loopback estável, `getServerSnapshot` ignorando `window.location` para `hydrateRoot`, porta errada, host remoto, protocolo inválido, flag desativada em loopback e `subscribe`. |
| Harness Node `v22.23.5` (`audit-backup-runtime.mjs` sobre `controller.ts` / `backup-recovery.ts`) | **PASS (21/21)** — export/clear/restore/reload 5.0, importação v1, rejeição de malformados/dangling, corridas de 2 abas e isolamento de `studycore:v1`. |
| Auditoria estática (`rg`) em `idb-preview/` e `app/scheduler-preview/local/` | **PASS** — `0` `suppressHydrationWarning`, `0` `localStorage`/`sessionStorage`, `0` `window.confirm`/`window.alert`, `0` `any`. |
| `npm run lint`, `npm run typecheck`, `npm run test` (Vitest + Zod real + jsdom), `npm run build` (Node 24) e reteste em Chromium real (`NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1` + porta dedicada, recarregamento com dados semeados, build padrão desabilitada e porta incorreta) | **NÃO EXECUTADO NESTA VM** — ambiente offline sem `node_modules/` (`Cannot find package 'zod'`) e Node `v22.23.5` (projeto exige `>=24.0.0`); pendentes para QA independente. |
