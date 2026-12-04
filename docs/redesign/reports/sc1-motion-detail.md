# Planejar e Disciplinas — candidato local

Base SC1 `669c0db49aeb7b8c156f85480560d14ab94e0fb7`. A revisão preserva as rotas e registros da 4.0. A comparação usa a mesma massa fictícia, data de referência de 3 de dezembro de 2026 e navegador Chromium em português do Brasil.

O mês e seus totais abrem Planejar. A agenda tem uma folha de data e mantém o registro salvo em destaque. O caderno de disciplinas reúne índice, identificação, média ponderada e lançamentos por data. No telefone, calendário, agenda e ficha usam um painel por vez. A navegação de mês desliza na direção escolhida. Agenda, abas e confirmações têm transições locais que respeitam a preferência de movimento reduzido.

Os pares em [evidence](../evidence/sc1-motion-detail/) mostram Planejar com 2 de dezembro selecionado e Notas de Cálculo II em 1440 × 900, 390 × 844 e 320 × 844 nos dois temas. O vídeo registra o percurso a partir de Hoje.

Verificações locais passaram com npm ci, lint, typecheck, 77 testes existentes em 21 arquivos e build de produção. O percurso por teclado e ponteiro passou a 1440 e 390 px com e sem movimento reduzido. Incluiu conclusão e desfazer, navegação entre meses, seleção por seta e Enter, Escape no seletor após abertura, criação no dia 2 de janeiro, abertura da mesma atividade na disciplina e retorno com o histórico do navegador. Os dois retornos preservaram o foco. Sem erros no console, requisições externas no percurso ou transbordamento horizontal nas capturas. Uma primeira execução rápida enviou Escape antes da confirmação de abertura do seletor e fechou o formulário. O teste repetido aguardou o foco dentro do seletor. O comportamento de Escape durante essa janela de abertura permanece uma ressalva.

Sem alterações nos testes, dados persistidos, dependências ou camadas protegidas. Safari, Firefox, aparelhos físicos e leitores de tela não foram verificados nesta revisão.

## Escape imediato no seletor de data

Comparação pareada no Chromium 156.0.8078.79 a 1440 × 900, tema claro, mesma massa fictícia, data fixa e mesma rota de Planejar em 02/12/2026. Cada tentativa começou em um contexto limpo. O roteiro clicou em Nova atividade e no botão do seletor, enviou Escape imediatamente após o clique, aguardou 350 ms e verificou quantos diálogos ficaram abertos e se o foco voltou ao botão do seletor. A ordem das duas versões alternou a cada par. Foram 12 tentativas por versão e preferência de movimento.

| Movimento | Versão | Fechou também o formulário | Preservou o formulário e devolveu foco ao seletor |
|---|---|---:|---:|
| Padrão | Base 669c0db | 7 | 5 |
| Padrão | Candidato c0c4b89 | 7 | 5 |
| Reduzido | Base 669c0db | 9 | 3 |
| Reduzido | Candidato c0c4b89 | 9 | 3 |

O comportamento antecede a revisão visual. Esta verificação alterou apenas este relatório. O seletor e o diálogo compartilhado continuam com a implementação da base.
