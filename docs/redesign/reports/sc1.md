# SC1 · Planejar e Disciplinas

**Gate de revisão local · 3–4 de dezembro de 2026.** Uma atividade ou avaliação tem o mesmo ID nos dois espaços. Planejar responde “o que acontece nessa data?”. Disciplinas responde “o que tenho nesta matéria?”. Uma sessão iniciada em Notas mantém a disciplina e devolve o foco a Registrar estudo.

## Base e propriedade

O remoto ZpkDxGames/StudyCore confirmou com `git ls-remote` os dois SHAs fornecidos. A branch local `redesign/sc1-connected-workspaces` foi criada em worktree própria a partir de `0845a176e621cf044c5005ca90334c4593c92d9d` (redesign/4.0). Esse commit é o merge-base com `517e7345217c3e86644c6c9603a0c09a92ffcf82` (redesign/s3-foundation). O comando `git merge --ff-only 517e734` incorporou os 14 commits da fundação e preservou o histórico da integração. A comparação de SC1 começa após esse fast-forward.

O código verificado termina em `fff5e0c1d9c097a264828f08fb7ef3462a6b3901`. Os commits próprios anteriores são `432ab43`, `8975020` e `fca3431`. O diff de implementação contra a fundação tem 17 arquivos, 557 inserções e 209 remoções. O relatório e a pasta de evidências constituem uma alteração documental posterior. A worktree original permaneceu limpa. Não houve push, PR, merge remoto ou alteração de implantação.

- Shell e títulos de rota: Hoje, Planejar e Disciplinas são destinos primários. Progresso, Configurações e as listas gerais continuam acessíveis. A fila mantém conclusão e desfazer. O panorama detalhado das disciplinas abre sob demanda.
- Calendário e disciplinas: parâmetros de URL guardam o dia, mês, disciplina, seção e ID do registro. O histórico da aba guarda a posição de rolagem e o controle de origem durante a navegação. Links antigos com `/calendario?dia=AAAA-MM-DD` continuam selecionando o dia.
- Formulários: atividades, avaliações e estudos reutilizam os formulários do produto, a validação e o mesmo provider. O editor contextual fornece data e disciplina iniciais. Após salvar, o ID direciona o foco ao registro correspondente. A restauração de foco do diálogo e do seletor de datas também foi ajustada.
- Gestão: editar registros de atividades e avaliações está disponível no contexto e nas listas gerais. Excluir com confirmação continua nas listas. Cadastro e gestão de disciplinas permanecem em Disciplinas. Edição e exclusão de sessões permanecem em Estudos.
- Dados: nenhum arquivo em `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/state` ou `src/types` foi modificado. Manifests, lockfile e preferências persistidas permanecem idênticos. Nenhuma dependência adicionada.

## Aceitação

| Verificação | Evidência |
| --- | --- |
| Hoje · concluir e desfazer (R01/R03) | Exercício pela página inicial, no registro vencido “Lista de integrais”; restauração no mesmo destino. |
| Planejar · atividade (R03/R05) | No mês, seta para 02/12/2026 e Enter. Nova atividade iniciou em 02/12. Cancelar o seletor preservou a data e devolveu foco ao botão de abertura. Digitar 02/01/2027 e salvar selecionou janeiro e focou a linha criada. Recarregar preservou a atividade; o link abriu o mesmo ID na disciplina. |
| Avaliação e CRUD (R03/R04/R05) | Criação em Notas, link para o mesmo registro em Planejar, edição de 05/01 para 05/02 e foco na avaliação. Pelas rotas antigas, edição do título e exclusão confirmada da atividade e da avaliação. |
| Disciplina e sessão (R02/R04/R06) | Atividades e notas no curso escolhido. Registrar 30 minutos a partir de Notas voltou ao mesmo curso e seção, com foco em Registrar estudo. A sessão apareceu em Estudo. Voltar restaurou a seção e o foco. Fechar por Back também foi exercitado. |
| Voltar em lista densa (R10) | 62 disciplinas e 62 atividades, 61 no mesmo dia. Seleção da última disciplina e Back restauraram o botão de origem e a rolagem, com tolerância inferior a 3 px. |
| Primeiro uso e recuperação (R01/R02/R09/R10) | Sem registros, a ação de cadastro aparece em Disciplinas; a agenda vazia não oferece criação sem disciplina. O payload inválido de versão 999 foi preservado nas três rotas centrais. |
| Compatibilidade e backup (R08/R09) | Duas abas do mesmo contexto receberam a nova atividade, armazenada uma vez em `studycore:v1` com `schemaVersion: 1`. Exportação JSON comparada à massa original, importação inválida rejeitada, confirmação antes de substituir e leitura dos dados restaurados na disciplina. |
| Navegação, teclado e feedback (R05/R10) | Grade com cabeçalhos de coluna, linhas e células, um dia no percurso de Tab, setas, Home/End, PageUp/PageDown e Enter. Houve exercício de setas, Enter, Escape e virada de mês. Feedback DOM em regiões de status para conclusão, criação de avaliação e registro de estudo. As sessões de teste usaram tanto movimento reduzido como movimento normal. |
| Rotas e temas (R01–R10) | Smoke de /, /disciplinas, /atividades, /avaliacoes, /calendario, /estudos, /desempenho e /configuracoes. Matriz detalhada e capturas abaixo. As funções analíticas existentes seguem na rota de Progresso. |

## Testes alterados

Em `academic-ui.test.tsx`, o setup redefine o histórico da janela para isolar os parâmetros do caso anterior. Um teste novo abre uma disciplina pela URL de Notas e verifica cinco propriedades: nome da disciplina, seleção da seção, título de cada avaliação, nota localizada ou “Sem nota”, e URL de calendário com data e ID originais. Uma asserção adicional exige que a quantidade de linhas seja exatamente a quantidade de avaliações daquela disciplina. Nenhuma asserção anterior foi alterada, removida ou flexibilizada.

## Reprodução e limites

Node 24.22.3, npm 11.19.1, Chromium 156.0.8078.79, Linux. Comandos executados na worktree: `npm ci --cache /tmp/sc-cache --no-audit --no-fund`, `npm run lint`, `npm run typecheck`, `npm test`, `NEXT_TELEMETRY_DISABLED=1 npm run build` e `npm start -- -p 3221`. O app foi exercitado em Chromium através da página inicial e dos links reais do shell; bookmarks, recarga e Back foram verificações adicionais.

A massa comparável usou a data local 03/12/2026, dois cursos fictícios, duas atividades, duas avaliações e uma sessão. A região principal foi pt-BR e os fluxos com relógio controlado utilizaram America/Sao_Paulo. As dimensões de janela foram 320×844, 390×844, 768×900, 1024×900, 1440×900 e 1920×900. Os arquivos de imagem indicam tela, largura e tema. São capturas de navegador com dados de teste.

Ocorrências corrigidas durante os testes: fechamento do editor podia devolver foco a Editar depois de salvar na nova data; seta e Enter imediatos podiam selecionar o dia anterior; axe identificou dias com nome acessível incompatível com texto visível e cabeçalhos da grade sem papel semântico. As correções foram feitas no produto e reavaliadas sem desativar regras.

**Limite conhecido da fundação:** o bookmark `/calendario?dia=2100-12-30` produz `Invalid date parts: 2101-01-01` no helper de domínio, ao completar a última semana do ano máximo. Reprodução em duas compilações de produção (fundação e SC1). O intervalo de datas de dezembro de 2026 a janeiro de 2027 está coberto. Para corrigir dezembro de 2100 de forma consistente, autorizar em etapa separada o tratamento dos dias de preenchimento no domínio e suas provas de limite.

Testes em dispositivos físicos, NVDA/VoiceOver, Firefox, Safari e uma auditoria WCAG completa permanecem pendentes. A revisão operacional segue a autorização específica de SC1. Após revisão, se a base remota ainda estiver em 0845a176, a integração poderá avançar por fast-forward; se houver divergência, rever a ancestralidade e retestar antes de propor integração.

## Evidência final

Na compilação de produção do commit de código, as três jornadas passaram a 390 e 1440 px. A checagem adicional confirmou a mesma chave do registro após recarga e navegação para Disciplinas, uma única atividade com esse título persistida, a pré-seleção de Estruturas de Dados (segunda disciplina), a sessão de 37 minutos gravada nesse curso e o foco em Registrar estudo na seção Notas. A disciplina arquivada não ofereceu criação; mesmo com o parâmetro de criação no bookmark não houve formulário, sessão adicionada ou anúncio de sucesso.

- `npm ci` instalou 499 pacotes do lockfile. Lint, typecheck, 77 testes em 21 arquivos e build passaram. Uma execução intermediária com as 77 asserções verdes ainda reportou exceção assíncrona de `matchMedia` no jsdom. A detecção de largura foi corrigida e a suíte final terminou sem erros.
- A matriz de produção contém 81 auditorias axe: 60 combinações de cinco telas, seis larguras e dois temas, cinco outras rotas a 390 px claro e 16 estados abertos (formulários e seletor de data) nos dois temas e duas larguras principais. Nenhuma violação reportada, erro JS de página ou overflow horizontal nas medidas. O tema observado correspondeu ao solicitado em todas. A matriz preserva seletores e motivos das análises inconclusivas. Restam avaliações manuais de contraste em conteúdo sobreposto e dos elementos de guarda de foco dos diálogos Radix. A automação não confirma conformidade completa.
- O cronômetro capturou o intervalo entre o evento de clique em Concluir no atraso e a mutação DOM que tornou Desfazer disponível. Mesmos dois builds de produção locais, Chromium, massa, datas, viewport, movimento reduzido, sem throttling; dois aquecimentos e dez amostras por versão, em ordem alternada. Medianas (fundação → SC1): **3,0 → 3,0 ms** a 390 px, **3,0 → 3,0 ms** a 1440 px. O teste não mede pintura, INP, duração humana de um fluxo ou desempenho de dispositivo físico.
- Execuções de navegador: `python /tmp/sc1-flows.py`, `sc1-states.py`, `sc1-compat.py`, `sc1-feedback.py`, `sc1-target.py`, `sc1-matrix.py` e `sc1-timing-last.py`. Produto em localhost:3221; fundação em localhost:3218 para o ensaio de tempo. No ensaio com movimento normal as requisições observadas foram todas da própria origem.

[Comparação de telas no desktop e celular](../evidence/sc1/revisao.webp) · [Matriz com inconclusivos](../evidence/sc1/matriz.json) · [Amostras de tempo](../evidence/sc1/tempo.json)
