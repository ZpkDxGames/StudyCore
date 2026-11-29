# StudyCore Design System 2.0 — *Graphite Precision & Architectural Light*

> **Versão:** `v1.1.0` (Milestone 2 em `feature/ui-revamp`)  
> **Direção aprovada:** Direção A — *Graphite Precision* (Escuro) + Modo Claro Arquitetônico Neutro calibrado independentemente  
> **Implementação fonte:** [globals.css](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/app/globals.css), [layout.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/app/layout.tsx), [src/components/ui](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/index.ts)

---

## 1. Filosofia Visual e Princípios

1. **Hierarquia por superfície e traço fino (`1px`), não por peso decorativo:** Cartões e painéis usam superfícies tonais discretas e bordas precisas (`--border-subtle` / `--border-hairline`) em vez de sombras pesadas ou gradientes genéricos.
2. **Calibração independente Claro/Escuro:** O modo escuro utiliza grafite neutro (`#09090B` / `#121215`) sem matizes azulados cansativos, enquanto o modo claro utiliza papel arquitetônico (`#FAFAFA` / `#FFFFFF`) com separação estrutural clara (`#F4F4F5`).
3. **Contenção cromática:** O índigo técnico (`#4F46E5` em CTAs, `#A5B4FC` / `#4338CA` em destaques de texto) é reservado a ações primárias, estado ativo discreto e eixos de foco, deixando as cores definidas pelo estudante exclusivas para identificar cada disciplina.
4. **Honestidade técnica local-first:** Nenhum dado sintético, tendência fabricada ou elemento sem ação real é exibido. Valores numéricos alinhados em tabela utilizam `Geist Mono` de maneira seletiva.

---

## 2. Tokens de Cor e Razão de Contraste Verificada

Todas as combinações principais foram verificadas matematicamente e automatizadas em [a11y-axe.test.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/tests/integration/a11y-axe.test.tsx) (`>= 4,5:1`).

### 2.1 Modo Claro (*Architectural Light Mode* — `:root`)

| Token CSS | Valor | Papel | Contraste verificado |
|---|---|---|---|
| `--bg-canvas` | `#fafafa` | Fundo estrutural principal | Base |
| `--bg-sidebar` | `#f4f4f5` | Trilho lateral e superfícies secundárias | Base |
| `--bg-surface` | `#ffffff` | Cartões, formulários e tabelas | Base |
| `--bg-surface-subtle` | `#f4f4f5` | Barras internas, tracks segmentados e rodapés | Base |
| `--bg-surface-elevated` | `#ffffff` | Diálogos, drawers e segmento ativo | Base |
| `--bg-surface-hover` | `#ececef` | Realce sutil de hover/ativo | Base |
| `--border-hairline` | `#ececef` | Divisores internos de tabela/strip | Estrutural |
| `--border-subtle` | `#e4e4e7` | Borda padrão de painéis | Estrutural |
| `--border-strong` | `#d4d4d8` | Bordas de inputs e botões outline | Controle |
| `--text-primary` | `#09090b` | Títulos, métricas e texto principal | `19,06:1` (canvas) · `19,90:1` (surface) |
| `--text-secondary` | `#3f3f46` | Corpo secundário e navegação | `10,44:1` (surface) |
| `--text-muted` | `#52525b` | Metadados, legendas e eixos | `7,41:1` (canvas) · `7,73:1` (surface) · `7,03:1` (sidebar) |
| `--accent-primary` | `#4f46e5` | Ação primária (CTA com texto `#ffffff`) | `6,29:1` (`#ffffff` sobre `#4f46e5`) |
| `--accent-text` | `#4338ca` | Links e números em destaque | `7,42:1` (surface) |
| `--accent-soft-bg` / `-text` | `#eef2ff` / `#3730a3` | Realces contextuais | `8,88:1` |
| `--chart-bar` | `#4f46e5` | Barras do histograma e métricas | `>= 3:1` (não textual) |

### 2.2 Modo Escuro (*Graphite Precision* — `:root.dark` & `prefers-color-scheme: dark`)

| Token CSS | Valor | Papel | Contraste verificado |
|---|---|---|---|
| `--bg-canvas` | `#09090b` | Fundo grafite profundo | Base |
| `--bg-sidebar` | `#0d0d10` | Trilho lateral estrutural | Base |
| `--bg-surface` | `#121215` | Superfície de cartões e painéis | Base |
| `--bg-surface-subtle` | `#18181b` | Tracks segmentados e barras auxiliares | Base |
| `--bg-surface-elevated` | `#1e1e22` | Modais, alertas elevados e pílula ativa | Base |
| `--bg-surface-hover` | `#1f1f24` | Hover e item de menu selecionado | Base |
| `--border-hairline` | `#1d1d22` | Divisores internos finos | Estrutural |
| `--border-subtle` | `#242429` | Borda padrão de superfícies | Estrutural |
| `--border-strong` | `#34343d` | Bordas de controles e inputs | Controle |
| `--text-primary` | `#fafafa` | Títulos, métricas e texto principal | `19,06:1` (canvas) · `17,91:1` (surface) |
| `--text-secondary` | `#d4d4d8` | Descrições e itens de lista | `12,65:1` (surface) |
| `--text-muted` | `#a1a1aa` | Rótulos auxiliares e metadados | `7,76:1` (canvas) · `7,30:1` (surface) · `7,57:1` (sidebar) · `6,91:1` (subtle) |
| `--accent-primary` | `#4f46e5` | CTA primário com texto `#ffffff` (evita `#6366f1` que cai para `4,47:1`) | `6,29:1` (`#ffffff` sobre `#4f46e5`) |
| `--accent-text` | `#a5b4fc` | Links, indicador ativo e números de destaque | `9,38:1` (surface) |
| `--chart-bar` / `--focus-ring` | `#818cf8` | Barras do histograma e anel de foco | Alta legibilidade sobre grafite |

---

## 3. Tipografia Local (`geist@1.9.2`)

A tipografia é empacotada integralmente via pacote `geist` (`geist/font/sans` e `geist/font/mono`) utilizando `next/font/local` em [layout.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/app/layout.tsx), garantindo **zero chamadas externas em tempo de execução** e compatibilidade total com builds `--webpack` offline.

| Família | Variável CSS | Uso recomendado |
|---|---|---|
| `Geist Sans` | `--font-geist-sans` | Toda a navegação, títulos, rótulos, descrições, diálogos e ações. |
| `Geist Mono` | `--font-geist-mono` + `.tabular-nums` | Uso **seletivo** para métricas do `MetricStrip`, médias (`6,00`), datas/prazos (`29/11/2026`), durações (`4h 30min`, `270 min`), passos numerados (`01`–`03`) e chave `studycore:v1`. |

---

## 4. Identidade Visual Própria (`StudyCoreMark` & Favicon)

- **Componentes:** [BrandMark.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/BrandMark.tsx) e ícone estático [icon.svg](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/app/icon.svg).
- **Geometria:** Hexágono arquitetônico facetado (estrutura acadêmica) envolvendo um prisma central em índigo (`#4F46E5` com faceta luminosa `#A5B4FC` / `#818CF8`), sobre placa escura `#09090B` com borda `1px` `#27272A`.
- **Regras:** Substitui ícones genéricos de capelo/emoji; mantém legibilidade integral em `16×16 px` (favicon), `28×28 px` (Sidebar/Header mobile) e `32–40 px` (onboarding).

---

## 5. Layout, Espaçamento, Elevação e Movimento

- **Shell estrutural:** Sidebar fixa `232 px` (`lg+`), Header `sticky` de `52 px` com divisor `1px` e container principal `max-w-[1240px]` com padding responsivo (`px-4 py-5 sm:px-6 sm:py-6 lg:px-8`).
- **Raio padrão:** `rounded-lg` (`8px`) para contêineres e `rounded-md` (`6px`) para botões, inputs e pílulas segmentadas.
- **Alvos táteis:** Navegação no `MobileNavDrawer` (`44 px`), toggle do menu mobile (`44×44 px`), botões de ação rápida (`min-h-9`), e quebra segura de rótulos longos em `320 px` (`whitespace-normal text-center sm:whitespace-nowrap`).
- **Movimento:** `--motion-fast: 120ms`, `--motion-base: 160ms`, com supressão automática em `@media (prefers-reduced-motion: reduce)`.

---

## 6. Catálogo de Primitivos Compartilhados

| Grupo | Primitivo / Arquivo | Finalidade |
|---|---|---|
| Identidade | [BrandMark.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/BrandMark.tsx) | Símbolo SVG autoral `StudyCoreMark` e marca combinada (`sm`/`md`/`lg`). |
| Cabeçalhos | [PageHeader.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/PageHeader.tsx), [SectionHeader.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/SectionHeader.tsx) | Hierarquia editorial de página e cabeçalho padronizado de painéis/listas. |
| Métricas e Dados | [MetricStrip.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/MetricStrip.tsx), [ChartSurface.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/ChartSurface.tsx) | Faixa unificada de 4 indicadores com divisores `1px` e moldura consistente para gráficos. |
| Controles e Estado | [Button.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/Button.tsx), [SegmentedControl.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/SegmentedControl.tsx), [StatusIndicator.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/StatusIndicator.tsx), [Badge.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/Badge.tsx), [FormControls.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/FormControls.tsx) | Ações primárias/secundárias, `IconButton`, controle segmentado `Claro \| Escuro \| Sistema`, indicadores discretos e campos validados. |
| Superfícies e Feedback | [Card.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/Card.tsx), [AlertBanner.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/AlertBanner.tsx), [EmptyState.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/EmptyState.tsx), [LoadingSkeleton.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/LoadingSkeleton.tsx) | Contêineres, alertas de armazenamento (`QA-001`), estados vazios e skeletons alinhados. |
| Diálogos e Shell | [ModalDialog.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/ModalDialog.tsx), [ConfirmDialog.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/ui/ConfirmDialog.tsx), [AppShell.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/layout/AppShell.tsx), [Sidebar.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/layout/Sidebar.tsx), [Header.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/layout/Header.tsx), [MobileNavDrawer.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/layout/MobileNavDrawer.tsx), [NavigationItem.tsx](file:///Users/tonim/Documents/School%20Projects/AI%20Prompt%20Subject/StudyCore/src/components/layout/NavigationItem.tsx) | Diálogos acessíveis com restauração de foco e casca responsiva completa. |
