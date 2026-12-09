# StudyCore 5.0 — Slice 10B: Seção `Configurações` e Backups na Prévia Local Isolada (`/scheduler-preview/local`)

- **Data:** 2026-12-06
- **Branch local:** `redesign/5.0-local-settings-backup`
- **Base / parent exato:** `744f3d2baa1774b63746891e74160c4947beef24` (tree `41d4cce7d5e51904d4dc9ad4b42399571e8a5407` — Slice 10A r2)
- **Escopo aprovado por Tonim:** integrar a seção `Configurações` e os fluxos de backup/restauração **exclusivamente** na prévia persistente local protegida (`/scheduler-preview/local`), sem alterar o beta público (`/scheduler-preview`), produção, configuração Vercel, `guard.ts`, formato/schema de backup, motor IndexedDB (`controller.ts`, `driver.ts`, `hints.ts`), rotas/armazenamento legado (`studycore:v1`), fallback ou dependências.

---

## 1. O que foi implementado

1. **Navegação local dedicada `Planejar` ↔ `Configurações` (desktop e compacto/mobile):**
   - `src/features/scheduler-preview/idb-preview/LocalPreviewSidebar.tsx` (novo, exclusivo da prévia local — preserva `SchedulerSidebar.tsx` do beta público 100% intocado): mantém `<aside aria-label="Navegação e controles da prévia">`, adiciona `<nav aria-label="Seções da prévia local">` com `Planejar` (`data-sc5-idb-nav-section="plan"`) e `Configurações` (`data-sc5-idb-nav-section="settings"`, com marcador `1` quando há prévia de importação pendente), `aria-current="page"`, link de volta ao StudyCore atual (`/`), seletor de tema de sessão, controles opt-in de semana fictícia e rodapé de revisão do IndexedDB isolado.
   - `src/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp.tsx`: adiciona navegação compacta/mobile (`data-sc5-idb-compact-nav="plan"` e `"settings"` com `aria-current="page"` e marcador de importação pendente), cabeçalho sensível à seção com botão explícito `Voltar ao Planejar` (`data-sc5-idb-back-to-plan`) que devolve o foco ao contêiner `#sc5-idb-main`, fechamento automático da folha móvel do inspetor ao abrir `Configurações`, e renderização de `Planejar` **ou** `Configurações` sobre a **mesma fonte única de estado persistente e revisão do IndexedDB** (removendo o painel de backup duplicado abaixo da grade).
2. **Seção dedicada `Configurações` reutilizando os fluxos reais de backup:**
   - `src/features/scheduler-preview/idb-preview/LocalSettingsSection.tsx` (novo, `data-sc5-idb-section="settings"`): compõe diretamente `IsolatedBackupPanel` sem duplicar estado gravável, acompanhado por cartões secundários de cenário fictício opt-in (reutilizando `onLoadFixture`/`onResetFixture` com proteção de sobrescrita) e transparência sobre escopo e tema da sessão.
   - `src/features/scheduler-preview/idb-preview/IsolatedBackupPanel.tsx`: adiciona seletores determinísticos (`data-sc5-idb-export-trigger`, `data-sc5-idb-import-input`, `data-sc5-idb-import-trigger`) sem alterar contratos de validação, formato JSON ou fluxos de backup.
3. **Integridade de confirmação, proteção contra revisão obsoleta entre abas e foco:**
   - Exportação completa 5.0 lê o snapshot comprometido mais recente via `IdbPreviewController.exportConsistentBackup()` (incluindo edições reais já suportadas na grade, como mover `"Revisão de cálculo"` de `13:30–15:00` para `16:00–17:30`).
   - Importação completa 5.0 e legado `v1` (que substitui registros acadêmicos preservando a grade atual) passam obrigatoriamente por prévia não-mutante (`planBackupImport`, `0` gravações antes da confirmação) e rejeitam JSON malformado ou referências ausentes de disciplina com `0` gravações.
   - `pendingImportPlanRef` + `importSubmittingRef` em `IdbSchedulerPreviewApp.tsx` impedem submissão dupla e protegem confirmações obsoletas entre abas nas duas camadas: (a) submissão ancorada em `expectedRevision` rejeita via `stale-revision` no `IdbPreviewController`, limpando a prévia pendente e sincronizando a revisão mais nova; (b) refresh externo (ex.: foco da janela ou dica de outra aba) invalida a prévia pendente com aviso visível e `0` chamadas a `confirmBackupImport`.
   - Cancelar, confirmar ou invalidar a prévia de importação restaura o foco de forma segura para `[data-sc5-idb-import-trigger]` (com fallback para `#sc5-idb-main`), mantendo a região única `role="status"`/`aria-live="polite"`, confirmação compartilhada antes de limpeza (`DailyWorkConfirmDialog`) e `prefers-reduced-motion`.

---

## 2. Transparência: o que persiste hoje vs. o que permanece pendente

- **Persiste hoje em `/scheduler-preview/local` (IndexedDB isolado, sem tocar `studycore:v1`):**
  - Grade semanal/reagendamento em `Planejar` (incluindo mover `"Revisão de cálculo"` para `16:00–17:30` e `Desfazer movimentação`).
  - Exportação e restauração de backup completo `5.0` (registros acadêmicos + grade de horários) e importação de backup legado `v1` preservando a grade atual, com confirmação explícita, proteção contra revisões obsoletas e limpeza confirmada.
- **Permanece pendente para fatias futuras (não simulado como persistente):**
  - Telas persistentes de edição CRUD para `Disciplinas`, `Atividades`, `Avaliações`, `Estudos` e `Desempenho` na experiência 5.0.
  - Persistência da preferência de tema visual (`Claro` / `Escuro` / `OLED`), que permanece apenas na sessão atual da aba e fora do schema/backup JSON nesta fatia.

---

## 3. Testes adicionados e preservados

Arquivo alterado: `tests/integration/scheduler-idb-preview-ui.test.tsx` (todos os testes anteriores preservados sem enfraquecimento; apenas os 2 testes de limpeza compartilhada via painel de backup navegam antes para `Configurações`, e os 2 testes de guarda bloqueada/porta errada ganharam asserções extras confirmando ausência dos controles de `Configurações`):

1. **Navegação desktop e compacta `Planejar` ↔ `Configurações` e retorno sem perda de dados:** verifica `aria-current="page"`, `[data-sc5-idb-section="settings"]`, revisão `#2`, aviso honesto de pendências, retorno por `Voltar ao Planejar` (`[data-sc5-idb-back-to-plan]`) com preservação da movimentação `16:00–17:30` / barra de `Desfazer` e foco em `#sc5-idb-main`, e ciclo equivalente na barra compacta (`mockMatchMedia(false)`).
2. **Ciclo completo UI Editar → Exportar 5.0 → Limpar (confirmado) → Importar 5.0 (prévia + confirmar) → Recarregar:** verifica que a movimentação real de `"Revisão de cálculo"` (`960..1050` / `16:00–17:30`) aparece no JSON exportado (`backupFormatVersion: 5`, `5` disciplinas + `11` compromissos), exige prévia com `0` gravações antes de confirmar, restaura foco para `[data-sc5-idb-import-trigger]`, sobrevive ao recarregamento (`revisão #4`, `16:00–17:30`, sem conflito `14:00–15:00`) e faz `0` acessos a `localStorage`.
3. **Backup legado `v1` preservando a grade editada + rejeição de referências ausentes:** confirma substituição acadêmica (`6 disciplinas`) mantendo `study-revisao-calculo-wed` em `16:00–17:30` (`11 compromissos`), e rejeição de `v1` com referências ausentes (`createEmptyAcademicEnvelope()`) com aviso visível, sem botão de confirmação e `0` gravações.
4. **JSON malformado + cancelamento de prévia válida sem gravações:** confirma `role="alert"`, `0` commits, cancelamento limpando a prévia com `0` chamadas a `confirmBackupImport` e retorno de foco para `[data-sc5-idb-import-trigger]`.
5. **Confirmação obsoleta entre 2 abas em `Configurações`:** cobre submissão ancorada em revisão antiga (`stale-revision` preservando a revisão `#2` da Aba B) e invalidação por evento `focus` quando a Aba B avança para `#3` (`0` chamadas a `confirmBackupImport`).

---

## 4. Verificações executadas nesta VM vs. pendentes para QA externo (Node 24)

### Executado nesta VM (Node `v22.23.5`, offline, sem `node_modules/`)
- `prettier --parser typescript` (validação sintática/AST): **5/5 arquivos OK** (`IdbSchedulerPreviewApp.tsx`, `IsolatedBackupPanel.tsx`, `LocalPreviewSidebar.tsx`, `LocalSettingsSection.tsx`, `scheduler-idb-preview-ui.test.tsx`).
- Auditoria estática: `0` imports não utilizados (113/113 usados), `0` `any`, `0` `suppressHydrationWarning`, `0` `localStorage`/`sessionStorage`/`window.confirm`/`window.alert`, `0` leituras/escritas de `.current` durante o render, exatamente `1` região `role="status"`/`aria-live="polite"`, `0` alterações fora de `src/features/scheduler-preview/idb-preview/`, `tests/integration/scheduler-idb-preview-ui.test.tsx` e documentação.
- Harnesses Node 22 `--experimental-strip-types`: `verify-slice-10a-guard.mjs` (**9/9 PASS**) e `audit-backup-runtime.mjs` (**21/21 PASS**, cobrindo export/import 5.0 com bloco movido, legado `v1` preservando grade, referências ausentes, 7 payloads malformados, cancelamento sem escrita e corrida de 2 abas).
- `git diff --check`: **0 avisos**.

### Não executado nesta VM (pendente para QA independente em Node 24 + Chromium)
- `npm run lint` (ESLint 9 / `eslint-config-next`)
- `npm run typecheck` (TypeScript strict)
- `npm run test` (suíte completa Vitest/jsdom + Zod real — esperado `164/164`, preservando os `159` existentes + `5` novos)
- `npm run build` (build padrão desabilitado e build com `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`)
- Reteste real em Chromium (desktop e viewport compacto, temas claro/escuro/OLED, movimento reduzido, export/import real por arquivo e recarregamento em porta loopback dedicada, além de guarda bloqueada/porta errada).

---

## 5. Riscos e limitações conhecidos

- **Validação completa de TypeScript/ESLint/Vitest/Next.js depende de ambiente Node 24 com `node_modules/`:** esta VM offline não possui `node_modules/` nem Chromium, portanto a confirmação final de compilação, tipos e geometria real cabe ao QA independente antes de qualquer merge.
- **Tema continua restrito à sessão:** alternar o tema em `Configurações` ou na barra lateral não altera o IndexedDB nem o JSON exportado, conforme restrição de não alterar o schema/formato nesta fatia; isto está sinalizado explicitamente na interface.
- **Edição de módulos acadêmicos na 5.0 permanece fora do escopo:** dados acadêmicos no backup podem ser inspecionados via contagem, exportados e restaurados (`v1` ou `5.0`), mas a edição interativa de disciplinas/atividades/avaliações/sessões na interface 5.0 depende de fatias futuras.

---

## 6. Estabilização pós-QA (r2, 2026-12-06, sobre `e937cbf2`)

- **Achados do QA independente em Node `24.22.3`:** `lint`, `typecheck` e ambos os `build` (padrão e com flag) passaram; Vitest completo fechou `162/164` com falhas de foco em `tests/integration/scheduler-idb-preview-ui.test.tsx` (linha `957`: confirmação de limpeza `390×844` deixando foco em `<main>` em vez de `Limpar banco isolado`; linha `1336`: confirmação de restauração `5.0` deixando foco em `<main>` em vez de `[data-sc5-idb-import-trigger]`; e falha intermitente na linha `649` após limpeza pela sidebar com foco em `body`), enquanto no Chromium os gatilhos exatos recuperaram foco.
- **Diagnóstico de causa raiz (defeito real de orquestração de foco em `IdbSchedulerPreviewApp.tsx`, não restrito ao jsdom):**
  1. `handleConfirmClearDb` e `handleConfirmImportPlan` chamavam `setBusy(true)` (desabilitando `backupClearBtn` e `[data-sc5-idb-import-trigger]`), fechavam o `AlertDialog` enquanto `busy === true`, e após o `await` agendavam `window.requestAnimationFrame(...)` **antes** de o React efetivar `setBusy(false)` e o novo snapshot no DOM.
  2. Quando o `rAF` (ou `onCloseAutoFocus`) executava antes do commit de `busy === false` e `fixtureLoaded === false`: (a) em `390×844` e na restauração `5.0`, `isVisibleConnectedTarget` rejeitava o botão ainda `disabled` e caía permanentemente para `<main>`; (b) na limpeza pela sidebar desktop, o foco ainda atingia `sidebarClearBtn` prestes a desmontar, fazendo `document.activeElement` cair para `document.body` logo no commit seguinte; (c) o fallback de limpeza também não filtrava o `<aside>` oculto por CSS em viewports compactos (`!isDesktop`).
- **Correção mínima aplicada (exclusivamente em `IdbSchedulerPreviewApp.tsx`, zero mudanças em componentes compartilhados, formato, persistência, guard ou cópia):**
  - Substituídos os `requestAnimationFrame` imperativos dos fluxos de limpeza, importação/cancelamento, invalidação obsoleta e retorno de seção por intenções sequenciadas (`PendingFocusIntent` + `scheduleFocusIntent`) executadas em um único `useEffect` pós-commit que aguarda `busy === false && clearConsent === null` (sem `setState` no efeito e sem leitura/escrita de `.current` no render), executando cada intenção uma única vez (`handledFocusIntentSeqRef`).
  - `DailyWorkConfirmDialog` `onOpenChange(false)` (quando `!clearSubmittingRef.current`) e erro/invalidação de limpeza também agendam `clear-return` determinístico; `resolveClearReturnFocusTarget` restringe o fallback da barra lateral a `isDesktop` e `isVisibleConnectedTarget` verifica `element.closest("[hidden]")`.
- **Asserções reforçadas e novo teste de regressão em `tests/integration/scheduler-idb-preview-ui.test.tsx` (`165` testes esperados; zero relaxamento, zero mock de `focus()`/`activeElement`, zero sleeps arbitrários):**
  - Teste 6 (cancelar e confirmar limpeza pela sidebar): mantidas todas as asserções e adicionadas verificações de `isConnected`/`disabled === false` no cancelamento da sidebar e de foco exato no novo botão `Carregar semana fictícia` da sidebar após confirmação.
  - Teste 9 (`390×844`): mantida integralmente a asserção de `backupClearBtn.disabled === false` e `document.activeElement === backupClearBtn`.
  - Testes 10B-2, 10B-3 e 10B-5: mantida a asserção de gatilho exato `[data-sc5-idb-import-trigger]` na restauração `5.0` (com `disabled === false`) e estendida também à importação legado `v1` e à rejeição `stale-revision`.
  - Novo Teste 10B-6: usa gates determinísticos por `Promise` diferida em `clearWorkspace` e `confirmBackupImport` (com `390×844`) provando que, mesmo quando `busy === true` e o fechamento do `AlertDialog` efetivam **antes** de a transação resolver, o foco final converge deterministicamente para `backupClearBtn` e `[data-sc5-idb-import-trigger]` com exatamente `1` gravação por confirmação e `0` gravações antes de confirmar.
