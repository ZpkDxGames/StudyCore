# StudyCore 5.0 — Nota de Revisão de UI/UX (`redesign/5.0-ui-review`)

- **Data:** 2026-12-05
- **Branch local:** `redesign/5.0-ui-review`
- **Ancestralidade verificada:**
  - Base GitHub `origin/redesign/5.0-beta`: `de9fec9e52e158cad994520dec0c9a55fc8fc46f` (árvore `94978568128fc83cb61d8a392d3e79eb0fb4211a`)
  - Reparo de build/foco móvel (`redesign/5.0-beta-idb-focus-fix`): `b69f238353b23a2a8434ac0c1e4dad8419ebdd02`
- **Status:** Implementado localmente para inspeção do coordenador, build/QA em nuvem e geração de link **Vercel Preview** antes da aprovação explícita de Tonim. Nenhum push, PR, deploy ou promoção foi executado por este agente.

---

## 1. Escopo e garantias preservadas

- **Rota hospedada de revisão:** permanece em `/scheduler-preview` (estado 100% em memória, opt-in, rotulada explicitamente como `Demonstração fictícia · em memória`, com zero leitura ou gravação em `localStorage`).
- **Isolamento da prévia IndexedDB (`/scheduler-preview/local`):** `guard.ts`, `IdbSchedulerPreviewApp.tsx`, configurações da Vercel e flag `NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW` não foram alterados; a rota persistente continua fechada por padrão em URLs hospedadas e builds padrão.
- **Arranjo aprovado mantido:**
  - Desktop (`>=1024px`): grade semanal completa de 7 dias (`WeekClockGrid`) com eixo temporal nítido e inspetor lateral persistente (`ConflictInspectorContent`).
  - Telefone (`<1024px`): visão focada no dia (`WeekFocusView`) com faixa compacta da semana e folha acessível (`MobileInspectorSheet`).
- **Arquivos protegidos intactos:** zero alterações em `MobileInspectorSheet.tsx`, `src/state/`, `src/lib/domain/`, `src/lib/storage/`, `src/lib/validation/`, `src/types/`, rotas legadas (`/`, `/materias`, `/horarios`, `/avaliacoes`, `/tarefas`, `/notas`, `/simulador`, `/configuracoes`), CSS legado (`src/app/globals.css`, `src/app/styles/*`), `package.json`, `package-lock.json` ou configurações de deploy.
- **Compatibilidade com componentes compartilhados:** todas as propriedades novas adicionadas a `WeekClockGrid` e `WeekFocusView` (`highlightKind`) são opcionais com valor padrão `null`, e todas as chaves anteriores de `SchedulerCopy` em `i18n/pt-BR.ts` foram preservadas para manter compatibilidade total com `IdbSchedulerPreviewApp.tsx`.

---

## 2. Refinamentos implementados

### 2.1 Hierarquia do cabeçalho, contexto temporal e próxima ação real
- **Arquivos:** `src/features/scheduler-preview/SchedulerPreviewApp.tsx`, `src/features/scheduler-preview/i18n/pt-BR.ts`
- Cabeçalho tipograficamente contido ancorando a semana real (`7–13 de dezembro`), o dia em foco (`Em foco: Quarta-feira, 9 de dezembro`), ano/semana do semestre e fuso `Brasília (UTC−3)`.
- Rótulo explícito `Demonstração fictícia · em memória` sempre visível na rota `/scheduler-preview`.
- Faixa operacional única abaixo do cabeçalho (sem grade decorativa de cartões de métricas), derivada exclusivamente dos itens ativos na semana:
  - **Descarregado:** legenda honesta de isolamento + ação real `Carregar semana fictícia`.
  - **Com conflito na semana:** contagem real (`1 conflito`), dia/faixa exata da sobreposição (`QUARTA, 9 DEZ · 14:00–15:00`), horas planejadas computadas (`formatDurationCompact`) e ação direta **`Resolver conflito`** que leva imediatamente ao dia/evento em conflito (focando a ação no inspetor desktop ou abrindo a folha acessível no telefone).
  - **Sem conflitos na semana:** estado sereno `Sem conflitos na semana` + carga semanal real planejada.

### 2.2 Diferenciação semântica além da cor, eixo temporal e resumo Antes → Depois
- **Arquivos:** `src/features/scheduler-preview/components/WeekClockGrid.tsx`, `src/features/scheduler-preview/components/WeekFocusView.tsx`, `src/features/scheduler-preview/components/ConflictInspectorContent.tsx`
- **Grade semanal (`WeekClockGrid`):**
  - Guias sutis de meia hora (`.sc5-grid-half-line`) e marcador de eixo `12:00` quando o dia fictício de referência (`2026-12-09`) está visível.
  - Carga diária computada abaixo dos cabeçalhos de cada dia (ex.: `3h30` / `Livre`).
  - Faixa visual computada de interseção (`.sc5-overlap-band`, `data-sc5-overlap-band`) exatamente sobre o intervalo sobreposto (`14:00–15:00` na quarta-feira), desaparecendo automaticamente após resolver e retornando ao desfazer.
  - Blocos diferenciam aulas recorrentes (`Repeat`), blocos de estudo movíveis (`BookOpen`) e avaliações (`FileCheck2`) com ícone, duração legível (`1h30`, `2h`) e tag de local/tipo (`semanal`, `movível`), acompanhados de legenda com ícones no rodapé.
- **Agenda compacta (`WeekFocusView`):**
  - Cartões do dia exibem ícone semântico por tipo, duração compacta e marcador `semanal`/`movível`, preservando todos os seletores `[data-sc5-conflict-trigger]` e `[data-sc5-agenda-event]` usados pela restauração de foco.
- **Inspetor de conflito (`ConflictInspectorContent`):**
  - Cabeçalho do evento com pílulas semânticas de tipo + duração + horário/local com ícones.
  - Mini-linha do tempo de sobreposição com cabeçalho `HORÁRIOS SOBREPOSTOS`, duração da interseção (`14:00–15:00 · 1h`) e marcadores explícitos `Movível` vs. `Fixa · semanal`.
  - Cartão estruturado **`RESUMO DA MUDANÇA`** (`data-sc5-before-after`) mostrando explicitamente o bloco movível (`Antes 13:30–15:00 → Depois 16:00–17:30`) e a aula recorrente ancorada (`Laboratório de dados · 14:00–16:00 · Fixa · semanal`) antes da confirmação.
  - Recibo compacto `Antes → Depois` também exibido no painel de confirmação `Conflito resolvido` ao lado de `Desfazer movimentação`.

### 2.3 Movimento proposital, curto, interrompível e acessível
- **Arquivos:** `src/features/scheduler-preview/scheduler-preview.css`, `WeekClockGrid.tsx`, `WeekFocusView.tsx`, `ConflictInspectorContent.tsx`, `SchedulerPreviewApp.tsx`
- Pulsos distintos após reagendar (`.sc5-highlight-pulse` em índigo) vs. desfazer (`.sc5-highlight-pulse-undo` em terracota), conectados a `state.highlightKind`.
- Entrada suave para faixa de confirmação (`.sc5-banner-motion`), revelação curta da faixa de sobreposição (`.sc5-overlap-band`), feedback tátil contido em botões primários (`.sc5-press`) e elevação discreta apenas em ponteiros precisos (`@media (hover: hover) and (pointer: fine)`).
- `@media (prefers-reduced-motion: reduce)` neutraliza instantaneamente todas as animações, transições e transformações sem suprimir o feedback textual, visual ou de região `aria-live="polite"`.

---

## 3. Verificações executadas vs. bloqueios reais do ambiente

### Executado e verificado nesta VM
1. **Verificação de sintaxe AST (`prettier` global):**
   - `prettier --parser typescript` em todos os 5 arquivos `.ts`/`.tsx` modificados (`pt-BR.ts`, `WeekClockGrid.tsx`, `WeekFocusView.tsx`, `ConflictInspectorContent.tsx`, `SchedulerPreviewApp.tsx`, `tests/integration/scheduler-preview-ui.test.tsx`).
   - `prettier --parser css` em `src/features/scheduler-preview/scheduler-preview.css`.
2. **Motor puro de agenda/conflitos e persistência isolada via Node `v22.23.5` nativo:**
   - Reexecução de `verify-engine.mjs` (6/6 verificações do motor de expansão, interseção, sugestão segura e desfazer).
   - Reexecução de `verify-slice-03.mjs` (6/6 grupos da camada IndexedDB isolada, garantindo ausência de regressão nos arquivos compartilhados).
3. **Auditoria estática (`rg` e `git diff`):**
   - Zero ocorrências de `localStorage`, `sessionStorage`, `window.confirm`, `window.alert` ou `any` na implementação de `/scheduler-preview`.
   - Preservação integral de `getReturnFocusTarget` em `SchedulerPreviewApp.tsx` e `IdbSchedulerPreviewApp.tsx`, sem tocar em `MobileInspectorSheet.tsx`.
   - Compatibilidade de tipos verificada manualmente contra `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess`, zero imports/variáveis não utilizados).

### Bloqueado / não executado nesta VM (pendente para QA em nuvem do coordenador)
- `npm ci` bloqueado por permissões padrão sem saída para `registry.npmjs.org` (`EAI_AGAIN`) e Node `v22.23.5` (projeto exige `>=24.0.0`).
- Sem `node_modules/`, não foram executados nesta VM:
  - `npm run lint`
  - `npm run typecheck`
  - `npm run test` (incluindo os 2 novos cenários adicionados em `tests/integration/scheduler-preview-ui.test.tsx`)
  - `npm run build`
  - Inspeção visual em Chromium real e capturas de tela em `1440px` e `390px`.

---

## 4. Roteiro de reprodução em navegador (QA em nuvem e Vercel Preview)

O coordenador deve executar o build em nuvem (`npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`) e validar os cenários abaixo em Chromium real antes de compartilhar o link **Vercel Preview** com Tonim:

### Cenário A — Desktop `1440x900` (Claro e Escuro) em `/scheduler-preview`
1. Abrir `/scheduler-preview` com DevTools → Application → Local Storage limpo.
   - **Esperado:** estado opt-in sem dados pré-carregados, selo `Demonstração fictícia · em memória` visível no cabeçalho, botão `Carregar semana fictícia` em destaque, zero chaves gravadas em `localStorage`.
2. Clicar em **`Carregar semana fictícia`**.
   - **Esperado:** grade semanal `7–13 de dezembro` exibe guias de meia hora, selo `12:00` no eixo temporal, carga computada nos cabeçalhos dos dias, faixa de sobreposição destacada (`14:00–15:00`) em quarta-feira (`9`), barra superior com `1 conflito · QUARTA, 9 DEZ · 14:00–15:00` + botão `Resolver conflito`, e inspetor lateral exibindo mini-timeline + cartão `RESUMO DA MUDANÇA` (`Antes 13:30–15:00 → Depois 16:00–17:30` e `Laboratório de dados · Fixa · semanal`).
3. Clicar no cabeçalho de **Domingo (`13`)** e depois clicar em **`Resolver conflito`** no cabeçalho superior.
   - **Esperado:** ao selecionar domingo, o cabeçalho atualiza para `Em foco: Domingo, 13 de dezembro` e o inspetor mostra `Dia livre`; ao clicar em `Resolver conflito`, retorna a `Quarta-feira, 9 de dezembro`, seleciona o conflito e foca `Mover bloco de estudo`.
4. Clicar em **`Mover bloco de estudo`**.
   - **Esperado:** `Revisão de cálculo` move para `16:00–17:30` com pulso índigo curto; `Laboratório de dados` permanece em `14:00–16:00`; faixa de sobreposição some; status superior muda para `Sem conflitos na semana` + horas planejadas; faixa de confirmação e painel lateral mostram `Conflito resolvido` com recibo `Antes 13:30–15:00 → Depois 16:00–17:30` e botão `Desfazer movimentação`.
5. Clicar em **`Desfazer movimentação`**.
   - **Esperado:** `Revisão de cálculo` retorna a `13:30–15:00` com pulso terracota; faixa de sobreposição `14:00–15:00` e alerta `1 conflito` reaparecem.
6. Alternar **Claro / Escuro** na barra lateral e repetir a checagem de contraste (AA) em cabeçalho, blocos, faixa de sobreposição e resumo `Antes → Depois`.
7. Confirmar que `localStorage` permanece intocado e que `/scheduler-preview/local` permanece bloqueado no deploy Preview.

### Cenário B — Telefone `390x844` (Claro e Escuro) em `/scheduler-preview`
1. Abrir `/scheduler-preview` em viewport `390x844` e carregar semana fictícia.
   - **Esperado:** barra compacta superior, cabeçalho com `Em foco: Quarta-feira, 9 de dezembro`, faixa semanal compacta (`tablist`) sem rolagem horizontal, cartão de conflito e lista do dia com ícones semânticos e durações.
2. Tocar em **Domingo (`13`)** na faixa da semana e depois tocar em **`Resolver conflito`** na barra de status do cabeçalho.
   - **Esperado:** retorna a quarta-feira e abre a folha acessível (`[role="dialog"]`) com o cartão `RESUMO DA MUDANÇA` (`13:30–15:00 → 16:00–17:30`).
3. Confirmar **`Mover bloco de estudo`** dentro da folha e fechar (`Fechar detalhes`).
   - **Esperado:** foco retorna de forma visível ao evento ativo (`Laboratório de dados`) na agenda; repetir com `Desfazer movimentação` antes de fechar e confirmar retorno do foco ao gatilho de conflito (`[data-sc5-conflict-trigger]`).

### Cenário C — Movimento reduzido (`prefers-reduced-motion: reduce`)
1. Ativar `prefers-reduced-motion: reduce` nas Emulation tools do Chromium.
2. Navegar entre semanas, mover o bloco e desfazer.
   - **Esperado:** transições direcionais, pulsos e revelação da faixa de sobreposição são instantâneos, sem animações em curso, mantendo intactos todos os estados visuais e anúncios `aria-live="polite"`.
