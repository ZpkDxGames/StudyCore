# S3 · Revisão editorial da Mesa do dia

**Entrega para revisão do coordenador no Gate 2.** Tonim autorizou esta revisão após considerar a primeira proposta visual simples demais. A fila e os formulários continuam reais. A decisão sobre as próximas telas permanece com Tonim.

## Partida, autoria e escopo

Base e ponta remota inicial conferidas em `493b949813f01177138c00fc0276fcce45637492`. Mesma branch `redesign/s3-foundation`, mesmo [PR de rascunho #2](https://github.com/ZpkDxGames/StudyCore/pull/2) para `redesign/4.0`. O SHA publicado acompanha a entrega do coordenador. Sem alterações em telas de feature fora do Dashboard, domínio, estado, armazenamento, validação, tipos, dependências, workflows, configurações de deploy ou logs de release. Em PROJECT.md mudou somente a identidade visual. O vocabulário de produto permanece em português.

## O que saiu, o que entrou e por quê

| Área e arquivo | Decisão |
|---|---|
| tokens.css | Substituídos os valores compartilhados de canvas, superfícies, separadores, texto, acento, foco e gráficos. Excluídos desk-violet, desk-peach, desk-base, desk-hero-ink/muted, desk-panel-shadow e desk-float-shadow, incluindo os blocos duplicados de fallback. O claro combina tinta petróleo com papel; o escuro usa verde profundo e um prazo de fundo âmbar. O trilho e a próxima entrega têm pares próprios de texto e foco. |
| surfaces.css | Removidos os fundos radiais do workspace, sidebar, status local, métricas e dialog, o gradiente do botão primário, o cover pautado e as cores posicionais de cartões. Saíram os seletores sem chamadores de hero, chip, CTA, ilustração, arranjo antigo do Dashboard e barras de ritmo. As superfícies compartilhadas que ainda têm chamadores (cover, ruling, métricas, controles, caixas de diálogo) usam agora fundos sólidos. |
| motion.css e desk.css | Removidos animação e keyframes da antiga arte decorativa. O CSS editorial é o proprietário do trilho, da folha do prazo e da composição da Mesa. Navegação ativa leva marca vertical e peso; hover dos links e da ação da entrega ganha sublinhado; o dia selecionado leva traço inferior. O layout troca duas colunas por um fluxo único no celular. |
| DashboardView, WeekAgenda, BrandMark | A data extensa introduz a Mesa. O prazo futuro tem título serifado, data e ação explícita mesmo em 320 px. A lista expansível de atrasos vem em seguida e o resumo do semestre usa linhas com valores alinhados. O primeiro uso identifica a ação de cadastrar e mantém a demonstração opt-in. Mantida a geometria da marca; suas faces adotam as cores da identidade. |
| Elementos preservados | Células de intensidade e estado futuro em Estudos, controles de seleção/data, dropzone de backup, feedback, geometria de confirmação e animações de menu, rota e diálogo continuam necessários às outras rotas. Seus seletores específicos seguem em surfaces.css/motion.css; os módulos conservam DOM, ações e propriedade anteriores. Cores de disciplina continuam a vir dos registros e aparecem ao lado do nome. |

## Verificação

- Node 24.22.3, npm 11.19.1, Chromium 156. O npm ci padrão falhou por cache sem escrita, e npm ci --cache /tmp/s3-cache instalou os 499 pacotes. Lint, typecheck e build de produção passaram. npm test: **74 passaram, 2 falharam, 76 no total**. As duas falhas existentes de nomes de dias em Calendário, nos testes de rotas vazias/preenchidas, seguem atribuídas a F2.
- Na primeira execução, um terceiro teste esperava que concluir o primeiro botão reduzisse o número de botões visíveis. Com a fila futura primeiro, a próxima entrega legitimamente ocupa essa posição. O teste passou a exigir o título acionado, a persistência de seu status, exatamente uma pendência a menos e o nome da próxima entrega. No teste de contraste, o par texto-muted × sidebar foi substituído pelo texto e legenda reais do trilho, além de sua marca, e foram acrescentados os três pares da entrega. O limiar continua 4,5:1 nos três modos.
- Comparações reais dos dois builds, 29/11/2026 às 12h UTC, pt-BR, DPR 1, mesma demonstração ativada, movimento normal, seis larguras e dois temas para o smoke. As quatro pranchas mostram o mesmo viewport lado a lado. [Galeria](../foundation.md#revisão-visual-do-gate-2)
- Em 320×700 com 61 atrasos e disciplina longa, a linha futura completa termina em **510,5 px**, contra 651,5 px na primeira proposta. O primeiro cadastro termina em **517,4 px** no primeiro uso de 320 px em ambos os temas. [Fila densa](../evidence/s3-revision/dense.json) · [Geometria e contraste](../evidence/s3-revision/geometry-contrast.json)
- Matriz de 96 navegações no servidor de produção (oito rotas, seis larguras, dois temas). Axe executado nas oito rotas em ambos os temas a 390 px: 21 nomes divergentes em cada execução do Calendário. Formulário de atividade, sua validação, formulário de estudo e paleta também passaram pelas auditorias abertas. Análises automáticas inconclusivas são registradas por seletor. [Matriz](../evidence/s3-revision/matrix.json) · [Axe](../evidence/s3-revision/axe.json) · [Estados abertos](../evidence/s3-revision/axe-open.json)
- Contraste verificado a partir de cores computadas nas superfícies sólidas. No claro/escuro respectivamente: título da entrega 8,90/8,75; disciplina 7,20/6,45; ação 8,09/10,83; limite de controle no canvas 4,01/5,37; foco sobre a entrega 9,36/8,10; sobre o trilho 7,14/11,31. Inspeção visual de celular/desktop, com leitura do texto completo e identificação da ação. Não é certificação.
- Criação pela Mesa, conclusão pela paleta em outra rota, desfazer na fila, foco após navegação e fechamento, data completa, movimento reduzido, forced colors e espaçamento de texto têm registros de navegador. [Fluxos](../evidence/s3-revision/flows.json) · [Estados](../evidence/s3-revision/states.json). NVDA, VoiceOver/TalkBack em dispositivo físico, Safari e Firefox permanecem pendentes.

### Resultado por critério

| Critério | Veredito e limite |
|---|---|
| Identidade clara/escura, hierarquia e primeiro uso | Implementado e comparado no mesmo dado e relógio. A aceitação visual pertence a Tonim. |
| Reflow e estresse | Passou: zero overflow horizontal nas 96 visitas. A ação “Concluir” está inteiramente visível em 320×700, inclusive o texto. |
| Navegação, formulários e ações | Passou nos fluxos exercitados. Os 24 campos de data medidos nos formulários de Avaliações/Estudos e os 12 do atalho de atividade couberam. Em cada tema, 14 Tab e 14 Shift+Tab em menu, paleta, atividade, seletor de data e sessão mantiveram o foco dentro do diálogo ativo. [Data e foco](../evidence/s3-revision/forms-focus.json) |
| Axe e contraste | Dashboard e quatro estados abertos em cada tema sem violações. Fora da Mesa, Calendário continua com a falha conhecida. Em Desempenho, contraste de 20 alvos por tema ficou inconclusivo; nos diálogos houve aria-hidden-focus inconclusivo. A contenção de foco foi verificada no navegador; cobertura exaustiva de leitores reais continua pendente. |
| Movimento reduzido e cores forçadas | Passou nos roteiros exercitados. Nos seis tamanhos e dois temas o formulário reduziu a animação a duração residual e sem transformação. Com cores forçadas e espaçamento de texto, as oito rotas mantiveram 320 px e o primeiro Tab alcançou o salto ao conteúdo. |
| Git e implantação | Branch já associada a Preview; o SHA original desta revisão constava como Preview sem alvo de produção. O projeto tem o mesmo updatedAt (1795993219505) da verificação autenticada main=Production e demais branches não atribuídas=Preview, nenhum ambiente personalizado, alias de produção em dpl_BfELX2YEeqfpdG3ZqMQmXmJZQ66G e nenhum workflow ou arquivo de roteamento Vercel versionado. Publicação apenas por avanço da branch do PR existente. |

Para abrir localmente, fazer checkout do SHA entregue, usar Node 24+, executar npm ci, npm run build e npm start. Abrir http://localhost:3000 com um perfil local descartável. A demonstração depende de escolha explícita. Para inspecionar foco e anúncio com NVDA ou TalkBack/VoiceOver, criar uma atividade pela Mesa, encontrá-la pela paleta em outra rota, concluí-la e ouvir o resultado; repetir Escape e navegação para conferir o destino do foco.

## Laboratório pareado

Mesmo Chromium, servidor aquecido, 390×844, CPU 4×, rede 40 ms e 10/2 Mbit/s, cache HTTP desativado, três navegações por rota e cinco aberturas do formulário de Atividades por versão. O valor de cada gesto é o maior Event Timing no gesto, com resolução de 8 ms. [Coletor](../evidence/s3-revision/lab.py) · [Primeira S3](../evidence/s3-revision/lab-previous.json) · [Revisão](../evidence/s3-revision/lab-revision.json)

| Medida | Primeira S3 (nova execução) | Revisão | Resultado |
|---|---:|---:|---|
| LCP da Mesa, ms | 1024, 908, 972 | 1028, 948, 956 | Mediana 972 → 956; três visitas por versão. |
| Máximo de LCP nas oito rotas | 1344 ms | 1520 ms | O pior valor observado subiu 176 ms; todos abaixo de 2500 ms. |
| CLS máximo das 24 visitas | 0 | 0 | Dentro da meta de 0,1. |
| Abertura do formulário, ms | 440, 304, 184, 376, 232 | 352, 232, 280, 184, 176 | Mediana 304 → 232, máximo 440 → 352. **Falhou** a meta de 200 ms em três das cinco aberturas da revisão. O ensaio original de S3 registrou 256 ms em uma abertura. |
| JS gzip, soma dos chunks | 552239 bytes | 552202 bytes | −37 bytes. |
| CSS gzip, soma dos chunks | 13314 bytes | 11889 bytes | −1425 bytes (−10,7%). |

Os tempos são de laboratório local. A dispersão das cinco aberturas limita a atribuição da diferença ao desenho visual. A investigação de latência permanece aberta para o coordenador.
