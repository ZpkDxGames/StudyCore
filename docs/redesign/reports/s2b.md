# S2b · Planejador semanal

Protótipo para decisão no Gate 1. Branch `redesign/s2b-weekly-planner`, base `0845a176e621cf044c5005ca90334c4593c92d9d`. O commit `69d65e05726792dc3bcc4de12562bab1cf1eeb82` contém o HTML final, os ensaios e as evidências. O commit seguinte acrescenta este relatório. Nenhuma alteração na aplicação, rotas, dados, dependências, testes ou documentação de raiz.

## Abrir e reproduzir

Na raiz do checkout, execute `python3 -m http.server 8724 --bind 127.0.0.1 --directory docs/redesign/prototypes/weekly-planner`. Abra `http://127.0.0.1:8724/index.html` e escolha **Abrir demonstração**. Após extrair o arquivo de entrega, o mesmo comando funciona na raiz do conteúdo extraído. O HTML contém toda a interface e o envelope. Recarregar a página descarta a sessão e volta à escolha inicial. O servidor só entrega o arquivo inicial. As ações operam em memória.

O Dashboard organiza os sete dias do semestre em ordem. A próxima entrega atravessa a virada de semana e mês. O atraso tem acesso direto. Na semana de 30/11 a 06/12, escolher o dia 02 abre o formulário com o prazo preenchido. Salvar retorna à semana e foca o novo registro. No Calendário, explorar a grade com setas mantém a agenda anterior até confirmar. No celular, a faixa de dias e a agenda precedem o mês.

## Rubrica

| Critério | Resultado no recorte | Evidência |
|---|---|---|
| 1. Próximo prazo e ação antes da dobra | Passou | Título AVL e limite inferior de Abrir registro dentro da viewport em 1440, 390 e 320. O atalho de 27/11 abriu a atividade atrasada. |
| 2. Novembro → dezembro e retorno | Passou | Calendário → mês seguinte → 01/12 → registro → Voltar, cinco ativações. Agenda continua em 01/12 e o foco retorna ao ID terminado em 202. No ensaio de setas, 29/11 → 30/11 → 01/12 conservou a agenda de novembro até Enter. |
| 3. Criar, localizar, concluir e reabrir | Passou nos caminhos exercitados | Em 02/12 já selecionado, por toque: Nova atividade, preencher título, salvar, abrir registro, concluir, reabrir, voltar (sete operações, contando preenchimento uma vez). Pela paleta: Ctrl+K, digitar consulta, Enter, preencher título, quatro Tabs, Enter para salvar e três Enters para abrir, concluir e reabrir. O teste fechou o detalhe por clique. Cálculo II e média eram os valores iniciais. Salvar focou o ID novo; concluir e reabrir mantiveram esse ID e o foco no controle. Os textos de status foram verificados no DOM. |
| 4. Isolamento e fixture | Passou no protótipo | O JSON inicial é a saída da função da base para 29/11/2026. Estado inicial vazio, opt-in, sem storage, tráfego de ação ou mudança de esquema. Os fluxos de produto fora deste recorte continuam na base. |
| 5. Reflow, nomes, datas, tema e movimento | Passou nos cenários medidos | 18 perfis e oito ensaios adicionais. O formulário mostrou 02/12/2026. O cenário cheio conservou a AVL e abriu 61 atrasos com o nome extenso a 320 px. Não houve overflow horizontal de página nos pontos medidos. |
| 6. Distinção sem cor | Passou em inspeção estrutural | Ordem semanal, datas numéricas, título serifado, texto de situação, agenda e foco após criação orientam o percurso. A decisão sobre reconhecibilidade por estudantes permanece no Gate 1. |

A principal vantagem é poder acrescentar uma atividade diretamente no dia e reencontrá-la ali. O custo aparece no celular: a agenda acima da grade mensal exige deslocamento para escolher uma data distante. O formulário permite alterar o prazo para fora da semana de origem. Nesse caso o novo registro pode ficar fora da lista visível e o retorno cai no título; o ensaio comparativo cobriu a criação na semana em exibição.

## Evidências e limites

A pasta [evidence](../prototypes/weekly-planner/evidence/) contém 16 PNGs comparáveis, quatro estados × dois tamanhos × dois temas, em movimento normal. Os prefixos são dashboard, calendario-01dez, criar-02dez e concluida. Há dois PNGs adicionais de atrasos a 320 × 700, sem misturar dados de estresse às capturas principais. O vídeo [roteiro-390x844-claro-normal.webm](../prototypes/weekly-planner/evidence/roteiro-390x844-claro-normal.webm) dura 9,92 s.

[verification.json](../prototypes/weekly-planner/evidence/verification.json) registra 49,95 s. Chromium 156, axe-core 4.14.1, pt-BR, UTC, DPR 1, relógio de referência 29/11/2026 ao meio-dia. Cada perfil começou com contexto novo. 1440×900, 390×844 e 320×700 nos dois temas e preferências de movimento. 768×1024, 1024×768 e 1920×1080 nos dois temas, movimento normal. Caminhos móveis por toque emulado; criação desktop pela paleta. A auditoria axe injetou o script local no navegador de teste com bypass de CSP; o HTML distribuído mantém CSP e connect-src none. Estado vazio, único, cheio e fronteira estão em [states.json](../prototypes/weekly-planner/evidence/states.json).

Foram 16 auditorias axe nos estados comparativos a 390 e 1440, claro e escuro, sem violações detectadas na versão final. A primeira execução encontrou sete nomes de botões do Dashboard divergentes do texto visível. O nome passou a ser composto pelo conteúdo do próprio botão. O JSON lista seletores inconclusivos, incluindo contraste e nomes das setas; a verificação automatizada não resolve esses casos. O estado de confirmação usa texto imediato, feedback breve com movimento normal e atualização direta com movimento reduzido. A troca de preferência em sessão e o reflow com cores forçadas e espaçamento ampliado foram exercitados no roteiro adicional. Foco e regiões de status foram inspecionados pelo navegador, sem validação auditiva.

Para repetir, iniciar o servidor acima e, em outro terminal na raiz, executar:

```sh
AXE_PATH="$PWD/node_modules/axe-core/axe.min.js" python3 docs/redesign/prototypes/weekly-planner/verify.py
python3 docs/redesign/prototypes/weekly-planner/states.py
```

Os scripts de evidência usam Python Playwright e /usr/bin/chromium disponíveis no laboratório. Nenhuma instalação adicional é necessária para usar o HTML. npm ci falhou no cache padrão indisponível; com --cache /tmp/s2npm instalou 499 pacotes. Lint, typecheck e build passaram. Testes do produto: 73/75, mesmas duas falhas de rotulagem do Calendário em tests/integration/a11y-axe.test.tsx do S0. Sem alteração de asserções.

Pendentes: zoom real a 200%, certificação de contraste nos casos inconclusivos, leitor de tela, dispositivo físico, Firefox/Safari e perfil de desempenho. O teclado da grade e o uso da paleta foram exercitados em segmentos; a navegação inteira usando somente teclado desde a abertura inicial não foi cronometrada. No NVDA/Chrome e no TalkBack ou VoiceOver, percorrer novembro com setas ou gestos, confirmar 01/12, ouvir data e contagem, abrir e voltar, criar em 02/12, concluir e reabrir. Conferir a fala, o foco e o ID preservado.

Antes do push, a consulta do ambiente personalizado desta branch retornou lista vazia. O projeto manteve updatedAt 1795993219505; o alias de produção continuou em dpl_BfELX2YEeqfpdG3ZqMQmXmJZQ66G, como no S0. Somados à verificação autenticada do orquestrador (Production em main e Preview nas branches sem associação), esses dados sustentam o push isolado. A entrega executável é o HTML local.
