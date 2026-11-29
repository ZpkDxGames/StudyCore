# Plano de Implementação — StudyCore

**Projeto:** StudyCore  
**Release-alvo:** `1.0.0`  
**Fase atual:** Fase 7 — Handoff final da v1.0.0 concluído localmente (pronto para publicação manual pelo operador em `ZpkDxGames/StudyCore`)  
**Última atualização:** 2026-11-29 (UTC-03:00)

---

## 1. Visão Geral

O **StudyCore** é uma aplicação web acadêmica *local-first* para organização universitária individual, centralizando disciplinas, atividades, avaliações, calendário mensal e sessões de estudo, com indicadores calculados diretamente a partir dos registros do estudante. O projeto integra uma atividade prática de Engenharia de Prompt (20 pontos) no Google Antigravity, com registro rastreável de decisões, evidências e validações reais.

### Convenção linguística
- **Interface do usuário (UI) e documentação acadêmica:** português brasileiro (`pt-BR`), incluindo datas no formato `dd/MM/yyyy` (com rótulos de meses/dias em português) e números com vírgula decimal (ex.: `8,50`).
- **Código-fonte e artefatos técnicos:** inglês (`src/`, `tests/`, identificadores, tipos, interfaces, funções, rotas internas de módulos, mensagens de erro internas e comentários técnicos).

### Escopo explicitamente fora do MVP (conforme `PROJECT.md`)
- Autenticação/login ou sistema multiusuário.
- Banco de dados remoto (PostgreSQL) ou backend obrigatório.
- Inteligência artificial embarcada dentro do produto.
- Sincronização em nuvem, notificações externas ou integração com calendários/portais universitários de terceiros.
- Telemetria ou serviços externos pagos.
- Deploy em Vercel (opcional, somente mediante autorização posterior) e publicação em repositório GitHub público (somente na Fase 7, após revisão e autorização explícita do estudante).

---

## 2. Diagnóstico do Workspace e do Ambiente de Desenvolvimento (Fatos Observados)

### Estado do workspace
- **Caminho inspecionado:** `<workspace>/StudyCore` (pasta local do projeto no Google Antigravity)
- **Situação inicial:** diretório encontrado completamente vazio. Os arquivos de especificação foram fornecidos pelo estudante por meio do anexo `StudyCore_Antigravity_Starter.zip` e desempacotados de forma não destrutiva na raiz do workspace durante a Fase 1.
- **Arquivos de especificação e template confirmados e lidos integralmente:**
  - `AGENTS.md`
  - `PROJECT.md`
  - `PROMPTS.md`
  - `DEVELOPMENT_LOG.md`
  - `.agents/skills/studycore-development/SKILL.md`
  - `MASTER_PROMPT.md`
  - `README.md`
  - `.gitignore`
  - `docs/DIARIO_DE_BORDO_TEMPLATE.md`
  - `docs/evidence/screenshots/.gitkeep`

### Ambiente de execução observado
- **Sistema operacional:** macOS `26.7.3` (Build `25G342`), Kernel Darwin `25.6.0`, arquitetura `x86_64` (Intel).
- **Espaço livre em disco:** ~187 GiB disponíveis no volume `/System/Volumes/Data`.
- **Ferramentas encontradas (reinspeção na Fase 2):**
  - `node`: `/usr/local/bin/node` (`v24.22.3` — Node.js 24 LTS).
  - `npm`: `/usr/local/bin/npm` (`11.19.1`), `npx`: `/usr/local/bin/npx` (`11.19.1`).
  - `git`: `/usr/bin/git` (`git version 2.50.1 (Apple Git-155)`). `~/.gitconfig` ausente (`user.name` e `user.email` não configurados até o momento).
  - `python3`: `/usr/bin/python3` (`Python 3.9.6`, `pip 21.2.4`).
  - Utilitários de sistema: `curl`, `unzip`, `xcode-select`.
  - **Navegador automatizado:** subagente `browser` integrado ao Google Antigravity disponível para inspeções visuais (desktop e mobile), validação de fluxos e capturas reais nas Fases 4–6.

### Restrições observadas e resolução de bloqueios
- **Node.js 24 LTS operacional:** o bloqueio inicial da Fase 1 foi resolvido com a instalação do Node.js `v24.22.3` + `npm 11.19.1`. Conforme decisão aprovada, **não** utilizar Node.js 20 (ciclo de suporte encerrado). Versão documentada em `.nvmrc` (`24`) e `package.json` (`engines.node: ">=24.0.0"`), com `@types/node` alinhado à versão principal `24` (`24.19.4`).
- **Webpack no dev/build e preservação de `AGENTS.md`:** no ambiente `Next.js 16.4.6` + `Node v24.22.3` + `macOS 26.7.3 x86_64`, o Turbopack apresentou `TurbopackInternalError` em `src/app/globals.css` tanto em `next build` (Fase 2) quanto em `next dev` (Fase 3, retornando HTTP 500). Os scripts `dev` e `build` foram configurados com `--webpack`, e `agentRules: false` foi definido em `next.config.ts` para impedir que o Next.js sobrescreva `AGENTS.md`.
- **Restrição de rede do sandbox:** o terminal em modo sandbox não possui acesso à rede, exigindo execução autorizada fora do sandbox exclusivamente para a instalação de pacotes via `npm install`.

### Avaliação de compatibilidade técnica e ajustes mínimos aplicados
1. **Preservar integralmente a stack definida em `PROJECT.md`:** Next.js App Router + TypeScript strict + Tailwind CSS v4 + Zod + Vitest (e Lucide/Recharts/Radix nas Fases 3–4).
2. **Resiliência de build sem dependência externa:** evitar o uso obrigatório de `next/font/google` para que `next build` funcione offline; utilizar stack tipográfica de sistema moderna com `font-variant-numeric: tabular-nums` para médias, prazos e contadores.
3. **Publicação futura (Fase 7):** como o CLI `gh` não está instalado, utilizar `git` nativo (HTTPS/SSH) ou fornecer os comandos manuais ao estudante caso não haja credenciais configuradas no ambiente.

---

## 3. Arquitetura da Aplicação

A aplicação adotará arquitetura **Next.js App Router client-first / local-first** para dados pessoais, sem API routes nem banco de dados externo:
- O Next.js entrega a interface e rotas estáticas/SSR-safe.
- Todo acesso a `localStorage` ocorre exclusivamente no cliente após montagem, prevenindo erros de hidratação (*hydration mismatch*) e exibindo estado explícito de carregamento até a hidratação concluir.
- Regras de cálculo, datas e integridade ficam isoladas em funções puras sem dependência de React ou DOM.

### Estrutura de diretórios planejada
```text
src/
├── app/
│   ├── layout.tsx               # Shell raiz, metadados pt-BR, prevenção de FOUC de tema, AppProvider
│   ├── globals.css              # Tokens CSS (light/dark), Tailwind v4/v3, foco visível e estilos base
│   ├── page.tsx                 # Dashboard (R01)
│   ├── disciplinas/page.tsx     # Gestão de Disciplinas (R02)
│   ├── atividades/page.tsx      # Gestão de Atividades (R03)
│   ├── avaliacoes/page.tsx      # Gestão de Avaliações e Médias (R04)
│   ├── calendario/page.tsx      # Calendário Mensal (R05)
│   ├── estudos/page.tsx         # Sessões de Estudo (R06)
│   ├── desempenho/page.tsx      # Gráficos e Tabelas de Desempenho (R07)
│   └── configuracoes/page.tsx   # Tema, Backup JSON, Demo e Limpeza (R08)
├── types/
│   ├── entities.ts              # Subject, Assignment, Assessment, StudySession, Preferences
│   ├── storage.ts               # StudyCoreEnvelope, StorageStatus, ImportPreview
│   └── domain.ts                # Tipos derivados de cálculos, calendário e filtros
├── lib/
│   ├── domain/
│   │   ├── dates.ts             # Datas locais YYYY-MM-DD, semana Seg–Dom, atraso e grade mensal
│   │   ├── grades.ts            # Média ponderada por disciplina, média geral e formatação pt-BR
│   │   ├── study.ts             # Total semanal, distribuição diária e por disciplina
│   │   ├── integrity.ts         # Contagem de dependências, bloqueio de exclusão e integridade referencial
│   │   ├── dashboard.ts         # Agregação de indicadores do Dashboard (R01)
│   │   └── demo-data.ts         # Dataset fictício rotulado (datas relativas ao dia local atual)
│   ├── validation/
│   │   └── schemas.ts           # Esquemas Zod para formulários e validação completa do envelope v1
│   └── storage/
│       ├── local-storage.ts     # Leitura/escrita segura em studycore:v1 sem sobrescrita em erro
│       └── backup.ts            # Exportação JSON, parsing defensivo e preparação de importação
├── state/
│   ├── studycore-reducer.ts     # Transições puras de estado + guardas de integridade
│   └── studycore-context.tsx    # Provider cliente, ciclo de hidratação e ações expostas à UI
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx         # Estrutura responsiva (sidebar desktop + header/drawer mobile)
│   │   ├── Sidebar.tsx          # Navegação principal com links e indicação de rota ativa
│   │   ├── MobileNavDrawer.tsx  # Gaveta de navegação acessível para viewports estreitos
│   │   ├── SkipLink.tsx         # Link "Pular para o conteúdo principal"
│   │   ├── StorageStatusBanner.tsx # Alertas para estado corrompido ou armazenamento indisponível
│   │   └── ThemeEffect.tsx      # Sincronização de tema light/dark/system com matchMedia
│   └── ui/                      # Primitivos reutilizáveis estilo shadcn/ui + Radix
│       ├── Button.tsx
│       ├── Card.tsx
│       ├── Badge.tsx
│       ├── Input.tsx
│       ├── Select.tsx
│       ├── Textarea.tsx
│       ├── ModalDialog.tsx
│       ├── ConfirmDialog.tsx
│       ├── EmptyState.tsx
│       ├── Skeleton.tsx
│       └── ToastRegion.tsx
└── features/
    ├── dashboard/               # Cards de métricas, próximas entregas, atalho de demo
    ├── subjects/                # Lista, filtros, modal criar/editar, confirmação/bloqueio exclusão
    ├── assignments/             # CRUD atividades, filtros por disciplina/status, indicador atraso
    ├── assessments/             # CRUD avaliações, médias por disciplina, tratamento nota 0 e null
    ├── calendar/                # Grade mensal navegável, eventos por dia e painel de detalhes
    ├── study-sessions/          # Registro manual, histórico, total semanal e resumo por disciplina
    ├── performance/             # Gráficos Recharts (client-only) + tabelas HTML acessíveis equivalentes
    └── settings/                # Seletor de tema, exportar/importar JSON com pré-visualização, reset
tests/
├── unit/                        # Testes puros de domínio, validação, integridade e storage
└── integration/                 # Testes do reducer e fluxos críticos de estado
```

---

## 4. Modelo de Dados, Regras de Domínio e Persistência

### Entidades (`src/types/entities.ts`)
Todas as entidades utilizam identificadores únicos gerados via `crypto.randomUUID()` e datas civis locais no formato `YYYY-MM-DD`.

- **`Subject` (Disciplina):**
  - `id: string` (UUID)
  - `name: string` (obrigatório, `trim()`, 1–100 caracteres)
  - `color: string` (cor hex `#RRGGBB` selecionada de paleta validada com bom contraste)
  - `teacher?: string` (opcional, máx. 100 caracteres)
  - `term?: string` (opcional, ex.: `"2026.2"`, máx. 40 caracteres)
  - `status: 'active' | 'archived'`
- **`Assignment` (Atividade):**
  - `id: string` (UUID)
  - `subjectId: string` (referência obrigatória a `Subject.id` existente)
  - `title: string` (obrigatório, `trim()`, 1–140 caracteres)
  - `dueDate: LocalDateString` (`YYYY-MM-DD` civilmente válida)
  - `priority: 'low' | 'medium' | 'high'`
  - `status: 'pending' | 'completed'`
  - `description?: string` (opcional, máx. 1000 caracteres)
- **`Assessment` (Avaliação):**
  - `id: string` (UUID)
  - `subjectId: string` (referência obrigatória a `Subject.id` existente)
  - `title: string` (obrigatório, `trim()`, 1–140 caracteres)
  - `date: LocalDateString` (`YYYY-MM-DD` civilmente válida)
  - `grade: number | null` (`null` quando ainda sem nota; quando numérica, finita no intervalo `0 <= grade <= 10`)
  - `weight: number` (número finito estritamente positivo, `weight > 0`)
- **`StudySession` (Sessão de Estudo):**
  - `id: string` (UUID)
  - `subjectId: string` (referência obrigatória a `Subject.id` existente)
  - `date: LocalDateString` (`YYYY-MM-DD` civilmente válida)
  - `durationMinutes: number` (inteiro estritamente positivo `> 0`, limite razoável `<= 1440`)
  - `notes?: string` (opcional, máx. 500 caracteres)
- **`Preferences` (Preferências):**
  - `theme: 'light' | 'dark' | 'system'`
- **`StudyCoreEnvelope` (Envelope de persistência):**
  - Chave no `localStorage`: `studycore:v1`
  - Estrutura:
    ```ts
    {
      schemaVersion: 1,
      subjects: Subject[],
      assignments: Assignment[],
      assessments: Assessment[],
      studySessions: StudySession[],
      preferences: Preferences
    }
    ```

### Regras de cálculo e integridade
1. **Média ponderada da disciplina:**
   $$\text{Média} = \frac{\sum (\text{nota}_i \times \text{peso}_i)}{\sum \text{peso}_i}$$
   Considera **apenas** avaliações da disciplina com `grade !== null`.
   - Se não houver nenhuma avaliação com nota registrada, a função retorna `null` e a interface exibe `—` (travessão), **nunca** `0`.
   - Nota `0` é um valor numérico válido: entra no cálculo normalmente e pode resultar em `0,00` (distinto de `—`).
2. **Média geral:**
   Média aritmética simples das médias individuais das disciplinas **ativas** (`status === 'active'`) que possuam média não nula (`!== null`).
   - Disciplinas arquivadas e disciplinas sem avaliações lançadas não entram no cálculo.
   - Seus registros vinculados (atividades, avaliações e sessões) são preservados no histórico e no calendário com identificação visual de disciplina arquivada, mas excluídos dos indicadores referentes a disciplinas ativas (contagem de disciplinas ativas, média geral, pendências e atrasos de disciplinas ativas).
   - A interface informará explicitamente que se trata da média simples das disciplinas ativas com notas lançadas, não equivalendo necessariamente ao método oficial da universidade (como CR/IRA ponderado por carga horária).
3. **Arredondamento:** manter precisão integral em ponto flutuante durante todos os cálculos; arredondar somente na camada de apresentação (`pt-BR`, exatamente **2 casas decimais** com vírgula, ex.: `8,50`, `0,00` — decisão aprovada).
4. **Identificação de atraso:** uma atividade está atrasada se e somente se `status === 'pending'` **e** `dueDate < todayLocal` (comparação lexicográfica segura de strings `YYYY-MM-DD` geradas no fuso local). Atividades concluídas (`completed`) ou com entrega hoje (`dueDate === todayLocal`) nunca são marcadas como atrasadas.
5. **Semana corrente:** intervalo fechado de **segunda-feira a domingo** no fuso horário local do navegador (`startDate <= session.date <= endDate`).
6. **Integridade referencial e exclusão de disciplina:**
   - Bloquear exclusão de qualquer disciplina que possua atividades, avaliações ou sessões de estudo associadas. Exibir ao usuário as contagens exatas dos registros vinculados e oferecer ação direta para **arquivar** a disciplina.
   - Mesmo sem dependências, a exclusão exige confirmação explícita em diálogo acessível.
   - Não existe exclusão em cascata silenciosa.
7. **Persistência e recuperação contra falhas (R09):**
   - Nunca gravar no `localStorage` antes da conclusão bem-sucedida da hidratação inicial.
   - Se o valor lido de `studycore:v1` for JSON inválido, possuir `schemaVersion` desconhecida ou falhar na validação Zod/referencial, o estado entra em modo `corrupted`, exibindo banner de recuperação com opção de baixar o conteúdo bruto encontrado, importar um backup válido ou redefinir explicitamente mediante confirmação. **Jamais sobrescrever silenciosamente o armazenamento existente.**
   - Tratar `SecurityError` (armazenamento bloqueado) e `QuotaExceededError` com feedback claro em pt-BR, mantendo o estado em memória operacional durante a sessão e oferecendo exportação JSON imediata.
8. **Exportação e importação JSON (R08/R09):**
   - **Exportação:** gera arquivo `studycore-backup-YYYY-MM-DD.json` contendo o envelope completo `schemaVersion: 1`.
   - **Importação:** limite máximo de 5 MB; valida JSON, estrutura Zod, tipos numéricos/datas, ausência de IDs duplicados dentro de cada coleção e integridade de todos os `subjectId`. Exibe pré-visualização com contagens (disciplinas, atividades, avaliações, sessões) e exige confirmação antes de substituir o estado atual. Qualquer erro rejeita a importação e preserva 100% os dados anteriores.

---

## 5. Mapeamento Funcional e Critérios de Aceitação (R01–R10)

| ID | Módulo / Rota | Módulos e Domínio | Comportamento Obrigatório | Critérios de Aceitação Verificáveis |
|---|---|---|---|---|
| **R01** | Dashboard (`/`) | `features/dashboard`, `domain/dashboard.ts` | Exibir contagem de disciplinas ativas, atividades pendentes (destacando atrasadas), próximas entregas, média geral das disciplinas ativas com nota e minutos estudados na semana (Seg–Dom). Recalcular em tempo real após qualquer alteração. | 1) Estados vazios claros quando não há registros.<br>2) Alterar nota, concluir atividade ou lançar sessão atualiza os cards imediatamente.<br>3) Média exibe `—` se nenhuma disciplina ativa tiver nota.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R02** | Disciplinas (`/disciplinas`) | `features/subjects`, `domain/integrity.ts` | Criar, editar, arquivar/reativar e excluir disciplinas. Campos: nome (obrigatório), cor, professor (opcional), período (opcional) e status (`active`/`archived`). | 1) Formulário bloqueia nome vazio.<br>2) Exclusão de disciplina com vínculos é bloqueada com aviso de dependências e botão para arquivar.<br>3) Exclusão sem vínculos exige confirmação.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R03** | Atividades (`/atividades`) | `features/assignments`, `domain/dates.ts` | CRUD completo: disciplina, título, prazo (`YYYY-MM-DD`), prioridade (`low`/`medium`/`high`), status (`pending`/`completed`), descrição opcional. Filtros por disciplina e status (incl. atrasadas). | 1) Alternar pendente/concluída atualiza Dashboard.<br>2) Atividade pendente com `dueDate < hoje` exibe indicador visual + textual de atraso.<br>3) Filtros combinados funcionam corretamente.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R04** | Avaliações (`/avaliacoes`) | `features/assessments`, `domain/grades.ts` | CRUD completo: disciplina, título, data, nota opcional (`0–10` ou vazia/`null`) e peso (`> 0`). Exibir média ponderada por disciplina e avaliações ainda sem nota. | 1) Avaliação com nota `0` é aceita e reduz a média ponderada.<br>2) Avaliação sem nota é exibida como "Sem nota / —" e não entra no denominador.<br>3) Peso `<= 0` ou nota fora de `0–10` são rejeitados com erro legível.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R05** | Calendário (`/calendario`) | `features/calendar`, `domain/dates.ts` | Grade mensal completa, navegação mês anterior/seguinte/hoje, visualização de atividades e avaliações por data e acesso aos detalhes do dia selecionado. | 1) Navegar entre meses exibe dias e eventos corretos sem deslocamento de fuso horário.<br>2) Clicar/selecionar uma data lista entregas e avaliações daquele dia com status e disciplina.<br>3) Layout utilizável em 390px sem overflow.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R06** | Estudos (`/estudos`) | `features/study-sessions`, `domain/study.ts` | Registrar sessões manuais (data, disciplina, duração inteira positiva em minutos, notas opcionais); editar e excluir; exibir total semanal (Seg–Dom) e distribuição por disciplina. | 1) Duração `0`, negativa ou decimal é rejeitada.<br>2) Total semanal soma apenas sessões dentro da semana local corrente.<br>3) Distribuição exibe minutos totais e percentuais por disciplina.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R07** | Desempenho (`/desempenho`) | `features/performance`, `domain/grades.ts`, `domain/study.ts` | Gráficos de médias por disciplina e minutos estudados por dia da semana (Seg–Dom), acompanhados de tabelas/resumos acessíveis. Sem valores inventados. | 1) Disciplinas sem nota não são plotadas como `0` (são indicadas em resumo como sem avaliações lançadas).<br>2) Dias sem estudo na semana exibem `0 min` reais.<br>3) Tabelas HTML acessíveis espelham os dados dos gráficos.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R08** | Configurações (`/configuracoes`) | `features/settings`, `storage/backup.ts` | Seleção de tema (`claro`, `escuro`, `sistema`); exportar backup JSON; importar backup JSON com validação e confirmação; restaurar dados de demonstração fictícios; apagar todos os dados mediante confirmação explícita. | 1) Tema persiste após recarregar.<br>2) Exportação gera JSON válido com `schemaVersion: 1`.<br>3) Importação inválida exibe erro detalhado e preserva 100% dos dados atuais; importação válida pede confirmação antes de aplicar.<br>4) Botões de demo e limpeza exigem confirmação.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R09** | Persistência (`studycore:v1`) | `lib/storage`, `state/studycore-context.tsx` | Preservar dados após recarregar ou fechar a aba; versionar schema; evitar acesso em SSR; não sobrescrever dados em caso de JSON inválido ou indisponibilidade de storage. | 1) Dados criados sobrevivem a `reload`.<br>2) JSON corrompido em `studycore:v1` aciona modo de recuperação sem apagar o conteúdo.<br>3) Sem warnings de hidratação no console e com sincronização via evento `storage`.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |
| **R10** | Experiência e Acessibilidade | `components/layout`, `components/ui`, `app/globals.css`, `public/theme-init.js` | Interface responsiva (`1440×900`, `768×1024` e `390×844`) em `pt-BR`; tema claro/escuro/sistema sem flash inicial nem `dangerouslySetInnerHTML`; teclado, foco visível, `prefers-reduced-motion`, labels explícitos, feedback e estados vazios. | 1) Zero overflow horizontal nas 8 páginas funcionais em `1440×900`, `768×1024` e `390×844` (claro e escuro).<br>2) Modais/drawers restauram foco via clique de mouse e teclado (`Esc`).<br>3) Campos possuem `<label>` e erros vinculados por `aria-describedby`.<br>**Status Fase 5:** `PASS` ([QA_REPORT.md](./QA_REPORT.md)). |

> **Nota sobre contagem de rotas:** a aplicação possui **8 páginas funcionais** (`/`, `/disciplinas`, `/atividades`, `/avaliacoes`, `/calendario`, `/estudos`, `/desempenho`, `/configuracoes`) e **1 rota interna do Next.js** (`/_not-found`). A saída `10/10` exibida pelo `next build` contabiliza artefatos internos de pré-renderização do framework além dessas páginas.

---

## 6. Dependências Previstas e Estratégia de Versionamento

| Pacote | Tipo | Fase | Papel na arquitetura | Observação de compatibilidade |
|---|---|---|---|---|
| `next` | Runtime | Fase 2 | Framework App Router (interface e rotas) | Versão estável compatível com Node 24 LTS e React 19 |
| `react`, `react-dom` | Runtime | Fase 2 | Biblioteca UI | Versão `19.x` pareada com Next.js |
| `zod` | Runtime | Fase 2 | Validação de formulários e envelope JSON `studycore:v1` | Versão estável (`3.x`/`4.x`) com `error.issues` |
| `lucide-react` | Runtime | Fase 3 | Ícones consistentes e leves | Compatível com React 19 |
| `recharts` | Runtime | Fase 3 | Gráficos em `/desempenho` (R07) | Renderizar apenas no cliente pós-hidratação |
| `@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog` | Runtime | Fase 3/4 | Primitivos acessíveis para modais e confirmações | Gestão automática de foco, `Esc` e ARIA |
| `clsx`, `tailwind-merge` | Runtime | Fase 3/4 | Composição segura de classes Tailwind | Sem dependências pesadas |
| `typescript` | Dev | Fase 2 | Verificação estática `strict: true` | Versão `5.x` |
| `tailwindcss`, `@tailwindcss/postcss`, `postcss` | Dev | Fase 2 | Estilização utilitária (Tailwind CSS v4) e tokens semânticos | Alinhado ao Next.js moderno |
| `eslint`, `eslint-config-next` | Dev | Fase 2 | Lint e regras React/Next/Hooks (Flat Config) | Script `npm run lint` |
| `vitest`, `jsdom`, `axe-core` | Dev | Fase 2/5 | Testes unitários, integração DOM e auditoria automatizada de acessibilidade | Scripts `npm run test` (`56` testes aprovados) |
| `@types/node`, `@types/react`, `@types/react-dom` | Dev | Fase 2 | Tipagem TypeScript estrita | Pareados com Node 24 e React 19 |

### Scripts obrigatórios em `package.json`
- `dev`: servidor local de desenvolvimento (`next dev`)
- `build`: build de produção (`next build`)
- `start`: servidor de produção local (`next start`)
- `lint`: verificação ESLint (`next lint` ou `eslint .`)
- `typecheck`: checagem estrita sem emissão (`tsc --noEmit`)
- `test`: execução única da suíte Vitest (`vitest run`)
- `test:watch`: modo observação local (`vitest`)

### Cuidados de inicialização na Fase 2
- **Inicialização não destrutiva:** ao criar `package.json` e arquivos de configuração do Next.js na Fase 2, **não** sobrescrever `README.md`, `.gitignore`, `AGENTS.md`, `PROJECT.md`, `PROMPTS.md`, `DEVELOPMENT_LOG.md`, `docs/` ou `.agents/`.
- Todas as versões efetivamente instaladas e o `package-lock.json` serão registrados em `DEVELOPMENT_LOG.md`.

---

## 7. Experiência de Uso (UX), Identidade Visual e Acessibilidade

- **Identidade visual StudyCore:** sistema visual unificado *graphite / navy* com acento *indigo* discreto, bordas `1px` nítidas, raios contidos (`6px–8px`), zero glassmorphism ou gradientes decorativos, inspirado na clareza de dashboards profissionais modernos.
- **Tokens semânticos em `src/app/globals.css`:**
  - Claro (`:root`): `--bg-canvas: #f6f7fb`, `--bg-sidebar: #f1f4f9`, `--bg-surface: #ffffff`, `--text-primary: #0f172a`, `--text-secondary: #334155`, `--accent-primary: #4f46e5` (com texto branco nos botões primários nos dois temas).
  - Escuro (`:root.dark` e `@media (prefers-color-scheme: dark) { :root:not(.light) }`): `--bg-canvas: #0b1120`, `--bg-sidebar: #0e1629`, `--bg-surface: #111a2e`, `--text-primary: #f8fafc`, `--text-secondary: #cbd5e1`, `--accent-primary: #4f46e5`, `--chart-bar: #6366f1`.
  - Semântica de status (sempre acompanhada de texto/ícone, nunca apenas cor): `--status-danger-*`, `--status-warning-*`, `--status-success-*`.
- **Prevenção segura de flash de tema (FOUC):** arquivo estático same-origin `public/theme-init.js` carregado via `<Script src="/theme-init.js" strategy="beforeInteractive" />` do Next.js em `src/app/layout.tsx` (sem `dangerouslySetInnerHTML`, sem desabilitar regras ESLint), leitura `try/catch` somente leitura de `studycore:v1`, fallback automático via `@media (prefers-color-scheme: dark)` no CSS quando `localStorage` estiver indisponível, e sincronização contínua via `ThemeEffect.tsx` (com guarda pós-hidratação) + `src/lib/domain/theme.ts`.
- **Tokens contrastados (Fase 5):** `--text-muted` no tema claro ajustado para `#526075` (garantindo contraste >= `4,5:1` também sobre `--bg-canvas` e `--bg-sidebar`).
- **Acessibilidade e foco:** restauração determinística de foco ao fechar `ModalDialog`, `ConfirmDialog` e `MobileNavDrawer` tanto via teclado quanto via clique de mouse (`useDialogFocusRestore.ts`), e suíte automatizada com `axe-core` (`0` violações nos 8 módulos, modais e alertas), mantendo a honestidade técnica de que não se declara conformidade integral WCAG 2.1 AA sem auditoria humana completa com leitor de tela.
- **Responsividade verificada:**
  - Desktop (`1440×900`): sidebar fixa lateral (`240px`) agrupada (`Visão Geral`, `Acadêmico`, `Análise e Sistema`) + área de conteúdo `max-w-[1200px]`.
  - Tablet (`768×1024`): barra superior com drawer responsivo (`aria-controls="mobile-nav-drawer"`) e grades adaptadas sem overflow.
  - Mobile (`390×844`): KPIs 2×2 no Dashboard, links sem quebra indevida (`whitespace-nowrap`), calendário compacto com lista detalhada logo abaixo e tabelas com `overflow-x-auto`.
- **Acessibilidade:**
  - *Skip link* para `<main id="main-content">` visível ao receber foco (`Tab`).
  - Landmarks HTML5 (`<header>`, `<nav>`, `<main>`, `<aside>`).
  - Contorno de foco visível (`focus-visible:ring-2`) e suporte a `@media (prefers-reduced-motion: reduce)`.
  - Formulários com `<label htmlFor>`, indicação de campos obrigatórios, `aria-invalid`, `aria-describedby` e rótulos contextuais (`aria-label`) em ações repetidas.
  - *Nota de honestidade técnica (conforme `SKILL.md`):* foram verificados contraste, teclado, foco, landmarks, labels, tabelas equivalentes e responsividade no navegador; não se declara conformidade WCAG AA integral sem auditoria formal completa com leitor de tela e suíte automatizada dedicada.

---

## 8. Segurança, Privacidade e Boas Práticas

- **Privacidade por padrão:** todos os dados acadêmicos residem exclusivamente no navegador do estudante (`localStorage`). Nenhuma chamada de rede de telemetria, analytics ou envio de dados externos.
- **Proteção contra dados pessoais públicos:** os dados de demonstração conterão exclusivamente nomes de disciplinas, professores e datas fictícias claramente identificados como *"Dados de demonstração (fictícios)"*. Nenhum nome real ou RA de estudante aparecerá no código, capturas ou documentação pública.
- **Defesa contra XSS e injeção:** proibição de `dangerouslySetInnerHTML`, sanitização/validação estrita de cores hex e limites de tamanho em todos os campos de texto via Zod.
- **Segurança na importação JSON:** rejeição de arquivos acima de 5 MB, parsing protegido em `try/catch`, validação estrutural estrita (impedindo poluição ou campos inválidos), checagem de unicidade de IDs e integridade referencial antes de qualquer substituição de estado.
- **Higiene de repositório:** `.gitignore` já protege `.env*`, `node_modules/`, `.next/`, `private/` e artefatos temporários; verificação obrigatória antes de qualquer commit ou push futuro (Fases 6 e 7).

---

## 9. Estratégia de Testes e Validação

### Testes automatizados (`Vitest`) — Fases 2 e 5
1. **Domínio de notas (`grades.ts`):**
   - Média ponderada com pesos iguais e pesos diferentes.
   - Nota `0` tratada como válida (média `0,0`, diferente de `—`).
   - Avaliações com `grade: null` ignoradas no numerador e no denominador; retorno `null` quando todas são `null`.
   - Média geral considerando apenas disciplinas **ativas** com média não nula (ignorando arquivadas e sem notas).
   - Precisão preservada até a etapa de formatação.
2. **Domínio de datas e prazos (`dates.ts`):**
   - Validação de `YYYY-MM-DD` real (rejeitar `2026-02-30`, `2026-13-01`, formatos inválidos).
   - Cálculo de atraso estrito (`pending` com `dueDate < today`); entrega hoje não atrasada; concluída no passado não atrasada.
   - Limites da semana (segunda a domingo no fuso local), incluindo domingos, virada de mês e virada de ano.
3. **Domínio de estudos (`study.ts`):**
   - Soma semanal filtrada para Seg–Dom; quebra diária dos 7 dias; distribuição por disciplina.
4. **Integridade referencial (`integrity.ts`):**
   - Contagem de vínculos por disciplina; bloqueio de exclusão quando houver atividades, avaliações ou sessões; liberação quando vazia.
5. **Validação e persistência (`schemas.ts`, `local-storage.ts`, `backup.ts`):**
   - Rejeição de JSON malformado, `schemaVersion` diferente de `1`, IDs duplicados, `subjectId` órfão, `grade < 0` ou `> 10`, `weight <= 0`, `durationMinutes <= 0` ou não inteiro.
   - Preservação do estado anterior em erro de importação e não sobrescrita de dados corrompidos no carregamento inicial.
   - Simulação de `localStorage` indisponível (`SecurityError`) e quota excedida (`QuotaExceededError`).

### Verificações estáticas e de build (Fases 2, 3, 4 e 5)
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run build`

### Validação ponta a ponta no navegador (Fases 4 e 5)
Com a aplicação rodando localmente (`next dev` ou `next start`) e utilizando o subagente `browser`:
- Criar disciplina, atividade (inclusive atrasada e concluída), avaliação com nota `0` e avaliação sem nota (`—`), e sessão de estudo.
- Validar recálculo imediato no Dashboard, exibição no Calendário e consistência nos gráficos/tabelas de Desempenho.
- Recarregar a página e confirmar persistência em `studycore:v1`.
- Exportar backup JSON, testar importação inválida (confirmar preservação dos dados) e importação válida.
- Alternar temas (`claro`, `escuro`, `sistema`).
- Inspecionar viewports **desktop (`1440×900`)** e **mobile (`390×844`)** quanto a overflow horizontal, navegação, foco visível, erros de console e hidratação.
- Registrar capturas reais em `docs/evidence/screenshots/` com descrição em `DEVELOPMENT_LOG.md`.

---

## 10. Riscos, Mitigações e Decisões Aprovadas

### Riscos técnicos identificados
1. **Acesso à rede durante `npm install`:** bloqueado dentro do sandbox padrão. *Mitigação:* execução isolada de `npm install` fora do sandbox ou no terminal local, preservando `package-lock.json`.
2. **Fontes externas no build Next.js:** `next/font/google` pode falhar sem conexão de rede em build. *Mitigação:* utilizar fontes de sistema ou arquivos locais.
3. **Configuração Git e publicação:** `gh` CLI ausente e `git user.name`/`user.email` não configurados no ambiente observado. *Mitigação:* solicitar identidade Git ao estudante antes de registrar commits locais e usar `git push` padrão ou instruções manuais na Fase 7.
4. **Recharts com SSR/React 19:** gráficos responsivos (`ResponsiveContainer`) podem gerar avisos de dimensão inicial em SSR. *Mitigação:* isolar gráficos em componente cliente montado após hidratação, com altura explícita no contêiner.

### Decisões aprovadas pelo estudante (2026-11-29)
1. **Node.js 24 LTS:** utilizar **Node.js 24 LTS** com `npm` (não usar Node.js 20, cujo ciclo de suporte foi encerrado). Documentado em `.nvmrc` e `package.json`.
2. **Rotas em português brasileiro:** utilizar URLs em pt-BR (`/disciplinas`, `/atividades`, `/avaliacoes`, `/calendario`, `/estudos`, `/desempenho`, `/configuracoes`), mantendo identificadores, arquivos de implementação e código-fonte em inglês.
3. **Precisão das médias:** exibir médias com **duas casas decimais** e vírgula como separador decimal (ex.: `8,50`, `0,00`), preservando precisão integral durante todos os cálculos.
4. **Disciplinas arquivadas:** preservar atividades, avaliações e sessões vinculadas no histórico e calendário com identificação visual de arquivada, excluindo-as dos indicadores referentes a disciplinas ativas.
5. **Dados demonstrativos:** iniciar com aplicação vazia e oferecer carregamento opcional (opt-in) de dados fictícios mediante ação explícita do usuário.
6. **Git local:** inicializar o repositório local já na Fase 2 (sem remoto nem push) e solicitar nome/e-mail ao estudante caso a identidade Git não esteja configurada, sem inventar dados pessoais.

---

## 11. Roteiro de Execução por Fases (Gates de `PROMPTS.md`)

| Fase | Nome | Objetivo Principal | Gate de Aprovação |
|---|---|---|---|
| **1** | Planejamento | Inspecionar ambiente, definir arquitetura, plano e riscos em `docs/IMPLEMENTATION_PLAN.md` e registrar em `DEVELOPMENT_LOG.md`. | Revisão do plano e resposta às 6 decisões pelo estudante. |
| **2** | Fundação e domínio | Inicializar Next.js + TS strict + Tailwind (sem sobrescrever docs), criar tipos, domínio puro, validação Zod, persistência `studycore:v1`, scripts e testes unitários. | `lint`, `typecheck`, `test` e `build` verdes + revisão do estudante. |
| **3** | Funcionalidades | Implementar fluxos R01–R09 completos, estados vazios, dados demo opt-in e persistência após reload. | Fluxos R01–R09 operando + revisão do estudante. |
| **4** | Design e acessibilidade | Aplicar identidade graphite/navy + índigo, temas claro/escuro/sistema, responsividade desktop/mobile, foco e revisão visual no navegador. | Inspeção desktop/mobile + capturas reais + revisão do estudante (`Aprovada com ressalvas`). |
| **5** | Testes e correções | Auditar R01–R10 ponta a ponta (nota 0, sem nota, atraso, calendário, backup/restore inválido e válido, storage corrompido, multi-aba, a11y, produção), corrigir falhas reais e retestar. | `docs/QA_REPORT.md` + `56` testes + `next start` + revisão do estudante (`Aprovada`). |
| **6** | Preparação da entrega | Consolidar versão local `1.0.0`, `README.md`, `CHANGELOG.md`, `docs/RELEASE_CHECKLIST.md`, evidências sanitizadas e teste reproduzível em cópia limpa. | Artefatos da release `1.0.0` + verificação `npm ci` -> `npm run start` (`Aprovada`). |
| **7** | Publicação no GitHub | Criar `LICENSE` (MIT, `Copyright (c) 2026 ZpkDxGames`), sincronizar metadados/documentos da `1.0.0` e entregar roteiro para publicação manual em `ZpkDxGames/StudyCore` (`main`). | Workspace final `1.0.0` verificado (`Handoff local concluído; publicação manual pelo operador`). |
| **6** | Preparação da entrega | Atualizar `README.md`, revisar `.gitignore` (zero dados pessoais/segredos), organizar capturas finais e preparar Git local (sem push). | Relatório final de validação + autorização explícita para publicar. |
| **7** | Publicação | Publicar somente no repositório GitHub autorizado, sem force push, e validar link público. | Autorização explícita com dono/repositório + confirmação do link. |
| **8** | Diário de Bordo | Gerar `docs/DIARIO_DE_BORDO.md` com base estrita nas evidências reais para revisão e reflexão pessoal do estudante. | Revisão final pelo estudante antes da entrega acadêmica. |
