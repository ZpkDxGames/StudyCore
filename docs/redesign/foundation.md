# Fundação da Mesa do dia

## Contratos de implementação

| Superfície | Contrato para as próximas ondas |
|---|---|
| Shell e rotas | O layout raiz mantém o menu, tema, salto para `#main-content` e região de resultado entre rotas. Cada página exporta seu próprio título. A navegação move o foco para o conteúdo. Escape devolve o foco ao acionador. |
| Cores e tipografia | Usar os papéis de fundo, texto, acento, borda, foco e estado em `src/app/styles/tokens.css`. O tema Sistema acompanha o sistema operacional pela preferência já existente. A classe `desk-mast` usa título serifado fluido; datas e valores usam algarismos tabulares. A cor da disciplina acompanha seu nome. |
| Ações | `Button` e `IconButton` preservam semântica nativa, foco visível e nome acessível. `QuickCreate` abre o formulário real da disciplina ativa. A paleta pesquisa destinos, ações e títulos pendentes. O acionador precisa sobreviver ao fechamento; formulários compartilhados recebem `restoreFocusTo`. |
| Resultados | `announce(message)` publica em uma região de status atômica montada no shell. Usar texto sobre a mudança feita. Alegações de gravação dependem do estado da persistência. Erros da ação e do armazenamento continuam no banner. A fila mantém a confirmação e a ação Desfazer juntas. |
| Fila | A ordem de prazo e prioridade vem do domínio. Separar atraso de próximo prazo futuro, permitir expandir todos os atrasos. As abas de dias mantêm avaliações, estudo e destino de calendário. O estudo semanal é um total aqui; o gráfico permanece em Desempenho. |
| Formulários | Os mesmos campos, validação e ações existentes atendem a página e o atalho. `ModalDialog` gerencia foco, Escape e contenção; `DatePicker` aceita digitação brasileira e teclado. A grade do formulário reserva espaço para a data. |
| Movimento | Feedback de pressão, abertura e fechamento de sobreposições, mudança de rota e confirmação da fila usam CSS nativo em `motion.css`. O foco e a atualização dos dados independem da animação. Com movimento reduzido, os componentes mostram o estado final. |
| Propriedade | S3 mantém componentes compartilhados, estilos, tokens e shell. F1 recebe Dashboard e Atividades, F2 Calendário e Estudos, F3 registros acadêmicos e Desempenho, F4 Configurações. Solicitar alterações compartilhadas ao coordenador. S4 consolida os registros de release. |

## Galeria de estados reais

Capturas locais do build de produção. Os cenários preenchidos usam demonstração fictícia por escolha explícita, em 29/11/2026, UTC. Movimento normal, DPR 1.

| Estado | Evidência |
|---|---|
| Primeiro acesso · 390×844 | [Vazio, claro](evidence/s3/empty-390-light.png) |
| Mesa com fila e contexto · 1440×900 | [Claro](evidence/s3/dashboard-1440-light.png) · [Escuro](evidence/s3/dashboard-1440-dark.png) |
| Mesa compacta · 390×844 | [Claro](evidence/s3/dashboard-390-light.png) · [Escuro](evidence/s3/dashboard-390-dark.png) |
| 61 atrasos e disciplina longa · 320×700 | [Fila densa](evidence/s3/dense-320-light.png) |
| Formulário real de atividade · 390×844 | [Claro](evidence/s3/create-light.png) · [Escuro](evidence/s3/create-dark.png) |
| Cadastro, busca, conclusão e navegação por toque emulado · 390×844 | [Gravação](evidence/s3/touch-390-light.mp4) |
| Estados de erro, confirmação, reabertura e recuperação | [Resultados do navegador](evidence/s3/states.json) · [Formulários e foco](evidence/s3/flows.json) |

## Revisão visual do Gate 2

A revisão substitui as superfícies do caderno por um trilho petróleo, leitura em papel marfim no claro e superfícies profundas com prazo âmbar no escuro. A ação da próxima entrega vem antes dos atrasos. O resumo do semestre usa linhas de leitura, com valor alinhado à direita. A galeria da primeira proposta permanece acima.

- Desktop, 1440×900: [comparação clara](evidence/s3-revision/comparacao-1440-light.webp) · [comparação escura](evidence/s3-revision/comparacao-1440-dark.webp)
- Celular, 390×844: [comparação clara](evidence/s3-revision/comparacao-390-light.webp) · [comparação escura](evidence/s3-revision/comparacao-390-dark.webp)
- [Fila densa em 320×700](evidence/s3-revision/dense-320-light.png) · [Primeiro uso em 320×700](evidence/s3-revision/first-320-light.png) · [Verificações e inventário](reports/s3-revision.md)
