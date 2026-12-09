# StudyCore 5.0 — Slice 13: Candidato Isolado de Release para Revisão Pessoal

**Data:** 2026-12-07
**Branch local:** `redesign/5.0-persistent-daily-work`
**Commit base verificado (Slice 12 r2):** `840b2ff5f5211ab3b4e8b6da4ca4c144f18c06dd` (tree `0cf7dd7e66382c2afbb71e5070b11a6fb2e1a821`)
**Referência `origin/main` verificada em modo somente leitura:** `ce007a498d7f32d59e37dd152011109aff7b9d69` (merge-base `633d36648044204e304b7a199df27f8a1c6ac406`)
**Escopo:** etapa delimitada exclusivamente para revisão pessoal isolada de Tonim em build local dedicada. **Não é release público de produção**; nenhum push, PR, tag, deploy ou alteração de configuração na Vercel foi executado.

---

## 1. Objetivo e Fronteira de Isolamento

Em uma **build isolada habilitada explicitamente**, a rota `/` passa a abrir o aplicativo persistente real do **StudyCore 5.0** (`IdbSchedulerPreviewApp`, em IndexedDB) tanto para usuários novos quanto recorrentes — sem carregar a demonstração em memória, sem gerar registros fictícios automaticamente e sem migrar `studycore:v1` automaticamente.

Simultaneamente:

- A **build padrão / produção pública permanece inalterada**: `/` continua abrindo o StudyCore legado (`<DashboardView />` dentro de `<StudyCoreProvider><AppShell>`), com zero impacto sobre `src/lib/*`, `src/state/*`, `src/types/*`, `src/features/dashboard/*`, `package.json`, `vercel.json`, `README.md` ou `docs/evidence/*`.
- Uma entrada explícita na mesma origem **`/legado`** (`src/app/legado/page.tsx`) expõe o StudyCore legado completo (`<DashboardView />`), preservando intactas todas as 7 rotas legadas profundas (`/calendario`, `/disciplinas`, `/atividades`, `/avaliacoes`, `/estudos`, `/desempenho`, `/configuracoes`).
- Quando `/` está configurada para o candidato isolado 5.0, o link de retorno/rollback da transferência guiada (`[data-sc5-guided-rollback-reopen-legacy]`), os links de saída da barra lateral/compacta/tela bloqueada do 5.0 e a navegação interna legada (`Hoje`, marca na barra lateral e `CommandPalette`) apontam explicitamente para `/legado` (em vez de `/`).
- A rota **`/scheduler-preview`** (demonstração em memória opt-in com `"Carregar semana fictícia"` e cenário de conflito para avaliação acadêmica) permanece 100% inalterada.
- A guarda existente (`evaluateIdbPreviewGuard` — somente origem loopback `127.0.0.1` / `localhost` / `[::1]` + porta dedicada) **não foi relaxada** em nenhuma rota.

---

## 2. Matriz de Configuração, Rotas e Falha Segura (Fail-Closed)

A ativação do candidato isolado na rota `/` exige **todas as três** variáveis públicas de build simultaneamente (`evaluateReleaseCandidateConfig` em `src/features/scheduler-preview/idb-preview/guard.ts`):

1. `NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1`
2. `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1`
3. `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=<inteiro válido entre 1 e 65535>` (ex.: `3050`)

Qualquer valor fora de `""` / `"0"` / `"1"`, ou ativação parcial sem `IDB_PREVIEW=1` ou sem porta numérica dedicada válida, falha de forma fechada (`ReleaseCandidateConfigErrorView`) em `/` sem tocar em `IndexedDB` nem em `localStorage`, mantendo `/legado` acessível.

| Modo de build / acesso | `/` | `/legado` e rotas legadas (`/disciplinas`, etc.) | `/scheduler-preview/local` | `/scheduler-preview` |
| --- | --- | --- | --- | --- |
| **Build padrão** (`RELEASE_CANDIDATE` ausente ou `0`) | StudyCore legado (`DashboardView`, `StudyCoreProvider`) | StudyCore legado (`Hoje` aponta para `/`) | Bloqueada (se `IDB_PREVIEW!=1`) ou prévia local (se `IDB_PREVIEW=1` em loopback) | Demo em memória inalterada |
| **Candidato isolado válido** (`RELEASE_CANDIDATE=1`, `IDB_PREVIEW=1`, `PORT=3050`) em `http://127.0.0.1:3050` | StudyCore 5.0 persistente real (`routeMode="release-candidate-root"`, `legacyHomeHref="/legado"`, inicia vazio se sem dados) | StudyCore legado (`Hoje`, marca e `CommandPalette` apontam para `/legado`; 7 deep links intactos) | StudyCore 5.0 persistente real (`legacyHomeHref="/legado"`) | Demo em memória inalterada |
| **Candidato isolado válido** aberto em **porta errada** (ex.: `:3000`) ou **host não-loopback** (ex.: domínio público) | **Bloqueado (fail-closed)** por `evaluateIdbPreviewGuard` (`port-mismatch` / `non-loopback-origin`); zero acesso a storage; link para `/legado` | StudyCore legado (`Hoje` -> `/legado`) | **Bloqueado (fail-closed)** pela mesma guarda | Demo em memória inalterada |
| **Candidato mal configurado** (ex.: `RELEASE_CANDIDATE=1` sem `IDB_PREVIEW=1` ou sem porta válida, ou `RELEASE_CANDIDATE=true`) | **Bloqueado (fail-closed)** por `ReleaseCandidateConfigErrorView` (`data-sc5-rc-guard="invalid-config"`); zero acesso a storage; link para `/legado` | StudyCore legado (`Hoje` -> `/legado`) | Bloqueada conforme `evaluateIdbPreviewGuard` | Demo em memória inalterada |

---

## 3. Arquivos Alterados / Criados nesta Fatia

- `src/features/scheduler-preview/idb-preview/guard.ts`: adicionados `RELEASE_CANDIDATE_ROOT_ENV_FLAG`, `LEGACY_EXPLICIT_ENTRY_HREF`, `evaluateReleaseCandidateConfig`, `getBuildReleaseCandidateConfig`, `getLegacyHomeHref` e `isRootDetachedForCandidate`, preservando intacta `evaluateIdbPreviewGuard`.
- `src/features/scheduler-preview/idb-preview/ReleaseCandidateConfigErrorView.tsx` *(novo)*: tela pt-BR fail-closed para configuração inválida/parcial em `/`, com zero acesso a `IndexedDB`/`localStorage` e link `<Link href="/legado" data-sc5-rc-legacy-fallback>`.
- `src/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp.tsx`, `LocalPreviewSidebar.tsx`, `LocalGuidedTransferPanel.tsx`: suporte a `legacyHomeHref?: "/" | "/legado"` e `routeMode?: "local-preview" | "release-candidate-root"`, roteando saída da barra lateral, barra compacta, tela bloqueada e cartão de rollback guiado para `/legado` quando `/` é o candidato 5.0 (e mantendo `/` na build padrão).
- `src/app/page.tsx`: seleciona `<DashboardView />` (build padrão), `<IdbSchedulerPreviewApp routeMode="release-candidate-root" legacyHomeHref="/legado" />` (candidato isolado válido) ou `<ReleaseCandidateConfigErrorView />` (configuração inválida).
- `src/app/legado/page.tsx` *(novo)*: entrada explícita na mesma origem para o StudyCore legado (`<DashboardView />`).
- `src/app/scheduler-preview/local/page.tsx`: repassa `legacyHomeHref={getLegacyHomeHref()}` ao componente 5.0.
- `src/components/layout/RootShellGate.tsx`: desanexa `pathname === "/"` do `<StudyCoreProvider><AppShell>` **somente** quando `isRootDetachedForCandidate()` é `true`, mantendo `/legado`, todos os deep links legados e a build padrão intactos.
- `src/components/layout/navigation.ts`, `Sidebar.tsx`, `MobileNavDrawer.tsx`, `CommandPalette.tsx`: adicionados `getLegacyNavItems()`, `getLegacyNavGroups()` e `isLegacyNavItemActive()` para alternar `Hoje` entre `/` (build padrão) e `/legado` (build candidata) preservando todas as 7 rotas profundas.
- `tests/unit/scheduler-idb-preview.test.ts` (`+2` testes, `18 → 20` `it(...)`): matriz completa de `evaluateReleaseCandidateConfig`, manutenção da guarda loopback/porta e alternância de navegação legada `/legado` vs `/`.
- `tests/integration/scheduler-idb-preview-ui.test.tsx` (`+2` testes, `38 → 40` `it(...)`; `206` testes totais esperados no Vitest): inicialização vazia em `routeMode="release-candidate-root"` sem leitura/gravação de `localStorage`, links sidebar/rollback/bloqueado em `/legado`, e renderização fail-closed de `ReleaseCandidateConfigErrorView` sem tocar em storage.

---

## 4. Comandos Reprodutíveis para Revisão Pessoal e QA Independente (Node 24 + Chromium)

### 4.1. Verificações estáticas e suíte automatizada (Node 24)

```bash
npm run lint
npm run typecheck
npm run test
```

- Resultado esperado em `npm run test`: **206/206** testes passando (`+4` em relação aos `202` do Slice 12 r2).

### 4.2. Build padrão (deve manter `/` no StudyCore legado inalterado)

```bash
rm -rf .next
npm run build
npx next start -H 127.0.0.1 -p 3050
```

- Conferir em `http://127.0.0.1:3050/`: StudyCore legado normal (`Hoje` -> `/`).
- Conferir em `http://127.0.0.1:3050/scheduler-preview/local`: bloqueado (`build-flag-disabled`).

### 4.3. Build do candidato isolado 5.0 (somente loopback + porta dedicada)

```bash
rm -rf .next
NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1 \
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1 \
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=3050 \
npm run build

NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1 \
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1 \
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=3050 \
npx next start -H 127.0.0.1 -p 3050
```

- Testar porta errada na mesma build (deve bloquear em `/` com `port-mismatch`):

```bash
NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1 \
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1 \
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT=3050 \
npx next start -H 127.0.0.1 -p 3051
```

### 4.4. Build com configuração inválida/parcial (deve falhar fechada)

```bash
rm -rf .next
NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE=1 \
NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW=1 \
npm run build

npx next start -H 127.0.0.1 -p 3050
```

- Conferir em `http://127.0.0.1:3050/`: tela `Candidato Isolado Bloqueado` (`data-sc5-rc-guard="invalid-config"`, `data-sc5-rc-reason="missing-or-invalid-dedicated-port"`), zero acesso a `localStorage`/`IndexedDB`, link funcional para `/legado`.

### 4.5. Matriz Chromium + `axe` recomendada para QA independente

- Viewports: `1440×900` (desktop), `390×400` (compacto/celular) e `320×568` (mobile estreito).
- Temas no 5.0: `Claro`, `Escuro`, `OLED`.
- Rotas a inspecionar: `/`, `/legado`, `/disciplinas`, `/scheduler-preview/local` e `/scheduler-preview`.

---

## 5. Roteiro Conciso de Revisão para Tonim (Critérios de Aprovação)

Use **perfis limpos/isolados de navegador** e **apenas dados fictícios** durante a revisão:

1. **Usuário novo no candidato (`http://127.0.0.1:3050/`):**
   - **Critério:** `/` abre o StudyCore 5.0 persistente vazio (`revisão #0`), **sem** carregar a semana fictícia, **sem** migrar nada automaticamente e **sem** criar `studycore:v1`.
   - Crie 1 disciplina, 1 atividade, 1 avaliação, 1 sessão de estudo e 1 bloco na agenda; recarregue (`F5`) e confirme que todos permanecem gravados em `IndexedDB` e visíveis no `Dashboard`, `Calendário` e `Desempenho`.
2. **Coexistência com legado e transferência guiada (`http://127.0.0.1:3050/legado` ↔ `/`):**
   - Em um perfil limpo, abra `/legado`, crie dados fictícios legados (ou carregue demonstração do legado em `/configuracoes`) e confirme que `studycore:v1` existe.
   - Abra `/`: confirme que o 5.0 continua vazio (`revisão #0`) sem cópia automática.
   - Vá em `Configurações` -> `Transferência guiada` -> clique em verificar/inspecionar, confira as contagens, baixe o backup JSON legado pré-cópia e confirme a cópia única.
   - Edite um registro no 5.0 e recarregue `/`: confirme que a edição pós-cópia sobrevive.
   - Clique em **`Reabrir StudyCore legado (/legado)`** (`[data-sc5-guided-rollback-reopen-legacy]`): confirme que `/legado` abre os dados legados originais intactos, que `Hoje` e a marca levam a `/legado` e que `/disciplinas`, `/atividades`, `/avaliacoes`, `/calendario`, `/estudos`, `/desempenho` e `/configuracoes` continuam funcionando.
   - Faça uma edição no legado e volte a `/`: confirme o aviso de divergência sem sobrescrita silenciosa e teste o backup/restauração completo 5.0 em `Configurações`.
3. **Alternância segura entre build padrão e build candidata na mesma origem (`http://127.0.0.1:3050`):**
   - Pare o servidor da build candidata, execute a **build padrão** na mesma porta `3050` e abra `/`: confirme que o legado exibe seus dados em `studycore:v1` intactos.
   - Volte para a **build candidata** na mesma porta `3050` e abra `/`: confirme que os dados do 5.0 em `IndexedDB` continuam intactos (nenhuma das duas stores foi perdida).
4. **Demonstração acadêmica em memória (`/scheduler-preview`):**
   - Em um perfil novo, abra `http://127.0.0.1:3050/scheduler-preview`, acione explicitamente **`Carregar semana fictícia`** e confirme o conflito e o funcionamento inalterado da demonstração em memória.

---

## 6. Divergência de `origin/main` e Plano de Integração Futuro (Somente Leitura)

`git fetch` somente leitura confirmou `refs/remotes/origin/main` em **`ce007a498d7f32d59e37dd152011109aff7b9d69`**, com `merge-base` em `633d36648044204e304b7a199df27f8a1c6ac406` e 3 commits à frente na `main`:

1. `389dff7` — `fix(scheduler-preview): preserve calendar reading position across layouts` (conteúdo funcional de Slice 09B já presente nesta branch via `44b7db07`, com possível conflito trivial de histórico ao mesclar).
2. `92dfaf3` — `docs: prepare StudyCore 5.0 beta academic handoff` (atualiza `README.md`, `docs/HISTORICO.md`, `docs/UI_REVAMP_PLAN.md`, `DEVELOPMENT_LOG.md`, adiciona `docs/evidence/5.0/{agenda-mobile,desempenho-desktop,planejar-desktop}.png` e remove duplicatas em `docs/evidence/before/`).
3. `ce007a4` — `docs: sharpen StudyCore academic presentation` (refina `README.md`).

**Decisão preservada nesta fatia:** o commit local do candidato permanece estritamente incremental sobre `840b2ff5f5211ab3b4e8b6da4ca4c144f18c06dd`, **sem tocar** em `README.md`, `docs/HISTORICO.md`, `docs/UI_REVAMP_PLAN.md` nem `docs/evidence/`. Quando Tonim autorizar uma futura integração com `main`:

- Preservar integralmente `README.md`, `docs/HISTORICO.md`, `docs/UI_REVAMP_PLAN.md` e `docs/evidence/5.0/*.png` de `origin/main` (`ce007a498d7f32d59e37dd152011109aff7b9d69`);
- Mesclar `DEVELOPMENT_LOG.md` em ordem cronológica preservando as entradas de `origin/main` e das fatias `10A–13`;
- Resolver eventual conflito em `SchedulerPreviewApp.tsx` / `WeekClockGrid.tsx` / `calendarContinuity.ts` preservando a base já validada (zero regressão em `/scheduler-preview`).

---

## 7. Verificações Executadas nesta VM e Bloqueios Honestos

Ambiente desta VM: **Linux, Node `v22.23.5`, offline, sem `node_modules/` e sem Chromium/Playwright**.

- **Executado e aprovado nesta VM:**
  - `prettier --parser typescript` nos **15/15** arquivos `.ts`/`.tsx` modificados/criados: `PASS`.
  - Auditoria estática: `0` imports não utilizados, `0` `<a href="/">` ou `<a href="/legado">` brutos (todos os links internos usam `next/link`), `0` `any` explícito, `0` violações de `prefer-const` nas linhas novas, `0` alterações em arquivos protegidos, contagem exata de testes (`20` unit + `40` integration `it(...)` = `206` testes Vitest esperados) e `git diff --check` limpo.
  - **8 harnesses runtime Node 22 executados com 100% de aprovação:**
    - `verify-slice-10a-guard.mjs`: `9/9 PASS`
    - `audit-backup-runtime.mjs`: `21/21 PASS`
    - `verify-slice-11a-controller.mjs`: `23/23 PASS`
    - `verify-slice-11b-assessments.mjs`: `12/12 PASS`
    - `verify-slice-11c-study-performance.mjs`: `10/10 PASS`
    - `verify-slice-11d-dashboard-calendar.mjs`: `7/7 PASS`
    - `verify-slice-12-guided-transfer.mjs`: `8/8 PASS`
    - `verify-slice-13-release-candidate.mjs`: `9/9 PASS`
- **Não executado nesta VM (pendente para QA independente em Node 24 + Chromium):**
  - `npm run lint`, `npm run typecheck`, `npm run test` (`206` testes Vitest + jsdom + Zod real), `npm run build` (padrão, candidato válido e candidato inválido), navegação real em Chromium entre `/`, `/legado`, deep links legados, `/scheduler-preview/local` e `/scheduler-preview`, e varreduras `axe`.

---

## 8. Limitações Conhecidas e Riscos / Plano de Rollback

### Limitações conhecidas

- **Verificação manual com leitor de tela (NVDA / JAWS / VoiceOver) continua pendente** e deve ser executada antes de qualquer decisão de promoção pública.
- **Interrupção real de transação `IndexedDB` no navegador** (abort/quota real durante commit no Chromium) não foi reproduzida ao vivo em navegador (coberta apenas por testes unitários e harness com driver transacional em memória).
- **Sem atomicidade entre `localStorage` e `IndexedDB` nem compartilhamento entre origens/portas distintas:** dados legados (`studycore:v1`) e dados 5.0 (`IndexedDB`) coexistem apenas na mesma origem e não compartilham transações entre si.
- **Ativação pública continua intencionalmente bloqueada:** a guarda `evaluateIdbPreviewGuard` bloqueia qualquer host não-loopback mesmo com as 3 variáveis de build ativadas; uma eventual publicação pública futura exigirá autorização explícita de Tonim e uma etapa separada de decisão de guarda.

### Instruções de Rollback (Produção e Dados do Navegador)

1. **Produção pública atual (inalterada nesta fatia):** GitHub `main` e Vercel produção permanecem no commit `ce007a498d7f32d59e37dd152011109aff7b9d69`, deployment de rollback confirmado na Vercel: **`dpl_7xdpXo41sriHN2JyHZ3vyj9omDRN`**.
2. **Rollback na Vercel (caso uma promoção futura autorizada precise ser revertida):** promova imediatamente o deployment **`dpl_7xdpXo41sriHN2JyHZ3vyj9omDRN`** na Vercel (ou reimplante a build padrão sem `NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE`). Isso restaura `/` imediatamente para o StudyCore legado.
3. **AVISO CRÍTICO sobre dados no navegador:** **um rollback de deploy na Vercel NUNCA restaura, reverte nem sincroniza o armazenamento local do navegador (`localStorage` `studycore:v1` ou `IndexedDB`).**
   - Alterações feitas apenas no 5.0 (em `IndexedDB`) não aparecem automaticamente no legado após um rollback de código;
   - Para proteger contra perda de dados em qualquer ensaio ou transição futura, **exporte sempre o backup JSON legado (`studycore:v1`) e o backup JSON completo 5.0** antes de trocar de versão ou limpar dados do navegador.

---

## 9. Reparo Pontual Pós-QA (r2) — Fronteira de Leitura Inicial de Tema (`public/theme-init.js`)

- **Base verificada:** `86e91dd787df084fcb6f6c90ff687daf340d7d23` (tree `f1a9b91e3f87e42df279e4d8d27760c3c64e15a6`).
- **Achado real do QA independente (Node 24 + Chromium):** `206/206` testes, `lint` sem erros, `typecheck`, os três builds (padrão/válido/inválido), transfer mesma-origem, `/legado`, alternância de builds, `/scheduler-preview` e `axe` passaram; porém a instrumentação desde o primeiro script do documento detectou uma leitura não solicitada `Storage.getItem("studycore:v1")` em `public/theme-init.js:12:35` tanto em `/` mal configurado quanto em `/` válido na porta errada (sem gravações nem chamadas a `IndexedDB`), porque `src/app/layout.tsx` carrega `/theme-init.js` em `beforeInteractive` e o script só ignorava `/scheduler-preview*`.
- **Correção cirúrgica aplicada (pré-hidratação, sem novas preferências/schema nem `dangerouslySetInnerHTML`):**
  - `src/features/scheduler-preview/idb-preview/guard.ts`: exportada constante `ROOT_DETACHED_HTML_ATTR = "data-sc5-root-detached"`.
  - `src/app/layout.tsx`: consulta `isRootDetachedForCandidate()` em build-time e emite `data-sc5-root-detached="1"` em `<html>` apenas quando `/` está desanexada para o candidato isolado (configuração válida **ou** inválida), mantendo o HTML da build padrão inalterado.
  - `public/theme-init.js`: verifica `root.getAttribute("data-sc5-root-detached") === "1"` junto com `pathname === "/" || pathname === ""` **antes** de chamar `window.localStorage.getItem("studycore:v1")`, preservando intactos o primeiro *paint* com tema salvo/sistema em `/` padrão, `/legado` e todos os 7 deep links legados, bem como o isolamento das duas rotas `/scheduler-preview*`.
  - `tests/integration/theme-bootstrap-boundary.test.tsx` *(novo, 4 testes; `210` testes Vitest esperados)*: executa o script real `public/theme-init.js` via `node:vm` sobre o `<html>` real emitido por `RootLayout` + `RootShellGate` + `StudyCoreProvider`/`ThemeEffect` + `IdbSchedulerPreviewApp` + `HomePage`, cobrindo build padrão (tema escuro salvo e fallback do sistema em `/`, `/legado`, 7 deep links e isolamento de `/scheduler-preview*`), candidato habilitado em `/` vazio e com `studycore:v1` escuro semeado antes do consentimento (zero leituras), navegação cliente `candidato / -> /legado` (tema escuro + dados legados aparecem) e retorno `/legado -> candidato /` (sem reler antes do consentimento), candidato inválido e porta errada (zero leituras de `studycore:v1` e zero chamadas a `indexedDB.open`) e preservação da inspeção guiada explícita + divergência pós-recibo.
- **Verificações executadas nesta VM (Node `v22.23.5`, offline, sem `node_modules/` nem Chromium):** `node --check public/theme-init.js`, `prettier` (`babel` + `typescript` em todos os arquivos tocados), auditoria estática (`0` problemas, ordem da guarda antes de `localStorage.getItem`, `4` testes novos), `git diff --check` limpo e **9 harnesses Node 22 aprovados** (incluindo `verify-slice-13-r2-theme-bootstrap.mjs` `8/8 PASS` executando `public/theme-init.js` real via `node:vm`).
- **Pendências para reteste independente em Node 24 + Chromium:** `npm run lint`, `npm run typecheck`, `npm run test` (`210/210`), builds padrão/válido/inválido e instrumentação real desde o primeiro script no Chromium em recarga dura e navegação cliente (`/` candidato vazio/semeado antes do consentimento, `/` inválido, `/` porta errada, `/` -> `/legado` -> `/`, `/legado` e deep links com tema escuro salvo, e `/scheduler-preview*`).
