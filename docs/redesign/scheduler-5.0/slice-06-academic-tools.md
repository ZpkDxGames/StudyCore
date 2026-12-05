# StudyCore 5.0 — Slice 06: Ferramentas Acadêmicas (`Disciplinas`, `Estudos`, `Desempenho`)

- **Data:** 2026-12-05
- **Branch local:** `redesign/5.0-academic-tools`
- **Base verificada:** `origin/redesign/5.0-beta` em `3e65ed4a20738fa12477e1e04d75b81e629d00a2` (tree `aad455350aa3e7124ad6c8c176c0f8e6342f38b5`, build publicada do Daily Work r3)
- **Direção aprovada por Tonim:** *"Academic tools first: subjects, study logs, and progress"*
- **Escopo:** prévia opt-in fictícia em memória em `/scheduler-preview` (nenhuma migração de produção, nenhum acesso a `localStorage` ou persistência real, nenhuma alteração nas rotas legadas ou na configuração de deploy).

---

## 1. Requisitos atendidos (escopo de prévia)

- **R02 — Disciplinas (`Disciplinas`, `activeSection === "subjects"`):**
  - Fonte única de verdade em memória (`state.subjects`) compartilhada entre `Planejar`, `Atividades`, `Avaliações`, `Estudos` e `Desempenho`.
  - Renomear uma disciplina atualiza imediatamente aulas espelhadas (`titleMirrorsSubject`) e rótulos `subjectLabel` na agenda (`buildEffectiveScheduleItems`), além de entregas, lembretes, histórico de estudos e médias de desempenho.
  - Filtros `Ativas`, `Arquivadas` e `Todas`, criação/edição validada via `createSubjectInputSchema` (`@/lib/validation`) com paleta oficial `SUBJECT_COLOR_PALETTE`, arquivamento/reativação e indicadores visuais não dependentes apenas de cor (`Ativa` / `Arquivada` com ícones e suporte a nomes longos com `break-words`).
  - Novas disciplinas nunca inventam blocos na agenda (`baseScheduleItems` permanece inalterado).
  - Exclusão protegida via `canDeletePreviewSubject`: verifica vínculos em `baseScheduleItems` **e** nas coleções de domínio (`assignments`, `assessments`, `studySessions` via `getSubjectDependencyCounts`). Quando há vínculos, a exclusão é bloqueada sem cascata nem órfãos, lista as dependências reais (incluindo blocos na agenda) e oferece a ação `Arquivar disciplina`. Quando não há vínculos, exige confirmação acessível via `DailyWorkConfirmDialog`.
  - Disciplinas arquivadas preservam todo o histórico visível, mas bloqueiam a criação de novas atividades, avaliações e sessões de estudo (tanto na UI quanto no reducer).
- **R06 — Estudos (`Estudos`, `activeSection === "study"`):**
  - Registro manual de sessões concluídas estritamente separado dos blocos planejados em `Planejar` (blocos planejados jamais entram no tempo estudado).
  - CRUD completo em memória validado via `createStudySessionInputSchema` (data `AAAA-MM-DD`, disciplina ativa, duração inteira positiva `1..1440` min e anotações opcionais), preservando a disciplina já vinculada ao editar sessões históricas de disciplinas arquivadas.
  - Navegação semanal determinística (`Seg–Dom`, via `getWeekBounds`), filtro por período (`Semana selecionada` / `Todo o histórico`) e por disciplina, resumo semanal e acumulado, distribuição por dia da semana e por disciplina, além de estados vazios claros.
- **R07 — Desempenho (`Desempenho`, `activeSection === "performance"`):**
  - Médias ponderadas calculadas exclusivamente pelos helpers reais de domínio (`calculateOverallAverage`, `calculatePerformanceGradeData`, `calculateSubjectAverage`, `formatGradePtBR`).
  - Apenas avaliações com nota (`grade !== null`) entram no peso; nota real `0,00` é preservada distinta de ausência de nota `—` (`null`); a média geral considera somente disciplinas **ativas com nota** conforme `PROJECT.md`; disciplinas arquivadas com nota aparecem separadamente como histórico fora da média geral.
  - Amostra fictícia opt-in explícita (`LOAD_GRADED_PERFORMANCE_SAMPLE` — 3 avaliações passadas de nov/2026) permite validar pesos mistos e nota `0,00` sem alterar os lembretes de `09/12/2026` nem redesenhar `Avaliações`.
  - Tempo semanal estudado por dia da semana (`calculateDailyStudyBreakdown` e `calculateWeeklyStudyMinutes`) com navegação de semana e filtro por disciplina, gráficos estáticos sem animação dependente de movimento (seguro em `prefers-reduced-motion`) e equivalentes reais em `<table>` acessíveis.
  - Nenhum dado ou métrica inventada; avisos explícitos apontam para `/avaliacoes` (lançamento manual de notas) e `/desempenho` (dados locais atuais).

---

## 2. Verificação matemática da amostra opt-in (pesos mistos e nota zero)

Com o cenário fictício carregado e o botão explícito **"Carregar exemplo com notas mistas e nota zero"** acionado (`LOAD_GRADED_PERFORMANCE_SAMPLE`):

| Disciplina | Status | Avaliações consideradas | Cálculo ponderado | Exibição | Entra na média geral? |
| --- | --- | --- | --- | --- | --- |
| **Cálculo II** | Ativa | `6,0` (peso `1`) + `9,0` (peso `2`); prova de `11/12` (`null`) ignorada | `(6×1 + 9×2) / (1 + 2) = 24 / 3 = 8,00` | `8,00` | Sim |
| **Estruturas de Dados** | Ativa | `8,5` (peso `2`) | `17 / 2 = 8,50` | `8,50` | Sim |
| **Banco de Dados** | Ativa | `0,0` (peso `2`); defesa de `15/12` (`null`) ignorada | `0 / 2 = 0,00` | `0,00` | Sim |
| **Matemática Discreta** | Ativa | Nenhuma nota lançada (`null`) | `null` | `—` | Não |
| **Média geral (ativas com nota)** | — | 3 disciplinas ativas com nota | `(8,00 + 8,50 + 0,00) / 3 = 5,50` | `5,50` | — |

- Ao arquivar **Banco de Dados**, a média geral recalculada para disciplinas ativas com nota passa exatamente para `(8,00 + 8,50) / 2 = 8,25`, preservando Banco de Dados na linha de histórico arquivado (`0,00`).
- Os 2 lembretes futuros ancorados em `2026-12-09` (`Prova de cálculo` em `11/12` e `Defesa prática — Lab 3` em `15/12`) permanecem inalterados porque todas as avaliações da amostra opt-in são datadas em novembro de 2026.
- Na semana âncora `2026-12-07` a `2026-12-13`, as sessões manuais fictícias somam exatamente `75 + 90 + 60 + 45 = 270 min` (`4h 30min`), excluindo completamente os blocos de estudo planejados em `Planejar` e a sessão da semana anterior (`2026-12-04`, `50 min`). Filtrando por **Cálculo II**, o total semanal resulta exatamente em `75 + 45 = 120 min` (`2h`).

---

## 3. Matriz de paridade das 8 rotas do StudyCore

| Rota legada | Estado no `/scheduler-preview` (Slice 06) | Observações e itens deliberadamente adiados |
| --- | --- | --- |
| `/calendario` (visão semanal/diária) | **Na prévia (`Planejar`)** | Agenda semanal/diária, conflitos, mover/desfazer, atividades pendentes e avaliações datadas. Visão mensal completa adiada para próxima fatia. |
| `/atividades` | **Na prévia (`Atividades`)** | CRUD completo em memória, filtros, validação Zod, exclusão com confirmação acessível e sincronização com `Planejar`. |
| `/avaliacoes` | **Parcial na prévia (`Avaliações`)** | Lembretes de 7 dias e CRUD datado. Lançamento/edição manual de notas permanece deliberadamente em `/avaliacoes` (sem redesenho nesta fatia). |
| `/disciplinas` | **Na prévia (`Disciplinas`)** | CRUD em memória, identidade compartilhada, arquivamento, exclusão bloqueada quando há vínculos (inclusive blocos da agenda). |
| `/estudos` | **Na prévia (`Estudos`)** | Registro manual de sessões (`1..1440` min), separado dos blocos planejados, limites `Seg–Dom` e distribuição semanal. |
| `/desempenho` | **Na prévia (`Desempenho`)** | Médias ponderadas reais (`0,00` vs `—`), minutos estudados `Seg–Dom`, tabelas acessíveis e amostra opt-in de notas mistas/zero. |
| `/` (Dashboard) | **Adiado** | Resumo executivo completo na casca 5.0 fica para fatia posterior após aprovação desta entrega. |
| `/configuracoes` e persistência real | **Adiado / preservado no legado** | Persistência `localStorage`/IndexedDB real, backup/importação de produção e migração continuam intactos e isolados fora desta prévia em memória. |

---

## 4. Arquivos criados e alterados

### Código da prévia (`src/features/scheduler-preview/`)
- `types.ts` — extensão de `DailyWorkSection` (6 seções), links opcionais `subjectId`/`titleMirrorsSubject` em `TimedScheduleItem`, `studySessions` e `gradedPerformanceSampleLoaded` no estado, e 8 novas actions de Academic Tools.
- `i18n/pt-BR.ts` — rótulos de navegação e breadcrumbs pt-BR para `Disciplinas`, `Estudos` e `Desempenho`.
- `components/DailyWorkConfirmDialog.tsx` — suporte opcional a modo informativo com ação secundária (`hideConfirmButton`, `secondaryActionLabel`, `onSecondaryAction`) preservando foco seguro e restauração determinística em `Escape`/`Cancelar`/`Confirmar`.
- `engine/academic-tools.ts` *(novo)* — vínculo das aulas/blocos base às disciplinas compartilhadas, sessões de estudo fictícias, amostra opt-in de notas mistas/zero, proteção de exclusão com dependências da agenda, resumos de disciplina, filtros e validadores reutilizando `@/lib/domain` e `@/lib/validation`.
- `engine/daily-work.ts` — `buildEffectiveScheduleItems` resolve `subjectLabel` e títulos espelhados a partir de `subjects` ao vivo.
- `engine/reducer.ts` — integração das novas coleções, bloqueio de novos registros em disciplinas arquivadas e 8 novos cases de reducer.
- `components/SubjectsAcademicView.tsx` *(novo)* — catálogo responsivo de disciplinas com split desktop, formulário Radix, arquivamento, exclusão segura/bloqueada e recuperação de foco.
- `components/StudyLogView.tsx` *(novo)* — registro manual de estudos com navegação semanal `Seg–Dom`, atalhos de duração, preservação de disciplina arquivada na edição e recuperação de foco.
- `components/PerformanceAcademicView.tsx` *(novo)* — KPIs de domínio, amostra opt-in de notas, gráficos estáticos + tabelas semânticas de médias e estudo semanal.
- `components/SchedulerSidebar.tsx` — 3 novas seções acadêmicas dentro do único `<nav aria-label="ÁREA DE ESTUDO">` (retrocompatível com `IdbSchedulerPreviewApp.tsx`).
- `SchedulerPreviewApp.tsx` — hash/popstate para `#disciplinas`, `#estudos` e `#desempenho`, barra compacta `grid-cols-3 sm:grid-cols-6` no `<header data-sc5-compact-bar>` e renderização das 3 novas visões dentro do único `<main id="sc5-main-schedule">`.

### Testes e documentação
- `tests/unit/academic-tools-preview.test.ts` *(novo)* — 4 suítes unitárias cobrindo propagação de renomeio, proteção contra exclusão/arquivamento, separação de estudos manuais `Seg–Dom` e cálculos exatos de médias ponderadas/nota zero.
- `tests/integration/scheduler-preview-ui.test.tsx` — atualização da barra compacta (6 seções) e integridade de landmarks (6 seções × 4 larguras) + novo teste de integração ponta a ponta (`Disciplinas` → `Estudos` → `Desempenho` → `Planejar`, foco em `Escape`/exclusão, Back/Forward, restauração e zero acesso a `localStorage`).
- `docs/redesign/scheduler-5.0/slice-06-academic-tools.md` *(este relatório)* e `DEVELOPMENT_LOG.md`.

---

## 5. Verificações executadas nesta VM vs. bloqueios para QA na nuvem

### Executado e aprovado nesta VM
1. **Parse sintático TypeScript/TSX (`prettier --parser typescript`):** aprovado (exit `0`) em todos os 13 arquivos `.ts`/`.tsx` criados ou modificados.
2. **Auditoria estática automatizada (Node 22):**
   - `0` variáveis CSS `--sc5-*` ausentes em `scheduler-preview.css` (75 tokens verificados).
   - `0` imports não utilizados nos 13 arquivos `.ts`/`.tsx`.
   - `0` anotações explícitas `any`.
   - `0` chamadas em código de execução a `localStorage`, `sessionStorage`, `window.confirm`, `window.alert` ou `StudyCoreProvider` em `src/features/scheduler-preview/`.
   - `0` botões com `aria-label` contradizendo texto visível.
   - `0` arquivos protegidos alterados (`src/app`, `src/lib`, `src/types`, `src/state`, `src/features/*` legados, `idb-preview`, `package.json` intactos).
3. **Execução real de runtime em Node 22 (`--experimental-strip-types`):**
   - 29 asserções aprovadas executando diretamente `reducer.ts`, `academic-tools.ts`, `daily-work.ts`, `conflicts.ts`, `fixture.ts` e `@/lib/domain/{grades,study,integrity}` (propagação de renomeio, bloqueio de exclusão com vínculos da agenda, bloqueio de arquivada, `270`/`305`/`270 min`, `8,00`/`8,50`/`0,00`/`—`, média geral `5,50` → `8,25`, lembretes inalterados e `RESET_FIXTURE`).
   - Regressão do preview IndexedDB isolado (`verify-slice-03.mjs`): `6/6` cenários aprovados (`60/60` corridas, `10/10` aborts).
4. **Integridade de diff e bundle:** `git diff --check 3e65ed4a..HEAD` limpo e `git bundle verify` aprovado.

### Bloqueado nesta VM offline (obrigatório para QA independente na nuvem)
- Ambiente local possui Node `v22.23.5` (projeto exige `>=24.0.0`), `node_modules/` ausente e `registry.npmjs.org` inacessível (`EAI_AGAIN`).
- Não foram executados nesta VM: `npm run lint`, `npm run typecheck`, `npm run test` (Vitest — 131 testes existentes + 5 novos = 136 esperados), `npm run build` e inspeção em Chromium/`axe-core`.

---

## 6. Guia de reprodução para QA na nuvem (Node 24 + Chromium)

```bash
# 1. Aplicar o bundle incremental sobre a base exata 3e65ed4a20738fa12477e1e04d75b81e629d00a2
git fetch studycore-5.0-academic-tools.bundle redesign/5.0-academic-tools:redesign/5.0-academic-tools
git checkout redesign/5.0-academic-tools

# 2. Validação completa de qualidade
npm run lint
npm run typecheck
npm run test
npm run build
```

### Checklist recomendado de QA em navegador real (`/scheduler-preview`)
1. **Larguras e overflow horizontal:** `320`, `390`, `768`, `1024`, `1279`, `1280`, `1440` e `1920 px` nas 6 seções (`Planejar`, `Atividades`, `Avaliações`, `Disciplinas`, `Estudos`, `Desempenho`) com `0` overflow horizontal e `0` landmarks duplicados em `1279` vs `1280 px`.
2. **Temas e movimento reduzido:** alternar `Claro`, `Escuro` e `OLED` + `prefers-reduced-motion: reduce`; verificar contraste de badges (`Ativa`/`Arquivada`), barras e tabelas em `Desempenho`.
3. **Fluxos funcionais e teclado/`axe`:**
   - `Disciplinas`: renomear `Cálculo II` e conferir atualização em `Planejar`, `Atividades`, `Avaliações`, `Estudos` e `Desempenho`; tentar excluir disciplina com vínculos → verificar aviso de `bloco(s) na agenda`, ação `Arquivar disciplina`, fechamento por `Escape` devolvendo foco ao botão `Excluir` exato; criar disciplina sem vínculos e confirmar exclusão (foco em controle conectado, nunca `BODY`).
   - `Estudos`: validar erro inline para duração `0`, registrar sessão em `2026-12-13` (domingo) e confirmar soma `270 → 305 min`, testar `Escape` e exclusão com recuperação de foco.
   - `Desempenho`: acionar `Carregar exemplo com notas mistas e nota zero`, confirmar `5,50` geral, `8,00`, `8,50`, `0,00` e `—`, filtrar estudo por disciplina (`2h` para Cálculo II), conferir `0` violações `axe` com e sem diálogos abertos.
   - Confirmar zero leituras/gravações em `localStorage` durante toda a sessão e restauração limpa em `Restaurar cenário inicial`.

---

## 7. Correção pós-QA na nuvem (r2, 2026-12-05, sobre `de822cab`)

Após o QA independente na nuvem (Node `24.22.3`: `lint` aprovado com o aviso preexistente em `persistence/validation.ts`, `136/136` testes Vitest aprovados e fluxo ponta a ponta em Chromium 390 aprovado), foram corrigidos exclusivamente os 2 bloqueadores identificados:

1. **Compatibilidade de tipos `TimedScheduleItem` × `PersistedTimedScheduleItem` (`TS2430`, `TS2345`, `TS2322`):**
   - `TimedScheduleItem.subjectId` em `src/features/scheduler-preview/types.ts` foi alinhado ao contrato existente de `PersistedTimedScheduleItem` (`readonly subjectId?: string | null`), preservando integralmente links nulos/legados sem alterar nenhum arquivo em `persistence/`, `idb-preview/`, `src/lib/` ou validação.
   - `buildEffectiveScheduleItems` (`engine/daily-work.ts`) e `canDeletePreviewSubject` (`engine/academic-tools.ts`) verificam explicitamente `typeof item.subjectId === "string"` (com comprimento `> 0` na projeção), garantindo que itens legados (`subjectId: null`) ou sem vínculo (`undefined`) mantenham título/rótulo originais e nunca gerem dependências falsas.
   - Regressão unitária adicionada em `tests/unit/academic-tools-preview.test.ts` cobrindo atribuição de `PersistedScheduleItem[]` para `ScheduleItem[]`, preservação de itens `null`/sem vínculo e propagação de renomeio em itens vinculados.
2. **Semântica HTML5 de lista de definições (`axe` `definition-list`) em `Desempenho`:**
   - Em `src/features/scheduler-preview/components/PerformanceAcademicView.tsx`, os textos complementares (`<p>`) de cada um dos 4 cartões KPI foram movidos para dentro de seu respectivo `<dd>` (junto ao `<span data-sc5-perf-*>`), garantindo que cada grupo `<dl> > <div>` contenha apenas `<dt>` e `<dd>`, sem alterar layout, textos acessíveis, números exatos ou tabelas equivalentes.
   - Regressão de marcação adicionada em `tests/integration/scheduler-preview-ui.test.tsx` validando `<dl>`/`<dt>`/`<dd>` em `320 px` e `390 px` (antes e depois da amostra opt-in).

- **Verificado nesta VM (Node `v22.23.5`, `node_modules/` ausente):** `prettier --parser typescript` nos 6 arquivos `.ts`/`.tsx` modificados, auditoria estática de imports/`any`/`<dl>`, `11/11` asserções reais em Node 22 (`--experimental-strip-types`) sobre `daily-work.ts`/`academic-tools.ts`/`conflicts.ts`/`PerformanceAcademicView.tsx`, `6/6` cenários em `verify-slice-03.mjs` e `git diff --check`.
- **Pendente para QA independente na nuvem (Node >=24 + Chromium/`axe`):** `npm run lint`, `npm run typecheck`, `npm run test` (138 testes esperados), `npm run build` e auditoria real em Chromium (`320` OLED movimento reduzido, `390` Claro, `1279`/`1280`, `1440`). Verificações estáticas nesta VM não substituem aprovação de produção.
