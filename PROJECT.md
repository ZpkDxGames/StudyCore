# StudyCore — Especificação do projeto

**Status:** proposta inicial, não implementada. **Release-alvo:** 1.0.0.

## Objetivo
Aplicação web de organização acadêmica individual para universitários. Centraliza disciplinas, atividades, avaliações, calendário e sessões de estudo, com indicadores calculados a partir dos registros. Desenvolver no Google Antigravity como atividade de Engenharia de Prompt (20 pontos), preservando evidências reais e autoria das decisões do estudante.

## Escopo e requisitos de aceitação
| ID | Módulo | Comportamento obrigatório |
|---|---|---|
| R01 | Dashboard | Exibir disciplinas ativas, atividades pendentes, próximas entregas, média das disciplinas com notas e minutos estudados na semana. Recalcular após alterações; estados vazios claros. |
| R02 | Disciplinas | Criar, editar, arquivar e excluir com confirmação e tratamento de dependências. Nome obrigatório, cor, professor opcional, período e status. |
| R03 | Atividades | CRUD, disciplina, título, prazo, prioridade, estado pendente/concluída; filtros por disciplina e status; identificar atrasos. |
| R04 | Avaliações | CRUD de avaliações, data, disciplina, nota opcional, peso positivo; notas de 0 a 10. Exibir médias ponderadas e registros ainda sem nota. |
| R05 | Calendário | Visão mensal, navegar entre meses, visualizar entregas e avaliações por data e acessar detalhes. |
| R06 | Estudos | Registrar sessões manuais com data, disciplina e duração positiva em minutos; editar/excluir; total semanal e distribuição por disciplina. |
| R07 | Desempenho | Gráficos de médias por disciplina e minutos por dia na semana; tabelas/resumos acessíveis; sem valores inventados. |
| R08 | Configurações | Tema claro/escuro/sistema; exportar backup JSON; importar com validação e confirmação; restaurar demonstração ou apagar dados mediante confirmação. |
| R09 | Persistência | Preservar registros após recarregar e fechar a aba; versionar o formato; tratar JSON inválido ou armazenamento indisponível sem sobrescrever dados silenciosamente. |
| R10 | Experiência | Interface responsiva em português brasileiro; teclado, foco visível, labels, feedback de erros e estados vazios. |

## Arquitetura proposta
- Next.js App Router, TypeScript strict, Tailwind CSS, componentes shadcn/ui quando úteis, Lucide, Recharts. Node LTS compatível com dependências verificadas; npm e lockfile. Preferir versões estáveis compatíveis, registrar as efetivamente instaladas.
- Aplicação client-side para os dados pessoais, sem API/backend obrigatório. Next.js serve a interface. Não acessar localStorage durante SSR; hidratar em componente cliente e sinalizar carregamento.
- Organização sugerida: `src/app/`, `src/components/`, `src/features/`, `src/lib/domain/`, `src/lib/storage/`, `src/types/`, `tests/`, `docs/`. Usar separação equivalente se houver motivo documentado.
- Estado compartilhado por Context + reducer ou mecanismo simples equivalente. Funções puras de cálculo separadas da UI. IDs estáveis (crypto.randomUUID), datas locais no formato YYYY-MM-DD. Persistência em chave `studycore:v1`, envelope com schemaVersion.
- Validação centralizada (Zod ou equivalente), incluindo importação completa. Nenhuma telemetria, integração com dados universitários, autenticação ou sincronização remota no MVP.

## Modelo de dados
- Subject: id, name, color, teacher?, term?, status (active/archived).
- Assignment: id, subjectId, title, dueDate, priority (low/medium/high), status (pending/completed), description?.
- Assessment: id, subjectId, title, date, grade (number|null), weight (>0).
- StudySession: id, subjectId, date, durationMinutes (integer >0), notes?.
- Preferences: theme (light/dark/system). Envelope: schemaVersion=1, subjects, assignments, assessments, studySessions, preferences.

## Regras
Média da disciplina = soma(nota × peso) / soma dos pesos das avaliações com nota. Sem nota registrada: mostrar —, não zero. Zero é nota válida. Média geral: média aritmética das médias das disciplinas ativas com nota, sem assumir equivalência ao método oficial da universidade. Arredondar apenas na apresentação (1 ou 2 casas). Atraso: atividade pendente com data anterior ao dia local atual. Semana: segunda a domingo no fuso local. Não excluir dados dependentes silenciosamente; bloquear exclusão com registros associados e oferecer arquivamento. Importação: rejeitar IDs duplicados, referências ausentes, versões desconhecidas e valores inválidos; substituir somente após confirmação e preservar estado anterior se houver erro.

## Identidade visual
Mesa do dia (Daily Desk): papel marfim e tinta petróleo no claro, superfícies verde-profundo e destaque âmbar no escuro. Trilho de navegação escuro, data editorial, títulos serifados e próxima entrega com ação de alto contraste. No desktop, separar fila de trabalho e contexto do semestre; no celular, preservar a próxima entrega e sua ação. Temas claro, escuro e do sistema; datas e números em pt-BR. A demonstração permanece fictícia, identificada e opcional.

## Critérios de conclusão
Todos R01–R10 implementados e verificáveis; instalação reproduzível; lint, typecheck, testes e build aprovados ou bloqueios documentados; navegador testado; README reproduzível; evidências reais; código e commits revisados antes da publicação. Não confundir planejamento com execução.

## Fora do escopo
Login, PostgreSQL, IA dentro do produto, sincronização, notificações externas, calendário de terceiros e sistema multiusuário. Deploy Vercel é opcional, mediante autorização. GitHub público é requisito acadêmico, mas só publicar após revisão do estudante.
