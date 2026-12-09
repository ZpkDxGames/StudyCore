# StudyCore 5.0 — Fatia 01: Resolução de Conflito na Grade (`/scheduler-preview`)

> **Registro histórico da Fatia 01.** Para o comportamento atual e os links públicos, consulte as [notas da versão 5.0](../../RELEASE_5_0.md).

**Status:** Candidato local isolado (somente em memória, aguardando inspeção do coordenador e Gate 2).  
**Branch local:** `redesign/5.0-scheduler-slice`  
**Commit base verificado:** `13942c123dd43d7399c1d8df42f328ad4f0f305f` (`redesign/sc1-motion-detail`)  
**Data:** 2026-12-04  
**Escopo aprovado:** Aprovação de design no ChatGPT restrita a uma fatia isolada e reversível; **não** é uma release nem integração ampla.

---

## 1. Registro de Decisões (ADR resumido)

1. **Isolamento completo da rota e da hidratação legada**
   - Entrada isolada em `/scheduler-preview` (`src/app/scheduler-preview/page.tsx`), sem alterar a página inicial (`/`) nem nenhuma das 8 rotas legadas (`R01–R10`).
   - Adicionado `src/components/layout/RootShellGate.tsx` (usado em `src/app/layout.tsx`) e guarda de rota em `public/theme-init.js` para que `/scheduler-preview` **não** monte `StudyCoreProvider`, **não** monte o `AppShell` legado e **não** leia nem grave `window.localStorage` (`studycore:v1`).
   - Estilos inteiramente isolados em `src/features/scheduler-preview/scheduler-preview.css` sob o escopo `.sc5-root`, sem modificar `src/app/globals.css` nem `src/app/styles/*`.
   - Diretórios protegidos intocados: `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/state`, `src/types` e código compartilhado de backup.

2. **Dados fictícios opt-in e fuso explícito**
   - A prévia abre vazia em memória com aviso transparente e ação explícita **Carregar semana fictícia** (e controles reais para restaurar o cenário ou limpar a prévia).
   - Toda aritmética de datas civis (`YYYY-MM-DD`) e minutos do dia (`0..1440`, formato 24h) é determinística para `America/Sao_Paulo` (`Fuso · Brasília (UTC−3)`), evitando deriva por fuso do navegador/servidor.
   - Textos de interface em pt-BR centralizados em `src/features/scheduler-preview/i18n/pt-BR.ts` (contrato `SchedulerCopy`) para tradução futura.

3. **Detecção real de conflito, layout lado a lado e proposta segura**
   - Intervalos semiabertos `[startMinutes, endMinutes)`: interseção ocorre estritamente quando `Math.max(startA, startB) < Math.min(endA, endB)`. Intervalos adjacentes que apenas se tocam (`14:00–16:00` e `16:00–17:30`) **não** são conflito.
   - `Laboratório de dados` (aula semanal recorrente às quartas-feiras `14:00–16:00`, fixa) e `Revisão de cálculo` (bloco único movível em `2026-12-09`, `13:30–15:00`) geram conflito calculado em `14:00–15:00` (`60 min`).
   - Blocos sobrepostos na grade semanal recebem colunas lado a lado (`layoutDayOccurrences`).
   - `proposeSafeRescheduleSlot` calcula `16:00–17:30` para o bloco de estudo sem mover a aula recorrente, pulando faixas ocupadas se existirem.
   - A confirmação acontece no próprio inspetor/sheet (sem `window.confirm` ou `window.alert`), preserva data e seleção, anuncia via `aria-live="polite"`, move o bloco com transição CSS reversível e oferece **Desfazer movimentação** restaurando a sobreposição `14:00–15:00`.

4. **Responsividade (Estudo A no desktop / Estudo B em telas menores)**
   - `>= 1024px` (`1024`, `1440`, `1920`): Estudo A — barra lateral flutuante sólida, cabeçalho semanal forte (`7–13 de dezembro`), controles agrupados (`< Hoje >` e `Dia | Semana`), grade horária de 7 dias (`08:00–18:00`) com faixa `DIA TODO`, blocos pastel com barra lateral colorida e inspetor persistente à direita.
   - `< 1024px` (`320`, `390`, `768`): Estudo B — faixa semanal compacta de 7 dias com navegação por setas (`tablist`), agenda legível do dia escolhido e detalhes/resolução do conflito em sheet acessível (`@radix-ui/react-dialog`) com `Escape` e restauração de foco; nunca renderiza grade espremida de 7 colunas.
   - Data selecionada, evento selecionado, tema (`Claro` / `Escuro`) e estado de movimentação/desfazer são compartilhados e preservados entre layouts.
   - Controles não implementados nos estudos estáticos (`Buscar ⌘K`, `+ Novo compromisso`, `+ Adicionar`, `Mês`, rotas `Hoje`/`Disciplinas`/`Progresso`/`Configurações`) foram omitidos; todo controle visível executa uma ação real.

5. **Nota de governança (`AGENTS.md`)**
   - Conforme a instrução desta fatia (“relatório e registro de decisão confinados a `docs/redesign/scheduler-5.0`”), `DEVELOPMENT_LOG.md` não foi alterado nesta etapa; a consolidação no diário principal fica a cargo do coordenador após o Gate 2.

---

## 2. Contrato Proposto de Estado, Persistência Versionada e Backup 5.0 (Documentado — Não Implementado na Fatia 01)

A Fatia 01 opera **apenas em memória**. Para as próximas fatias (após aprovação do Gate 2), o contrato proposto separa o armazenamento do agendador do envelope legado `studycore:v1`:

### 2.1 Chave de armazenamento separada do agendador (`studycore:schedule:v1`)
```ts
export interface StudyCoreScheduleEnvelopeV1 {
  schemaVersion: 1;
  timezone: "America/Sao_Paulo";
  timeFormat: "24h";
  updatedAt: string; // ISO-8601 UTC timestamp
  items: Array<
    | {
        id: string;
        subjectId: string | null; // optional link to legacy Subject.id
        title: string;
        kind: "class" | "study" | "assessment";
        tone: "indigo" | "sky" | "sage" | "violet";
        allDay: false;
        date: string | null; // YYYY-MM-DD when single occurrence
        recurrence: {
          frequency: "weekly";
          weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7;
          startDate: string; // YYYY-MM-DD
          endDate: string; // YYYY-MM-DD
          exceptions?: string[]; // excluded YYYY-MM-DD dates
        } | null;
        startMinutes: number; // integer 0..1439
        endMinutes: number; // integer 1..1440 (> startMinutes)
        location?: string;
        movable: boolean;
      }
    | {
        id: string;
        subjectId: string | null;
        title: string;
        kind: "deadline";
        tone: "neutral";
        allDay: true;
        date: string; // YYYY-MM-DD
        recurrence: null;
        movable: false;
      }
  >;
}
```

### 2.2 Backup completo 5.0 e compatibilidade com backups legados (`v1`)
```ts
export interface StudyCoreFullBackupV5 {
  backupFormatVersion: 5;
  exportedAt: string; // ISO-8601 UTC timestamp
  legacy: StudyCoreEnvelopeV1; // preserves studycore:v1 intact
  schedule: StudyCoreScheduleEnvelopeV1;
}
```
- **Regras obrigatórias na futura implementação:**
  - Exportação 5.0 gera `StudyCoreFullBackupV5` contendo `legacy` (`studycore:v1`) + `schedule` (`studycore:schedule:v1`).
  - Importação detecta tanto `backupFormatVersion === 5` quanto backups legados (`schemaVersion === 1` sem `schedule`).
  - Ao importar backup legado `v1`, valida com o schema Zod existente, exige confirmação explícita do estudante, preserva o estado anterior em caso de erro e inicializa `studycore:schedule:v1` vazio (ou mantém escolha explícita) sem corromper registros acadêmicos.
  - Nenhum dado real é migrado automaticamente sem consentimento; `studycore:v1` permanece íntegro e legível pelas 8 rotas existentes.

---

## 3. Implementado vs. Adiado

| Escopo | Status na Fatia 01 |
|---|---|
| Rota isolada `/scheduler-preview` sem leitura/escrita em `localStorage` | **Implementado** |
| Motor puro de datas civis (`America/Sao_Paulo`, 24h), recorrência semanal, interseção de intervalos, layout lado a lado e proposta segura | **Implementado** |
| Fixture fictícia opt-in (Lab quarta `14:00–16:00` recorrente + Estudo quarta `13:30–15:00` movível + domingo livre + sexta com item `DIA TODO`) | **Implementado** |
| Fluxo completo `conflito 14:00–15:00` → `Mover bloco de estudo (16:00–17:30)` → `Desfazer movimentação` com anúncio `aria-live` e preservação de foco/contexto | **Implementado** |
| Estudo A (desktop `>=1024px`), Estudo B (mobile/tablet `<1024px` + sheet Radix acessível), temas `Claro` e `Escuro`, movimento CSS com `prefers-reduced-motion` | **Implementado** |
| Testes unitários e de integração focados (Vitest) | **Implementado** (execução Vitest bloqueada no VM offline; motor validado em Node 22) |
| Persistência `studycore:schedule:v1` e backup combinado 5.0 + importação v1 | **Adiado** (apenas contrato documentado acima) |
| Criação/edição/exclusão livre de compromissos, busca `⌘K`, visão mensal, arrastar-e-soltar, integração à navegação principal (`/`) | **Adiado** (pós-Gate 2) |
| Escopo fora de estudante (docente/coordenador, frequência, simulação de notas, contas, Google Sheets, backend) | **Fora do escopo aprovado** |

---

## 4. Arquivos Alterados e Criados

- **Isolamento mínimo de runtime (sem alterar rotas ou estilos legados):**
  - `src/components/layout/RootShellGate.tsx` (novo)
  - `src/app/layout.tsx` (alteração mínima para delegar o shell ao `RootShellGate`)
  - `public/theme-init.js` (guarda de 7 linhas para não ler `studycore:v1` em `/scheduler-preview`)
- **Fatia isolada do agendador 5.0:**
  - `src/app/scheduler-preview/page.tsx`
  - `src/features/scheduler-preview/types.ts`
  - `src/features/scheduler-preview/i18n/pt-BR.ts`
  - `src/features/scheduler-preview/engine/time.ts`
  - `src/features/scheduler-preview/engine/conflicts.ts`
  - `src/features/scheduler-preview/engine/fixture.ts`
  - `src/features/scheduler-preview/engine/reducer.ts`
  - `src/features/scheduler-preview/scheduler-preview.css`
  - `src/features/scheduler-preview/components/SchedulerSidebar.tsx`
  - `src/features/scheduler-preview/components/WeekClockGrid.tsx`
  - `src/features/scheduler-preview/components/WeekFocusView.tsx`
  - `src/features/scheduler-preview/components/ConflictInspectorContent.tsx`
  - `src/features/scheduler-preview/components/MobileInspectorSheet.tsx`
  - `src/features/scheduler-preview/SchedulerPreviewApp.tsx`
- **Testes novos (nenhum teste ou asserção existente modificado):**
  - `tests/unit/scheduler-preview-engine.test.ts`
  - `tests/integration/scheduler-preview-ui.test.tsx`
- **Documentação desta fatia:**
  - `docs/redesign/scheduler-5.0/README.md`

---

## 5. Comandos Executados e Resultados Reais

| Comando / Verificação | Resultado observado |
|---|---|
| `git rev-parse HEAD` / `git status --short --branch` | **PASS** — Base exata `13942c123dd43d7399c1d8df42f328ad4f0f305f` em `redesign/sc1-motion-detail`, árvore limpa antes das edições. |
| `git checkout -b redesign/5.0-scheduler-slice 13942c123dd43d7399c1d8df42f328ad4f0f305f` | **PASS** — Branch local criada sem conflitos. |
| `npm ci` | **BLOQUEADO (exit 1)** — Ambiente Cloud com permissões Default sem acesso DNS ao registro npm (`getaddrinfo EAI_AGAIN registry.npmjs.org`). Também emitiu aviso `EBADENGINE` (`engines.node: ">=24.0.0"`, VM possui `node v22.23.5`, `npm 12.2.2`). `node_modules/` ausente. |
| `npm run lint` | **NÃO VERIFICADO / BLOQUEADO (exit 2)** — Depende de `node_modules` (`Cannot find package 'eslint' imported from eslint.config.mjs`). |
| `npm run typecheck` | **NÃO VERIFICADO / BLOQUEADO (exit 127)** — `next: not found` (sem `node_modules`). |
| `npm run test` (Vitest — existentes + novos) | **NÃO VERIFICADO / BLOQUEADO (exit 127)** — `vitest: not found` (sem `node_modules`). |
| `npm run build` | **NÃO VERIFICADO / BLOQUEADO (exit 127)** — `next: not found` (sem `node_modules`). |
| Verificação direta do motor TS puro em Node `v22.23.5` (script temporário fora do repo) | **PASS (6/6)** — Validou: bordas adjacentes (`14:00–16:00` vs `16:00–17:30`) sem conflito, interseção exata `14:00–15:00`, expansão semanal do Lab em `02/12`, `09/12` e `16/12` parando após `18/12`, domingo `13/12` vazio, layout lado a lado (`columnCount: 2`), proposta segura `16:00–17:30` e ciclo `opt-in -> move -> undo` no reducer. |
| Parse sintático via `prettier --parser typescript/css` e `node --check public/theme-init.js` | **PASS (19/19 arquivos)** — Zero erros sintáticos em TS, TSX, CSS e JS. |
| Verificação estática `rg` em `src/features/scheduler-preview/` e `src/app/scheduler-preview/` | **PASS** — Zero ocorrências de `localStorage`, `sessionStorage`, `window.confirm`, `window.alert` ou tipo `any`. |
| Inspeção em navegador (desktop/mobile, claro/escuro, movimento reduzido, foco, overflow, console, rede, capturas e vídeo) | **NÃO VERIFICADO / BLOQUEADO** — Sem `node_modules` não foi possível compilar ou iniciar o servidor Next.js local. Nenhuma captura ou evidência foi fabricada. |

---

## 6. Defeitos Conhecidos e Limitações do Ambiente

1. **Bloqueio de rede no ambiente Cloud (permissões Default):** `registry.npmjs.org` retornou `EAI_AGAIN`, impedindo `npm ci`, `lint`, `typecheck`, Vitest, `build` e a verificação no navegador com servidor Next.js real. Nenhuma permissão extra foi solicitada e nenhum push foi feito.
2. **Versão de Node no VM:** O container disponibiliza `node v22.23.5` enquanto `package.json` declara `"engines": { "node": ">=24.0.0" }`. A validação final deve rodar em Node >= 24.
3. **Verificação pendente de UI/a11y no navegador real:** Contrastes computados, overflow em `320/390/768/1024/1440/1920`, foco ao vivo no sheet Radix, animações de mover/desfazer e `prefers-reduced-motion` precisam ser validados após `npm ci` em ambiente com rede.

---

## 7. Como Executar e Verificar Localmente (Coordenador)

Em uma máquina com **Node >= 24** e acesso ao registro npm, a partir da branch `redesign/5.0-scheduler-slice` (ou aplicando o patch/bundle exportado):

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
npm run start
```

Depois, abrir `http://localhost:3000/scheduler-preview`:
1. Confirmar estado inicial vazio (opt-in) e ausência de leitura/gravação em `localStorage`.
2. Acionar **Carregar semana fictícia** e verificar em `1440×900` (claro/escuro) e `390×844` / `320×568` (claro/escuro):
   - Conflito computado `14:00–15:00` em quarta-feira (`9 de dezembro`) entre `Revisão de cálculo` (`13:30–15:00`) e `Laboratório de dados` (`14:00–16:00`), lado a lado no desktop e via sheet acessível no celular.
   - Confirmar **Mover bloco de estudo** (`16:00–17:30`), checar manutenção do dia/evento selecionado e da aula em `14:00–16:00`, e checar anúncio de status.
   - Acionar **Desfazer movimentação** e confirmar restauração visível da sobreposição `14:00–15:00`.
   - Navegar para **Domingo, 13** (estado de dia livre) e para **Próxima semana** (`14–20 de dezembro`, aula recorrente em `16/12` sem conflito).
   - Validar foco por teclado, ausência de overflow horizontal e `prefers-reduced-motion: reduce`.

---

## 8. Próximos Passos (Parada para Inspeção do Coordenador)

1. Executar `npm ci`, `lint`, `typecheck`, `test`, `build` e a matriz de navegador (com capturas/vídeo reais) em ambiente com acesso ao registro npm.
2. Revisar eventuais ajustes visuais ou de tipo apontados pelo `tsc`/`eslint`/navegador.
3. Solicitar revisão do **Gate 2** antes de qualquer integração ampla, persistência `studycore:schedule:v1` ou consolidação em `DEVELOPMENT_LOG.md`.
