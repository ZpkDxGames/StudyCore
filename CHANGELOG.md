# Changelog

Todas as mudanças relevantes do **StudyCore** serão documentadas neste arquivo.

O formato é inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e o projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

---

## [5.0.0] — Planejador acadêmico

- A raiz abre o espaço de trabalho 5.0 com persistência local em IndexedDB. A demonstração acadêmica continua em `/scheduler-preview`, em memória e com dados fictícios por opção.
- Grade semanal no desktop, agenda diária em telas menores, aulas recorrentes, resolução reversível de conflitos de horário e calendário mensal.
- Disciplinas, atividades, notas ponderadas, sessões de estudo e indicadores acadêmicos integrados ao novo espaço.
- Transferência guiada no mesmo navegador, sem modificar os registros de origem nem sobrescrever automaticamente o destino preenchido. A versão anterior fica em `/legado` para recuperação.
- Exportação de backup 5.0 e restauração confirmada, com suporte ao formato legado válido. Sem cadastro, backend de dados ou sincronização remota.
- [Notas da versão](docs/RELEASE_5_0.md) e [documentação acadêmica](docs/README.md) separam o produto atual, a demonstração e as evidências históricas.

## [2.0.0] — Caderno de Semestre

- Agenda móvel de sete dias com entregas e avaliações, atrasos fixados, atalho para o dia no Calendário e indicação de minutos estudados.
- Conclusão de atividades com feedback contextual e ação de desfazer; confirmação de estudo com os minutos lançados e aviso separado se o navegador não gravar.
- Busca rápida de páginas com atalhos de teclado, busca tolerante a acentos e foco restaurado ao fechar.
- Mapa de oito semanas com minutos reais, navegação semanal e valores por dia sem depender da cor.
- Papel quente, grafite e gradientes índigo pontuais; transições curtas, foco visível e suporte a movimento reduzido.
- Sem novas dependências ou migração de dados. Backups e armazenamento `studycore:v1` permanecem compatíveis.

## [1.1.0] — Graphite Precision

- Nova identidade Graphite Precision, tipografia Geist local, navegação responsiva e painel semanal redesenhado.
- Disciplinas, Atividades e Avaliações receberam hierarquia consistente, ações primárias mais visíveis e filtros com feedback. A grade mensal mostra contagens no mobile e prévias no desktop.
- Estudos ganhou indicadores e histórico mais legíveis; Desempenho mantém a distinção entre zero e ausência de nota; Configurações separa tema, backups, diagnóstico e manutenção.
- As regras acadêmicas, a validação de backups e o formato `studycore:v1` permanecem compatíveis com a versão anterior.

## [1.0.0] — Preparada localmente (não publicada)

> **Estado da release:** versão `1.0.0` preparada e validada no workspace local (ainda sem commits Git, tags, release remota no GitHub ou publicação em hospedagem).

### Funcionalidades entregues

- **Dashboard (`/` — R01):** indicadores em tempo real para disciplinas ativas (excluindo arquivadas), atividades pendentes com destaque de atraso, próximas entregas, média simples das disciplinas ativas com nota (`—` quando não houver notas) e tempo semanal de estudo (Seg–Dom), além de estado vazio com carga opcional (opt-in) de dados demonstrativos fictícios.
- **Disciplinas (`/disciplinas` — R02):** CRUD completo com nome obrigatório, cor semântica, professor/período opcionais, abas de status (`Ativas`, `Arquivadas`, `Todas`), arquivamento/restauração preservando histórico e bloqueio de exclusão com dependências associadas (oferecendo atalho para arquivar).
- **Atividades (`/atividades` — R03):** CRUD completo por disciplina ativa, prazo local (`YYYY-MM-DD`), prioridade (`low`/`medium`/`high`), alternância pendente/concluída, filtros combinados por disciplina e status (incluindo `Atrasadas`) e identificação visual e textual estrita de atraso (`dueDate < hoje`).
- **Avaliações (`/avaliacoes` — R04):** CRUD completo com nota opcional (`0,00` a `10,00`) e peso positivo (`> 0`), tratamento explícito da nota `0,00` como nota válida vs. ausência de nota (`Sem nota (—)`), cálculo de média ponderada preservando precisão de ponto flutuante até a formatação em `pt-BR` (2 casas decimais e vírgula) e exclusão de arquivadas dos indicadores ativos.
- **Calendário (`/calendario` — R05):** grade mensal completa (Seg–Dom) com navegação entre meses e anos, suporte verificado a fevereiro em anos bissextos (`29/02`), seleção de data sem deslocamento de fuso horário e painel lateral com entregas e avaliações do dia (incluindo badge `Arquivada`).
- **Estudos (`/estudos` — R06):** registro, edição e exclusão de sessões manuais (`1` a `1440` minutos inteiros), soma semanal na janela local Seg–Dom, contagem de sessões e distribuição acumulada por disciplina.
- **Desempenho (`/desempenho` — R07):** gráficos de barras responsivos com Recharts para médias ponderadas por disciplina ativa e minutos diários da semana corrente, acompanhados de tabelas HTML acessíveis espelhadas e resumo histórico separado para arquivadas.
- **Configurações (`/configuracoes` — R08):** seleção de tema (`Claro`, `Escuro`, `Sistema`), exportação de backup `.json`, importação validada com pré-visualização e confirmação obrigatória, restauração opt-in de dados demonstrativos fictícios preservando o tema e limpeza total mediante confirmação explícita.

### Arquitetura e decisões técnicas

- **Arquitetura *local-first* sem backend:** Next.js App Router (`16.4.6`) e React (`19.3.1`) em TypeScript `strict` (`noUncheckedIndexedAccess: true`), separando tipos (`src/types/`), regras puras de domínio (`src/lib/domain/`), validação Zod (`src/lib/validation/`), persistência versionada (`src/lib/storage/`) e estado via Context + reducer (`src/state/`).
- **Persistência `studycore:v1`:** envelope JSON com `schemaVersion: 1` e hidratação segura exclusivamente no cliente (zero acesso a `localStorage` durante SSR).
- **Ambiente Node.js 24 LTS e Webpack:** padronização em Node `>=24.0.0` (`.nvmrc = 24`) e preservação de `--webpack` nos scripts `dev`, `build` e `typegen` em função de falha interna observada no Turbopack sobre CSS no ambiente de desenvolvimento.
- **Inicialização segura de tema:** carregamento do script estático same-origin `public/theme-init.js` via `next/script` (`strategy="beforeInteractive"`), sem uso de `dangerouslySetInnerHTML`, combinado ao fallback CSS `@media (prefers-color-scheme: dark)` e à guarda pós-hidratação em `ThemeEffect`.

### Melhorias de interface e experiência

- Identidade visual unificada *graphite / navy* com acento índigo (`#4F46E5`) e tokens semânticos compartilhados para temas claro e escuro em `src/app/globals.css`.
- Layout responsivo validado em desktop (`1440×900`), tablet (`768×1024`) e mobile (`390×844`) com `MobileNavDrawer` acessível e tabelas com rolagem horizontal segura.
- Gráficos Recharts configurados com `maxBarSize`, eixos regulares (`0, 2, 4, 6, 8, 10`) e truncamento seguro de rótulos extensos.

### Correções de integridade, persistência e segurança

- **QA-001 (Crítico):** bloqueio centralizado de mutações CRUD no `studyCoreReducer` durante estado `corrupted`, diálogo `ConfirmDialog` de proteção antes de sobrescrever armazenamento corrompido pelo botão de demonstração do Dashboard, painel diagnóstico com `"Baixar conteúdo bruto"` em Configurações e correção de `skipNextPersistRef` no `StudyCoreProvider` para gravar imediatamente na primeira recuperação confirmada.
- **QA-002 (Alto):** sincronização entre abas abertas na mesma origem via evento `window` `"storage"` filtrado para `studycore:v1`, prevenindo perda silenciosa por estado obsoleto.
- **QA-003 (Médio):** prevenção de reversão de tema durante o estado `"loading"` em `ThemeEffect` e carregamento `beforeInteractive` de `/theme-init.js`.
- **QA-005 (Baixo):** prevenção de sufixo duplicado `"(Arquivada) (Arquivada)"` em seletores (`formatSubjectOptionLabel`) e anéis `focus-visible` em links de `EmptyState`.
- **Segurança:** auditoria `npm audit` com **`0` vulnerabilidades**, rejeição de arquivos de importação `> 5 MB`, verificação de unicidade de IDs e referências órfãs, ausência de `dangerouslySetInnerHTML`, segredos, PII ou requisições externas.

### Acessibilidade

- **QA-004 (Médio):** restauração determinística de foco (`useDialogFocusRestore`) ao fechar `ModalDialog`, `ConfirmDialog` e `MobileNavDrawer` via clique de mouse ou teclado (com fallback para `#main-content`).
- **QA-006 (Médio):** adição de `aria-label` e `tabIndex={-1}` em `#backup-import-input` e ajuste de título `<h2>` em `EmptyState`, zerando violações em auditoria automatizada `axe-core` nos 8 módulos, modais e alertas.
- **QA-007 (Médio):** ajuste do token `--text-muted` no tema claro de `#64748b` para `#526075`, atingindo contraste >= `4,5:1` também sobre `--bg-canvas` e `--bg-sidebar`.
- Suporte a *skip link* (`#main-content`), landmarks HTML5, `<label htmlFor>` + `aria-invalid` + `aria-describedby` e `@media (prefers-reduced-motion: reduce)`.

### Testes e validação

- Suíte Vitest + `jsdom` com **16 arquivos e 56 testes aprovados** (unitários de domínio, validação Zod, persistência/falhas `SecurityError`/`QuotaExceededError`, integração React DOM para recuperação de storage corrompido, evento multi-aba, restauração de foco e auditoria `axe-core` + contraste WCAG).
- Verificação ponta a ponta em servidor local de produção (`npm run start`) com 6 rodadas completas, `0` erros de console, `0` avisos de hidratação e `0` requisições HTTP falhas, além de validação reproduzível em cópia limpa isolada (`npm ci` -> `lint` -> `typecheck` -> `test` -> `build` -> `start`).

### Limitações conhecidas e pendências de publicação

- **Persistência local:** armazenamento `localStorage` em texto simples no navegador, sem sincronização remota entre dispositivos, sem criptografia em repouso, sujeito à perda em caso de limpeza dos dados do navegador (mitigado por backup JSON) e com política *last-write-wins* para gravações simultâneas no mesmo milissegundo entre abas.
- **Acessibilidade e métricas:** não foi realizada auditoria humana integral com leitores de tela reais (VoiceOver/NVDA), portanto não se declara conformidade integral com WCAG 2.1 AA; o CLI `lighthouse` não estava disponível no ambiente (nenhuma pontuação foi atribuída); a simulação de payload corrompido via injeção direta no navegador automatizado encontrou restrição de `page.evaluate(...)` no sandbox, sendo testada em profundidade na suíte React DOM (`jsdom`).
- **Licenciamento e handoff de publicação:** licença **MIT** aplicada (`Copyright (c) 2026 ZpkDxGames` em `LICENSE`, `package.json` e `package-lock.json`); restam exclusivamente sob responsabilidade do operador a configuração da identidade Git local, criação do repositório público `ZpkDxGames/StudyCore` (`main`), commits/push manuais (Fase 7), deploy opcional na Vercel e preenchimento final do Diário de Bordo acadêmico (Fase 8).
