# S2c · Espaço da disciplina

Protótipo entregue para decisão no Gate 1. O prazo global resolve a primeira pergunta sem exigir que a pessoa saiba o nome da disciplina. A seguir, o índice abre um espaço com pendências, concluídas e avaliações relacionadas. O formulário herda a disciplina. Concluir pelo detalhe leva à mesma disciplina e focaliza Reabrir no registro movido. O calendário começa em Todas e mantém dia e filtro ao voltar do detalhe.

## Abrir e reproduzir

Base operacional `redesign/4.0` em `0845a176e621cf044c5005ca90334c4593c92d9d`. Branch `redesign/s2c-subject-workspace`. Código e evidências no commit `66671adde436717e9ff1af445ef93e206269d51f`. O commit seguinte inclui este relatório. O hash final consta da entrega.

Na raiz do checkout, execute:

```sh
python3 -m http.server 8723 --bind 127.0.0.1 --directory docs/redesign/prototypes/subject-workspace
```

Abra http://127.0.0.1:8723/index.html e escolha **Carregar demonstração**. O HTML reúne estilo, comportamento e dados, sem instalação. Recarregar esvazia o estado. A política do Chromium gerenciado bloqueou navegação por file://; o servidor local foi testado. Não há gravação em armazenamento do navegador. Tema, filtros e mudanças vivem na aba. As áreas do produto fora do recorte não aparecem na navegação do protótipo.

## Comparação reproduzida

Chromium 156, UTC, pt-BR, DPR 1. Cada ensaio principal escolhe a demonstração em um contexto novo, relógio em 29/11/2026 às 12h UTC. O JSON embutido é a saída de createDemoEnvelope da base com essa data. SHA-256 da serialização compacta com LF final: ebec8751b54a46d6be0c5a3f72f26b371ea1b03f9d604275167b44a84d46b968. Mantém os cinco vínculos, registros históricos, sessões, preferências, notas zero e nula e pesos. A consulta ao prazo filtra antes de selecionar o primeiro.

| Critério | Resultado | Evidência |
|---|---|---|
| 1. Prazo e ação antes da dobra | Passou | Abrir registro terminou a 316 px em 1440, 376 em 390 e até 407 em 320. O primeiro acionamento a partir da faixa abriu Implementar Árvore AVL; o atraso de 27/11 estava identificado. Com 61 atrasos o prazo de 01/12 permaneceu em primeiro plano. |
| 2. Calendário, leitura e volta | Passou | Novembro → dezembro → 01/12 mostrou o título. Cálculo retirou o evento da agenda e Todas o restaurou. Abrir e voltar manteve 01/12 selecionado. Seis teclas de navegação, incluindo cruzar mês e ano, exercitadas nos estados suplementares. |
| 3. Criar, localizar, concluir e reabrir | Passou | Após salvar, foco no título criado. Após conclusão e reabertura, foco no controle do mesmo UUID. Anúncios DOM completos. Teclado real com Ctrl+K, setas, Tab, Enter e Espaço em 320/390/1440; toque emulado em 320 e 390. |
| 4. Isolamento e compatibilidade | Passou no recorte | Diferença Git limitada a este relatório e à pasta do protótipo. Envelope original clonado em memória; zero pedidos HTTP após a abertura nos 18 roteiros. Aplicativo, esquema, dependências e asserções preservados. |
| 5. Reflow, nome longo, temas e movimento | Passou no recorte | Seis larguras, dois temas; variantes reduzidas nas três larguras principais. Nome extenso e semestre cheio a 320 sem overflow no Dashboard e no espaço da disciplina. Ano completo de 02/12/2026; campo com 228 px em 320. Preferência reduzida ativada durante a sessão, zero animações após troca de mês. |
| 6. Organização reconhecível sem cor | Passou na inspeção estrutural | Título/data precedem o índice; abrir disciplina reúne atividades e avaliações. Criar, concluir e reabrir retornam à disciplina indicada pelo título e pelo foco. Seleção do dia, estado, atraso e escopo têm texto ou semântica. Avaliação com participantes permanece pendente. |

Contagem por ativação de comando, excluindo preenchimento, Tab e escolha inicial da demonstração: localizar o prazo sem o nome exige uma leitura e **um acionamento** para abrir. Calendário → próximo mês → dia → registro → voltar exige cinco. No fluxo por toque: disciplina → nova atividade → salvar → abrir título → concluir → reabrir, seis ativações. Pelo teclado, no espaço da disciplina, o atalho e Enter substituem a abertura do formulário. No ensaio exclusivo de teclado, Tab no título recém-criado chega diretamente a Concluir, e Espaço reabre com o foco preservado. A troca de contexto mais custosa é sair da leitura transversal para o espaço da disciplina. No celular, uma disciplina com muitas pendências empurra as avaliações para baixo. Os roteiros demonstram acesso sem consulta prévia por nome; não medem descoberta espontânea por uma pessoa.

## Evidências e verificações

Todos os arquivos ficam em `docs/redesign/prototypes/subject-workspace/`. Em `evidence/`, os vinte PNGs combinam cinco estados (dashboard-demo, calendario-01dez, disciplina-calculo, atividade-formulario e disciplina-concluida), dois tamanhos (1440x900 e 390x844) e dois temas (claro e escuro). Sufixo normal indica a preferência de movimento. A gravação `fluxo-toque-390x844-claro-normal.mp4` dura 6,44 s. A grade e o formulário também são inspecionáveis no HTML. Abrir os PNGs na dimensão original para comparar.

Com o servidor acima em execução, Python Playwright e Chromium do ambiente, executar na pasta do protótipo:

```sh
python verify.py
python keyboard.py
python states.py
```

Resultados brutos em `evidence/results.json`, `keyboard.json` e `states.json`. A matriz principal levou 65,8 s: 12 combinações em 320×700, 390×844 e 1440×900 nos dois temas e preferências de movimento, mais 6 em 768×1024, 1024×768 e 1920×1080 nos dois temas. O ensaio principal registrou zero exceções de página. Os casos de uma disciplina/uma atividade, 60 cópias adicionais e nome extenso foram montados em páginas de ensaio separadas. Verificaram também validação de data, foco no campo inválido e calendário em cores forçadas com espaçamento ampliado.

Axe-core no Chromium: 26 auditorias a 390 e 1440 nos dois temas, cobrindo vazio, Dashboard, calendário, disciplina, detalhe, formulário e paleta (paleta auditada em desktop). A versão inicial perdeu contraste ao reduzir a opacidade na entrada do detalhe. A versão entregue anima só a posição; as 26 auditorias finais registraram zero violações. Axe deixou inconclusivas as setas do índice (contraste) e as duas setas de mês (contraste e correspondência de nome). São glifos sobre fundo sólido: tinta #172534 sobre #f6f5ef no claro, #f5f1e7 sobre #15202c no escuro. O índice usa nome textual adjacente e seta decorativa; os botões mensais têm nomes Mês anterior e Próximo mês. A leitura por tecnologia assistiva e todos os estados de interação ainda requerem conferência humana.

Node v24.22.3. npm ci com cache temporário instalou 499 pacotes. Lint, typecheck e build terminaram com código 0. O build gerou 11/11 páginas estáticas. Testes de produto: 73/75, as mesmas duas falhas de rótulos de dia no calendário da base, em tests/integration/a11y-axe.test.tsx. Nenhuma asserção alterada. Sem novas dependências ou solicitações de alteração compartilhada.

## Limites e publicação

O fluxo cobre o recorte de R01, R03, R04, R05 e R10; a compatibilidade de R09 foi protegida pelo isolamento. Sem teste humano de compreensão, NVDA, VoiceOver/TalkBack, dispositivo físico, Firefox, Safari, zoom nativo de 200% ou métricas comparáveis de LCP, CLS e latência. Para avaliação manual, usar Tab até Buscar e agir, abrir Cálculo II com a paleta, criar, concluir e reabrir a atividade e conferir foco e fala. No leitor móvel, repetir o fluxo, selecionar 01/12 e confirmar a data ao voltar do detalhe.

O coordenador confirmou no painel autenticado o rastreio de main em Production e demais branches sem atribuição em Preview. A consulta de S2c encontrou zero ambientes personalizados para a branch. O alias study-core-eight.vercel.app manteve o deployment dpl_BfELX2YEeqfpdG3ZqMQmXmJZQ66G; o horário de atualização do projeto (29/11 23:00 UTC) antecede o commit do Gate 0. Nenhum indício de alteração no roteamento. A entrega usa os arquivos versionados e o servidor local. Gate 1 aguarda decisão de Tonim.
