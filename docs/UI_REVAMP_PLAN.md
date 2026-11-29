# Plano de Reconstrução de Design & UI/UX — StudyCore v1.1.0

**Data:** 2026-11-29 (UTC-03:00)  
**Branch de trabalho:** `feature/ui-revamp` (ramificada da `main` em `4804a34` — StudyCore v1.0.0)  
**Marco atual:** Milestone 1 — Descoberta, Auditoria Visual e Direção Criativa (aguardando aprovação do operador antes do Milestone 2)  
**Referência de produção auditada:** `http://localhost:3000` (`next start` local da tag/estado v1.0.0) e referência declarada `https://study-core-eight.vercel.app/`

---

## 1. Resumo executivo

O **StudyCore v1.0.0** entrega um núcleo funcional sólido: todos os requisitos `R01–R10` operam sem backend externo, com persistência versionada `studycore:v1`, cálculos acadêmicos precisos, recuperação de armazenamento corrompido (`QA-001`), sincronização entre abas (`QA-002`) e `56` testes aprovados. Contudo, a auditoria visual e experiencial da versão atual revela que a interface ainda reproduz padrões genéricos de painel administrativo: excesso de cartões idênticos com bordas suaves repetitivas, densidade mal distribuída, título e ação primária dissociados verticalmente, acúmulo de badges competitivos, tipografia genérica de sistema sem cadência editorial e falhas pontuais de responsividade em telas de `320px` e `390px`.

Este documento define o plano integral de reconstrução visual e de experiência para o **StudyCore v1.1.0**, conduzido sem alterar regras de domínio, contratos de dados (`studycore:v1`), validações Zod ou os `56` testes existentes. A direção recomendada — **Direção A (Graphite Precision)** com modo claro neutro arquitetônico calibrado de forma independente — transforma o produto em uma ferramenta diária de produtividade acadêmica com precisão tipográfica (`Geist Sans` e `Geist Mono`), símbolo geométrico próprio, hierarquia assimétrica e ergonomia consistente de `1920×1080` a `320×568`.

---

## 2. Diagnóstico da interface existente

A inspeção ao vivo da versão `1.0.0` em servidor local de produção (`next start`, `http://localhost:3000`) nos viewports `1440×900`, `768×1024`, `390×844` e `320×568` (temas claro e escuro, estados vazio e populado com dados demonstrativos fictícios) evidenciou os seguintes problemas reais:

1. **Estética genérica baseada em cartões uniformes ("card soup"):** o Dashboard repete 4 cartões KPI visualmente idênticos sobre 2 cartões simétricos `50/50`, sem ponto focal nem diferenciação entre métrica principal, fluxo de ação urgente e visão analítica.
2. **Identidade visual diluída:** uso do ícone genérico `GraduationCap` do Lucide no cabeçalho da sidebar, ausência de símbolo geométrico próprio e falta de favicon customizado da marca StudyCore.
3. **Tema escuro azulado genérico (`#0b1120` / `#111a2e`):** a paleta navy saturada atual confere aspecto de template SaaS comum em vez da sobriedade neutra grafite de ferramentas profissionais modernas.
4. **Espaço morto vertical e horizontal mal aproveitado:**
   - No Dashboard vazio (`1440×900`), a caixa tracejada (`1136×253 px`) ocupa apenas **`29,98%`** da altura útil de `main` (`844 px`), deixando **`567 px` (67,18%)** de área vazia abaixo e `344 px` vazios em cada lateral interna do card.
   - Em `/configuracoes`, o contêiner `max-w-3xl` alinhado à esquerda (`768 px`) deixa **`385 px` de margem direita inerte** dentro de `main` (`1185 px`).
5. **Dissociação espacial entre contexto e ação primária:** em `/avaliacoes`, o botão primário `+ Nova avaliação` é empurrado para **`y = 374,5 px`** (`+369 px` abaixo do `<h1>`); em `/estudos`, `+ Registrar sessão` cai para **`y = 552 px`** (`+546,5 px` abaixo do `<h1>`), obrigando o estudante a rolar ou varrer cartões sumários antes de localizar a ação principal.
6. **Saturação de badges ("badge soup"):** `/atividades` renderiza **`11` pílulas `<Badge>` para apenas `5` tarefas** (até `3` badges competindo na mesma linha).
7. **Defeito real de quebra no mobile `390×844` (Dashboard):** em `Próximas entregas`, o item `"Lista 3 — Integrais Múltiplas"` usa `flex-wrap` com bolinha colorida + `.truncate`, fazendo o título quebrar para a linha 2 e deixando o **ponto colorido de `10×10 px` órfão sozinho na linha 1 (`y = 497,5 px`)**.
8. **Overflow horizontal real no mobile compacto `320×568` (`/configuracoes`):** o botão `"Restaurar dados demonstrativos (fictícios)"` (com `whitespace-nowrap`) mede **`335,31 px`** dentro de um cartão de `273 px`, **vazando horizontalmente além do cartão e do viewport de `320 px`**. No mesmo viewport, a primeira tabela de `/desempenho` mede `304,5 px` dentro de `239 px`, exigindo rolagem horizontal interna.
9. **Alvos de toque reduzidos no mobile (`< 36 px`):** em `390×844`, botões de ação (`Concluir`, `Editar`, `Excluir`, `Arquivar`, toggle de tema no header, controles `Anterior`/`Hoje`/`Próximo` e checkboxes de conclusão em `/atividades`) medem `32 px` de altura, as abas de filtro de `/disciplinas` medem `28 px` e os dias de `/calendario` em `320 px` caem para `31,8 px` de largura.
10. **Inconsistências pontuais de texto e semântica visual:**
    - `/configuracoes` expõe `"Estado: ready"` (termo técnico em inglês dentro de interface `pt-BR`).
    - `/calendario` exibe legenda ambígua `"Hoje / Avaliação"` para uma única cor roxa, apesar de representarem conceitos distintos, e trunca severamente os títulos das `10` pílulas nas células de `98,9 px`.
    - `/desempenho` plota apenas `2` barras de `56 px` em um SVG de `1079 px` com grandes áreas vazias, rótulos truncados no eixo X (`"Cálculo II (Demons…"`) e legendas de tabela em jargão técnico (`"Tabela acessível — ..."`).
    - Ao executar `"Apagar tudo"` em `/configuracoes`, o envelope volta para `theme: "system"`, podendo inverter abruptamente o tema claro do usuário para escuro caso o SO esteja em modo escuro.

---

## 3. Fragilidades visuais por módulo

### Application Shell (`Sidebar`, `Header`, `MobileNavDrawer`)
- O header superior (`56 px`) exibe título, subtítulo longo e apenas o botão cíclico de tema (`Tema: Claro`), desperdiçando a área direita nobre que deveria abrigar ações contextuais ou um seletor claro sem ciclos cegos.
- O footer da sidebar reserva `pb-14` apenas para desviar de badges flutuantes de desenvolvimento; em produção, gera um vão assimétrico no rodapé da barra lateral.

### Dashboard (`/`)
- Quatro KPI cards idênticos em peso visual dão o mesmo destaque a `"Disciplinas ativas"` e `"Média das ativas"`.
- A lista `Próximas entregas` compete visualmente com `Resumo por disciplina ativa` em cartões idênticos, sem visualização integrada do ritmo semanal de estudo (dados reais já calculados por `calculateDailyStudyBreakdown`) e com quebra órfã do indicador colorido em `390×844`.

### Disciplinas (`/disciplinas`)
- Cartões 2×2 com 4 sub-células (`Média`, `Pendentes`, `Avaliações`, `Estudo`) e 3 botões repetidos criam ruído vertical quando há muitas disciplinas; em `320 px`, os botões quebram para duas linhas por cartão e as abas de filtro envolvem duas linhas (`h = 44 px`).

### Atividades (`/atividades`)
- Mistura badge de status (`Pendente` / `Atrasada` / `Concluída`), badge de prioridade e badge de arquivada como pílulas retangulares uniformes (`11` badges em `5` linhas), reduzindo a legibilidade rápida da urgência real.

### Avaliações (`/avaliacoes`)
- O bloco `"Médias ponderadas por disciplina"` forma uma grade separada de cartões acima dos filtros e do botão `+ Nova avaliação`, deslocando a ação primária para `y = 374,5 px` e repetindo dados que poderiam compor um cabeçalho analítico compacto acoplado ao livro de notas tabular.

### Calendário (`/calendario`)
- Células desktop com pílulas de `80,95 px` cortam títulos acadêmicos relevantes (`"Seminário..."`, `"Trabalho P..."`); legenda única `"Hoje / Avaliação"` gera ambiguidade; células em `320 px` (`31,8×56 px`) ficam abaixo da largura mínima confortável para toque.

### Estudos (`/estudos`)
- O botão `+ Registrar sessão` está a `546,5 px` abaixo do título da página; a seção de distribuição usa barras horizontais isoladas sem vínculo direto com o ritmo diário Seg–Dom; todas as sessões repetem badges roxas para duração.

### Desempenho (`/desempenho`)
- Altura total excessiva (`1636,9 px` com apenas 4 disciplinas de exemplo); gráficos de barras muito esparsos (`2` barras soltas em `1079 px`), títulos técnicos de acessibilidade visíveis nas captions das tabelas (`"Tabela acessível — ..."`) e tabela 1 exigindo scroll horizontal em `320 px`.

### Configurações (`/configuracoes`)
- Bloco alinhado à esquerda com `385 px` vazios à direita no desktop; badge `"Estado: ready"` em inglês; seleção de tema em 3 cartões altos desproporcionais; botão `"Restaurar dados demonstrativos (fictícios)"` causando **overflow real em `320 px`** (`335,31 px > 320 px`).

---

## 4. Direções criativas propostas

### Direção A — *Graphite Precision*
Workspace técnico de alta precisão visual, inspirado na clareza funcional de **Linear**, **Vercel** e **Raycast** sem copiar seus ativos:
- **Paleta:** escala neutra fria quase acromática no modo escuro (`#09090B` canvas, `#121215` superfície primária, `#18181B` elevada, bordas hairline `#242429`) e modo claro luminoso em zinco/papel puro (`#FAFAFA` canvas, `#FFFFFF` superfície, `#F4F4F5` sidebar, bordas `#E4E4E7`), com acento índigo contido exclusivamente em foco, seleção ativa e ações primárias.
- **Tipografia:** `Geist Sans` para leitura estrutural e `Geist Mono` tabular para notas (`7,50`), prazos (`27/11/2026`), pesos, durações (`4h 30min`) e chaves de armazenamento.
- **Ergonomia:** cabeçalho de módulo unificado com ação primária no topo, separação por divisórias sutis `1px` em vez de cartões aninhados, indicadores de prioridade/status compactos e gráficos integrados aos blocos de dados.

### Direção B — *Academic Editorial*
Ambiente calmo com caráter de caderno editorial universitário, inspirado na serenidade documental do **Notion**:
- **Paleta:** fundos quentes marfim/pedra (`#FAF9F6` claro, `#141312` carvão quente escuro) com contrastes em carvão profundo e realces em azul cobalto/ardósia.
- **Tipografia:** títulos de página em estilo editorial mais amplo com subtítulos longos, entrelinhas mais abertas (`1.6`) e divisões em colunas generosas de respiro.
- **Ergonomia:** menor densidade por tela, maior ênfase em cartões descritivos e listas arejadas, privilegiando leitura contemplativa no tema claro em detrimento da compacidade tabular.

---

## 5. Avaliação comparativa

| Critério | Direção A — *Graphite Precision* | Direção B — *Academic Editorial* | Análise de Mérito |
|---|---|---|---|
| **Diferenciação de marca** | **Alta** (identidade precisa, técnica e autoral) | Média-Alta (risco de aproximação visual ao Notion) | Direção A projeta software comercial dedicado sem parecer template de documento. |
| **Legibilidade** | **Muito alta** (`19,06:1` no texto principal em ambos os temas) | Alta no claro; menor nitidez tabular no escuro quente | Neutros puros em `Geist Sans`/`Mono` favorecem contraste limpo. |
| **Densidade informacional** | **Excelente** (equilibra KPIs, listas e tabelas no 1º viewport) | Baixa-Média (empurra ações e registros abaixo da dobra) | Direção A resolve diretamente o excesso de altura em `/desempenho`, `/estudos` e `/avaliacoes`. |
| **Acessibilidade** | **Excelente** (hairlines nítidas, sem gradientes, foco de alto contraste) | Boa (mas contraste quente exige ajuste fino de bordas) | Fácil garantia de `>= 4,5:1` em texto e `>= 3:1` em controles. |
| **Adaptabilidade mobile** | **Excelente** (tabelas estruturadas se convertem em linhas limpas) | Boa (blocos largos ocupam altura excessiva em `320 px`) | Direção A mantém cabeçalhos compactos e navegação veloz no celular. |
| **Manutenibilidade** | **Excelente** (tokens CSS enxutos + primitivas previsíveis) | Boa | Menos variações decorativas reduzem regressões de tema. |
| **Uso acadêmico diário** | **Excelente** (rápida varredura de notas, prazos e horas) | Muito boa para leitura; menos ágil para cadastro frequente | Estudantes consultam prazos e médias rapidamente entre aulas. |

---

## 6. Filosofia de design selecionada

**Escolha definitiva:** **Direção A — *Graphite Precision* com Modo Claro Neutro Arquitetônico Calibrado Independentemente**.

Em vez de misturar estilos incompatíveis, a interface consolida uma estética disciplinada e coesa baseada em quatro pilares:
1. **Superfícies por camadas tonais + hairlines `1px`:** abandonar sombras pesadas e caixas aninhadas em favor de contraste sutil de luminosidade entre canvas, sidebar e superfície principal.
2. **Hierarquia guiada por ação e dado real:** trazer a ação primária de cada módulo para o cabeçalho da página (alinhada ao `<h1>`), eliminando a necessidade de rolar painéis antes de cadastrar um registro.
3. **Sinal sem ruído:** substituir a explosão de badges retangulares por pontos de cor semânticos e rótulos tipográficos diretos, reservando badges em pílula para exceções críticas (`Atrasada`, `Arquivada`, alerta de erro).
4. **Precisão tabular para dados quantitativos:** alinhar notas, pesos, datas e durações com `tabular-nums` e `Geist Mono`, tornando comparações acadêmicas instantâneas.

---

## 7. Sistema de cores proposto (Design System 2.0)

Ambos os temas foram projetados independentemente (não por simples inversão matemática) e auditados matematicamente quanto às razões de contraste WCAG 2.1:

### Modo Escuro (*Graphite Precision* — referência `#09090B`)

| Token semântico | Valor Hex / RGBA | Uso principal | Contraste verificado |
|---|---|---|---|
| `--bg-canvas` | `#09090B` | Fundo base da aplicação | Referência base escuro |
| `--bg-sidebar` | `#0D0D10` | Navegação lateral e cabeçalho móvel | Separação sutil `1px` |
| `--bg-surface` | `#121215` | Superfícies primárias, tabelas, painéis | `17,91:1` com `--text-primary` |
| `--bg-surface-subtle` | `#18181B` | Cabeçalhos de tabela, células inativas | `6,91:1` com `--text-muted` |
| `--bg-surface-elevated` | `#1E1E22` | Modais, alertas, popovers, tooltips | Elevação sem ruído |
| `--bg-surface-hover` | `#222227` | Estado hover em linhas e itens de menu | Resposta tátil discreta |
| `--border-subtle` | `#242429` | Divisórias `1px` e bordas de seção | Estrutura precisa |
| `--border-strong` | `#34343D` | Bordas de inputs, selects e botões outline | Controle nítido |
| `--text-primary` | `#FAFAFA` | Títulos, valores KPI, texto principal | `19,06:1` em canvas / `17,91:1` em surface |
| `--text-secondary` | `#D4D4D8` | Texto de suporte e colunas secundárias | `12,65:1` em surface |
| `--text-muted` | `#A1A1AA` | Metadados, subtítulos e legendas | `7,76:1` em canvas / `7,30:1` em surface |
| `--accent-primary` | `#4F46E5` | Botões primários (com texto `#FFFFFF`) | `6,29:1` (`#FFFFFF / #4F46E5`) |
| `--accent-hover` | `#4338CA` | Hover do botão primário | `>= 7,5:1` com `#FFFFFF` |
| `--accent-highlight` | `#818CF8` | Links, anel de foco e barras de destaque | `6,67:1` sobre `#09090B` |
| `--accent-soft-text` | `#A5B4FC` | Rótulos ativos e acentos textuais | `9,38:1` sobre `#121215` |
| `--accent-soft-bg` | `rgb(99 102 241 / 0.14)` | Fundo do item ativo da sidebar | Sutil e legível |
| `--chart-bar` | `#818CF8` | Série padrão dos gráficos | Alto recorte sobre `#121215` |
| `--chart-grid` | `#242429` | Linhas de grade horizontais | Discreto, não compete |
| `--chart-axis` | `#A1A1AA` | Rótulos e ticks dos eixos | `7,30:1` sobre `#121215` |

### Modo Claro (*Architectural Light* — calibrado independentemente)

| Token semântico | Valor Hex / RGBA | Uso principal | Contraste verificado |
|---|---|---|---|
| `--bg-canvas` | `#FAFAFA` | Fundo base claro neutro | Referência base claro |
| `--bg-sidebar` | `#F4F4F5` | Sidebar e faixas de agrupamento | Contraste sutil com canvas |
| `--bg-surface` | `#FFFFFF` | Superfícies de trabalho e listas | `19,90:1` com `--text-primary` |
| `--bg-surface-subtle` | `#F4F4F5` | Cabeçalhos de tabela e estados inativos | `7,03:1` com `--text-muted` |
| `--bg-surface-elevated` | `#FFFFFF` | Modais, menus e tooltips | Sombra ambiental mínima |
| `--bg-surface-hover` | `#ECECEF` | Hover em linhas, botões outline e itens | Feedback imediato |
| `--border-subtle` | `#E4E4E7` | Divisórias internas e bordas estruturais | Hairlines `1px` limpas |
| `--border-strong` | `#D4D4D8` | Bordas de controles e inputs | Definição clara em campo branco |
| `--text-primary` | `#09090B` | Títulos, valores numéricos, texto principal | `19,06:1` em canvas / `19,90:1` em surface |
| `--text-secondary` | `#3F3F46` | Texto descritivo e rótulos secundários | `10,44:1` em surface |
| `--text-muted` | `#52525B` | Metadados, placeholders e legendas | `7,41:1` em canvas / `7,73:1` em surface |
| `--accent-primary` | `#4F46E5` | Botões primários (com texto `#FFFFFF`) | `6,29:1` (`#FFFFFF / #4F46E5`) |
| `--accent-hover` | `#4338CA` | Hover do botão primário | Alto contraste |
| `--accent-soft-text` | `#3730A3` | Links ativos e destaque textual | `8,88:1` sobre `--accent-soft-bg` |
| `--accent-soft-bg` | `#EEF2FF` | Realce ativo sutil | Suave e acessível |
| `--chart-bar` | `#4F46E5` | Série padrão dos gráficos | Nitidez sobre `#FFFFFF` |
| `--chart-grid` | `#E4E4E7` | Linhas de grade horizontais | Limpo e leve |
| `--chart-axis` | `#52525B` | Ticks e eixos | `7,73:1` sobre `#FFFFFF` |

*(Os tokens semânticos `--status-success-*`, `--status-warning-*` e `--status-danger-*` preservam razões `>= 4,5:1` nos dois temas e serão documentados integralmente em `docs/DESIGN_SYSTEM.md` no Milestone 2).*

---

## 8. Estratégia tipográfica

- **Família tipográfica:** adoção de **`Geist Sans`** (`--font-geist-sans`) e **`Geist Mono`** (`--font-geist-mono`) via pacote oficial **`geist`** (`1.9.2`, empacotado localmente com zero requisições externas de runtime ao Google Fonts).
- **Escala tipográfica controlada:**
  - **Título da página (`h1` no Header / barra da view):** `18px–20px` (`font-semibold`, `tracking-[-0.02em]`, `leading-tight`) — sem banners hero exagerados.
  - **Indicadores KPI (números principais):** `24px–28px` (`font-semibold`, `tracking-[-0.025em]`, `tabular-nums`, `Geist Sans`).
  - **Título de seção / diálogo (`h2`):** `14px–15px` (`font-semibold`, `tracking-[-0.01em]`).
  - **Corpo e linhas de lista/tabela:** `13px–14px` (`leading-[1.5]`).
  - **Metadados quantitativos, notas, datas, durações e chaves (`studycore:v1`):** `11px–12px` em **`Geist Mono`** + `tabular-nums`, assegurando alinhamento vertical perfeito de colunas e datas `dd/MM/yyyy`.

---

## 9. Direção de marca (Branding)

- **Símbolo geométrico (`StudyCoreMark`):** SVG autoral inline leve (`<= 10` primitivas geométricas) representando um prisma hexagonal estruturado com núcleo central iluminado e plano de dobra acadêmica — remetendo à organização modular ("Core") e precisão técnica. Funciona com nitidez de `16×16 px` até `48×48 px` em fundos claro e escuro.
- **Favicon (`src/app/icon.svg`):** variante simplificada do `StudyCoreMark` em SVG estático para abas do navegador e atalhos, substituindo a ausência de identidade na aba do sistema.
- **Wordmark:** `StudyCore` em `Geist Sans` `14px` (`font-semibold`, `tracking-[-0.02em]`) acompanhado da legenda discreta `v1.1 · Local` ou `Organização Acadêmica`, sem emojis nem blocos saturados concorrentes.

---

## 10. Arquitetura de layout

- **Sidebar (`232 px` no desktop `>= 1024 px`):** marca `StudyCore` enxuta no topo (`52 px`), três agrupamentos com rótulos curtos e espaçamento vertical refinado (`2px` entre itens), indicador esquerdo `2px` no item ativo, e rodapé limpo indicando armazenamento local-first (`studycore:v1`) sem margem artificial inferior exagerada.
- **Header (`52 px` fixo sticky):** botão menu mobile (`lg:hidden`, `40×40 px`), título contextual da rota, e barra direita unificada com **controle segmentado de tema de 3 estados** (`Claro | Escuro | Sistema` compacto em desktop / ícone acessível em mobile) substituindo o botão único que exigia cliques cegos em ciclo.
- **Cabeçalho de página dentro de `<main>`:** barra dedicada `PageHeader` alinhando descrição objetiva à esquerda e **ação primária única à direita** (ex.: `+ Nova disciplina`, `+ Nova atividade`, `+ Nova avaliação`, `+ Registrar sessão`) no topo de cada módulo — resolvendo o problema de CTAs perdidos a `374–552 px` abaixo do título.
- **Largura e cadência espacial:** `max-w-[1240px]` para workspaces operacionais e `max-w-[960px]` centralizado para `/configuracoes`, mantendo padding consistente (`16px` mobile, `24px` tablet, `28px–32px` desktop) e respiro estrutural (`20px–24px` entre seções).

---

## 11. Estratégia de reconstrução de componentes

Reconstrução direcionada em `src/components/ui/` sem adicionar frameworks pesados de UI externos:

- **`BrandMark` (`src/components/ui/BrandMark.tsx`):** SVG geométrico autoral e favicon compartilhado.
- **`PageHeader` (`src/components/ui/PageHeader.tsx`):** subtítulo contextual + slot de ação primária + ações secundárias opcionais no topo do módulo.
- **`MetricStrip`:** faixa arquitetônica unificada (4 colunas desktop / 2×2 mobile com altura alinhada por grid) substituindo 4 cartões soltos idênticos.
- **`SegmentedControl`:** seletor acessível com teclado para tema (Claro/Escuro/Sistema) e abas de filtro (`Ativas`, `Arquivadas`, `Todas`).
- **`StatusDot` / `PriorityIndicator` / `Badge`:** marcadores compactos de texto + ícone/ponto para reduzir drasticamente o ruído de múltiplas pílulas por linha.
- **`Button` & `IconButton`:** remoção de `whitespace-nowrap` rígido em botões de texto longo em viewports estreitos (ou uso de quebra controlada / altura `>= 36 px`, garantindo zero overflow em `320 px` e alvos confortáveis no toque).
- **`FormControls` (`Input`, `Select`, `Textarea`, `FormField`) & `ModalDialog` / `ConfirmDialog`:** acabamento refinado (bordas `1px`, foco com ring de 2px + offset, selects estilizados mantendo `<select>` nativo acessível, animações CSS `150ms` respeitando `prefers-reduced-motion`).
- **`EmptyState` & `LoadingSkeleton`:** estados vazios propositais com proporção contida (evitando caixas de `1136 px` com `567 px` mortos) e skeletons correspondentes à nova composição.

---

## 12. Composição do Dashboard (Flagship)

Superar o grid genérico de `4 KPIs + 2 cards` com uma composição de **três zonas hierarquizadas** usando exclusivamente dados reais do estado `StudyCoreEnvelope`:

1. **Faixa de métricas principais (`MetricStrip` único integrado):**
   - `Média geral` (destaque numérico em `Geist Mono`, contagem de disciplinas avaliadas e indicação clara de `—` se vazio).
   - `Atividades pendentes` (com destaque imediato para entregas atrasadas quando `> 0`).
   - `Estudo na semana` (duração formatada + minutos exatos Seg–Dom).
   - `Disciplinas ativas` (e total arquivado no histórico).
2. **Grade principal assimétrica 12 colunas (`7 / 5` no desktop):**
   - **Coluna principal (`7` cols):**
     - **Próximas entregas:** linhas operacionais limpas (sem bolinha colorida órfã no mobile: indicador integrado à esquerda fixa `shrink-0` + título com altura fluida), checkbox circular interativo `36×36 px` (`40×40 px` em mobile), data tabular alinhada à direita e badge de atraso apenas quando atrasada.
     - **Ritmo de estudo na semana (Seg–Dom):** barra horizontal/vertical compacta de 7 dias gerada diretamente de `calculateDailyStudyBreakdown`, oferecendo leitura visual imediata da constância semanal sem fabricar médias históricas nem tendências inexistentes.
   - **Coluna lateral (`5` cols):**
     - **Panorama das disciplinas ativas:** tabela/lista condensada mostrando disciplina, barra proporcional de média ponderada (`0–10`) com nota tabular em `Geist Mono` alinhada à direita, pendências e minutos estudados — mantendo leitura escaneável em menos da metade do espaço vertical atual.
3. **Estado vazio intencional (`subjects.length === 0`):**
   - Cartão estruturado em duas colunas internas (`max-w-4xl`) apresentando: à esquerda, chamada objetiva (`"Configure seu semestre em minutos"`) com CTAs claros (`Cadastrar primeira disciplina` e `Carregar dados demonstrativos (fictícios)`); à direita, roteiro visual de `3` passos reais do fluxo no StudyCore (1. Disciplinas -> 2. Atividades e Avaliações -> 3. Calendário e Desempenho). Zero métricas inventadas, zero preenchimento artificial.

---

## 13. Propostas de redesign por módulo

- **Disciplinas (`/disciplinas`):** substituir a grade espaçada por **diretório estruturado com abas no topo**, barra de métricas resumidas em linha, tabela/lista de alta legibilidade no desktop (Disciplina + cor + professor/período | Média | Pendências | Avaliações | Estudo | Ações: `Editar`, `Arquivar`/`Restaurar`, `Excluir` protegido por dependências) e cartões enxutos empilhados no mobile (`<= 767 px`).
- **Atividades (`/atividades`):** `PageHeader` com `+ Nova atividade` no topo; filtros compactos combinados e contador; linhas de tarefa estilo Linear com botão de conclusão `36–40 px`, título limpo, data em `Geist Mono` (`Atrasada` em destaque vermelho apenas quando aplicável), prioridade em texto/ponto discreto (sem pílula competitiva) e disciplina em linha secundária — reduzindo o total de badges em mais de `60%`.
- **Avaliações (`/avaliacoes`):** ação `+ Nova avaliação` movida para o `PageHeader`; faixa horizontal compacta superior exibindo as médias ponderadas por disciplina em barra rolável/grade densa; **diário de notas tabular** abaixo com alinhamento tabular estrito à direita para `Nota` (`0,00`, `8,50` vs. `—`) e `Peso`, mantendo precisão integral e destaque claro entre nota zero e ausência de nota.
- **Calendário (`/calendario`):** cabeçalho limpo com navegação `< Anterior | Hoje | Próximo >` e legenda **desambiguada em 3 sinais distintos** (círculo índigo = `Hoje`, marcador neutro/índigo suave = `Avaliação`, marcador vermelho = `Entrega atrasada`); grade mensal desktop com células mais limpas (máximo 2 itens compactos com mais espaço horizontal + contador `+N`) acoplada ao painel lateral fixo `Agenda do dia`; em mobile (`<= 640 px`), grade compacta legível acima de uma agenda cronológica responsiva com alvos `>= 40 px`.
- **Estudos (`/estudos`):** `+ Registrar sessão` movido para o `PageHeader`; faixa unificada com total semanal, sessões da semana e total acumulado; painel integrado de distribuição por disciplina ao lado de barras diárias Seg–Dom; registro histórico em tabela/lista limpa com duração em `Geist Mono` tabular sem badges roxas repetitivas.
- **Desempenho (`/desempenho`):** duas seções analíticas integradas lado a lado ou empilhadas com menor altura vertical: cada gráfico Recharts em painel compartilhado diretamente com sua tabela HTML equivalente abaixo (títulos naturais em `pt-BR` sem jargão de `"Tabela acessível —"` no texto visível, mantendo acessibilidade semântica `caption className="sr-only"` ou título integrado), barras proporcionais com preenchimento visual coerente nos temas claro e escuro, e tabela de médias responsiva sem overflow horizontal em `320 px`.
- **Configurações (`/configuracoes`):** layout centralizado em `max-w-4xl` com seções em **duas colunas (`rótulo explicativo à esquerda / controles à direita`)**: Aparência (controle segmentado Claro/Escuro/Sistema), Backup JSON (exportar + importar com pré-visualização e proteção), Armazenamento local (substituindo `"Estado: ready"` por rótulo `pt-BR`: `"Ativo e sincronizado"`, `"Dados corrompidos preservados"`, `"Somente leitura em memória"`), Demonstração fictícia (botão com quebra segura sem overflow em `320 px`) e Zona de perigo claramente isolada.

---

## 14. Estratégia responsiva (`1920×1080` a `320×568`)

| Breakpoint | Comportamento estrutural |
|---|---|
| **`1920×1080` & `1440×900`** | Sidebar fixa `232 px`, conteúdo central confortável (`max-w-[1240px]`), grade assimétrica `7/5` no Dashboard, tabelas completas em Disciplinas/Avaliações e calendário + agenda lado a lado. |
| **`1280×800`** | Sidebar `232 px` com margens horizontais ajustadas (`px-6`), garantindo que todas as tabelas caibam sem truncamento excessivo nem rolagem horizontal. |
| **`768×1024` (Tablet)** | Navegação via `MobileNavDrawer` no Header (`52 px`), KPI strip `2×2` ou `4` cols compacto, Dashboard em empilhamento lógico, calendário em largura total sobre a agenda do dia. |
| **`390×844` (Mobile)** | Zero nós coloridos órfãos (layout `flex items-start` com indicador `shrink-0` sem `flex-wrap` no bloco de título), alvos de toque mínimos `36×36 px` a `44×44 px`, tabelas convertidas em cartões de leitura fluida ou listas empilhadas sem corte. |
| **`320×568` (Compact Mobile)** | Botões de rótulo longo permitem quebra segura (`whitespace-normal text-center` quando necessário em `320 px`), zero overflow (`scrollWidth <= 320` em todas as 8 rotas inclusive `/configuracoes` e `/desempenho`), células do calendário `~36–38 px` com padding mínimo de contêiner (`px-2.5`). |

---

## 15. Estratégia de acessibilidade

- Manter integralmente a infraestrutura existente (`SkipLink`, `<main id="main-content" tabIndex={-1}>`, landmarks, `<label htmlFor>`, `aria-invalid`, `aria-describedby`, `role="alert"`, `useDialogFocusRestore` para mouse e teclado, `@media (prefers-reduced-motion: reduce)`).
- Corrigir alvos táteis inferiores a `36 px` em mobile e eliminar qualquer conflito de contraste nos novos tokens (verificação matemática `>= 4,5:1` em texto e `>= 3:1` em controles).
- Garantir que `Estado` em `/configuracoes`, prioridades em `/atividades` e atrasos usem texto + ícone/sinalização não dependentes exclusivamente de cor.
- Preservar tabelas HTML semânticas equivalentes para ambos os gráficos em `/desempenho` e estender `tests/integration/a11y-axe.test.tsx` para cobrir todos os novos componentes e estados vazios/populados após a reconstrução.
- Manter transparência técnica: não declarar conformidade WCAG 2.1 AA integral sem validação humana completa por leitor de tela.

---

## 16. Estratégia de prevenção de regressões

- **Camada intocada por padrão:** `src/types/*`, `src/lib/domain/*`, `src/lib/validation/*`, `src/lib/storage/*`, `src/state/*` permanecem inalterados em contrato e lógica (salvo necessidade comprovada com novo teste de regressão — ex.: opcionalmente preservar a preferência de tema escolhida em `RESET_ALL_DATA` apenas se autorizado explicitamente ou mantendo comportamento atual caso esperado pelos testes). *Decisão conservadora padrão:* manter `RESET_ALL_DATA` inalterado para preservar 100% os testes existentes, salvo decisão explícita do operador em contrário.
- Preservar todos os **56 testes existentes** (`16` arquivos Vitest), scripts `--webpack` em `dev`/`build`/`typegen` e `studycore:v1` (`schemaVersion: 1`).
- Validar em cada marco `npm run lint`, `npm run typecheck`, `npm run test` e `npm run build`, além de verificação real no servidor de produção (`next start`) para fluxos críticos (`R01–R10`, `QA-001`–`QA-007`).

---

## 17. Marcos de implementação e checkpoints

| Milestone | Escopo principal | Critério de conclusão | Status |
|---|---|---|---|
| **Milestone 1** | Auditoria visual (Fases A/B) + `docs/UI_REVAMP_PLAN.md` + capturas `before/` | Plano em 20 seções aprovado pelo operador | **Aprovado** |
| **Milestone 2** | Design System 2.0 ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)), `Geist`, `BrandMark`/`icon.svg`, `AppShell` + `Dashboard` | Dashboard flagship + shell validados visualmente pelo operador | **Concluído — aguardando aprovação visual** |
| **Milestone 3** | Módulos acadêmicos (`/disciplinas`, `/atividades`, `/avaliacoes`, `/calendario`) | Fluxos CRUD, atraso, notas `0`/vazia e calendário revalidados | **Implementado em `release/1.1.0` — aguardando revisão visual** |
| **Milestone 4** | Módulos `/estudos`, `/desempenho`, `/configuracoes` + refinamento de interações/transições | Gráficos, backups, recuperação de storage e temas validados | **Implementado — aguardando revisão visual** |
| **Milestone 5** | Auditoria responsiva (`1920` a `320`), `axe-core`, regressão completa `R01–R10`, `before/` vs. `after/`, `UI_REVAMP_REPORT.md` | 56+ testes verdes, build produção OK, zero regressões | **Auditoria executada; primeira captura versionada** |
| **Milestone 6** | Release candidate `v1.1.0` (`package.json`, `CHANGELOG.md`, `README.md`, `DEVELOPMENT_LOG.md`) | Workspace pronto em `release/1.1.0` para revisão final | **Candidata preparada localmente** |

---

## 18. Critérios de aceitação

O redesign `v1.1.0` só será considerado concluído quando atender integralmente a todos os itens da seção 28 da especificação: identidade visual autoral definida e documentada em `docs/DESIGN_SYSTEM.md`; todos os 8 módulos reconstruídos com coerência; Dashboard com composição flagship livre de cartões idênticos genéricos; temas claro e escuro calibrados independentemente; zero overflow horizontal entre `320 px` e `1920 px`; todos os `56` testes originais e novos testes de regressão/acessibilidade passando; `npm run build` (`--webpack`) aprovado; compatibilidade intacta com `studycore:v1`; evidências `before/` e `after/` organizadas em `docs/evidence/ui-revamp/`; e nenhuma publicação ou merge automático em `main`.

---

## 19. Capturas de baseline (`docs/evidence/ui-revamp/before/`)

> **Nota transparente de coleta:** A auditoria estrutural ao vivo da v1.0.0 foi executada nesta sessão em `http://localhost:3000` (`next start`) nos viewports `1440×900`, `768×1024`, `390×844` e `320×568` (temas claro e escuro). Como o mecanismo de captura de quadro (`capturePage`) sofreu *timeout* no subagente `webview_browser` durante as rodadas do Milestone 1 (`CAPTURE_FAILED`), os arquivos PNG abaixo foram preservados a partir das capturas oficiais idênticas da tag `v1.0.0` (`4804a34`) já armazenadas em `docs/evidence/screenshots/`, permitindo comparação fiel de *antes* vs. *depois* sem gerar imagens artificiais.

| Arquivo em `docs/evidence/ui-revamp/before/` | Origem v1.0.0 verificada | Viewport / Tema / Estado | Observação principal |
|---|---|---|---|
| [before-dashboard-empty-1440x900.png](evidence/ui-revamp/before/before-dashboard-empty-1440x900.png) | `phase3-preliminary-empty-desktop-1440x900.png` | `1440×900` · Claro · Vazio | Caixa tracejada ocupa apenas 29,98% da altura de `main` (`567 px` mortos abaixo). |
| [before-dashboard-light-1440x900.png](evidence/ui-revamp/before/before-dashboard-light-1440x900.png) | `phase5-prod-dashboard-desktop-1440x900.png` | `1440×900` · Claro · Populado | Composição genérica de 4 KPI cards iguais + 2 listas simétricas. |
| [before-dashboard-dark-1440x900.png](evidence/ui-revamp/before/before-dashboard-dark-1440x900.png) | `phase4-dashboard-desktop-dark-1440x900.png` | `1440×900` · Escuro · Populado | Superfícies azuladas (`#0b1120`/`#111a2e`) e ausência de ponto focal. |
| [before-disciplinas-light-1440x900.png](evidence/ui-revamp/before/before-disciplinas-light-1440x900.png) | `phase4-disciplinas-desktop-1440x900.png` | `1440×900` · Claro · Populado | Grade de cartões densa em ações repetidas e 4 sub-células bordadas. |
| [before-atividades-light-1440x900.png](evidence/ui-revamp/before/before-atividades-light-1440x900.png) | `phase4-atividades-desktop-1440x900.png` | `1440×900` · Claro · Populado | `11` pílulas `<Badge>` para apenas `5` linhas de atividade. |
| [before-avaliacoes-light-1440x900.png](evidence/ui-revamp/before/before-avaliacoes-light-1440x900.png) | `phase4-avaliacoes-desktop-1440x900.png` | `1440×900` · Claro · Populado | Bloco sumário empurra botão `+ Nova avaliação` para `y = 374,5 px`. |
| [before-calendario-light-1440x900.png](evidence/ui-revamp/before/before-calendario-light-1440x900.png) | `phase4-calendario-desktop-1440x900.png` | `1440×900` · Claro · Populado | Pílulas de `80,95 px` truncadas em massa e legenda ambígua `"Hoje / Avaliação"`. |
| [before-estudos-light-1440x900.png](evidence/ui-revamp/before/before-estudos-light-1440x900.png) | `phase4-estudos-desktop-1440x900.png` | `1440×900` · Claro · Populado | `+ Registrar sessão` deslocado para `y = 552 px` e badges roxas repetitivas. |
| [before-desempenho-light-1440x900.png](evidence/ui-revamp/before/before-desempenho-light-1440x900.png) | `phase4-desempenho-desktop-1440x900.png` | `1440×900` · Claro · Populado | `2` barras isoladas em `1079 px`, eixos truncados e caption técnica visível. |
| [before-configuracoes-light-1440x900.png](evidence/ui-revamp/before/before-configuracoes-light-1440x900.png) | `phase4-configuracoes-desktop-1440x900.png` | `1440×900` · Claro · Populado | `385 px` vazios à direita e badge `"Estado: ready"` em inglês. |
| [before-dashboard-mobile-390x844.png](evidence/ui-revamp/before/before-dashboard-mobile-390x844.png) | `phase4-dashboard-mobile-390x844.png` | `390×844` · Claro · Populado | Bolinha roxa órfã na linha 1 da entrega `"Lista 3 — Integrais Múltiplas"`. |
| [before-calendario-mobile-390x844.png](evidence/ui-revamp/before/before-calendario-mobile-390x844.png) | `phase4-calendario-mobile-390x844.png` | `390×844` · Claro · Populado | Células compactas por pontos e alvos de toque `< 36 px` nos botões de navegação. |

---

## 20. Riscos e limitações

1. **Instalação e empacotamento local de fontes (`geist`):** exigirá instalação isolada da dependência `geist` no Milestone 2 (`npm install geist`, conferindo compatibilidade offline com `next/font/local` e `--webpack`) para evitar qualquer requisição externa de runtime ou falha de build em sandbox sem rede.
2. **Responsividade extrema em `320×568`:** gráficos Recharts SVG e tabelas de 4 colunas exigem atenção especial em `320 px` (`239 px` de largura interna útil) para que não gerem rolagem horizontal ou textos ilegíveis.
3. **Captura visual no ambiente automatizado:** tanto no Milestone 1 quanto no Milestone 2, o comando `capturePage` do subagente `webview_browser` sofreu *timeout* (`CAPTURE_FAILED: capturePage timed out`), impossibilitando a geração automatizada dos PNGs pós-alteração em `docs/evidence/ui-revamp/after/`. As métricas de geometria (`boundingBox`), pré-carregamento das fontes `Geist`, navegação completa nas 8 rotas, persistência de temas e ausência de overflow (`320 px` a `1440 px`) foram verificadas no servidor de produção local (`next start`), permanecendo pendentes apenas as capturas visuais estáticas caso o operador queira arquivá-las manualmente ou em ambiente externo antes da entrega final (`Milestone 5`).
4. **Limites de escopo e honestidade técnica:** nenhuma métrica histórica falsa será exibida no Dashboard ou em Desempenho, nenhuma pontuação Lighthouse será estimada sem execução real e nenhuma conformidade integral WCAG AA será declarada sem auditoria humana completa com leitor de tela.
