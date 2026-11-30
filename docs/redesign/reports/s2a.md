# S2a · Mesa do dia

Protótipo pronto para revisão no Gate 1. Branch local `redesign/s2a-daily-desk`, base `0845a176e621cf044c5005ca90334c4593c92d9d`, implementação e evidências em `c9cca6b560fb33e46691be6f36f737c22eb00502`. A consulta Vercel retornou zero ambientes personalizados para esta branch. O resumo do projeto não expôs a branch de produção atual; entrega por arquivo, sem push, PR ou prévia verificada.

## Abrir e reproduzir

Na raiz do repositório ou do ZIP extraído, execute:

```sh
cd docs/redesign/prototypes/daily-desk
python3 -m http.server 4173 --bind 127.0.0.1
```

Abra http://127.0.0.1:4173/index.html e escolha **Carregar demonstração**. Para o ensaio de carga, recarregue e escolha **61 atrasos**. O HTML reúne estilo, JavaScript e dados. O servidor fornece apenas o documento inicial. O Chromium gerenciado bloqueou a navegação file://. Para repetir a automação no repositório, mantenha o servidor aberto, execute npm ci na raiz e rode python3 verify.py na pasta do protótipo com Playwright para Python e Chromium já disponíveis.

## Roteiro e resultados

Chromium 156.0.8078.79, pt-BR, UTC, DPR 1, 29/11/2026 às 12h. A matriz automatizada levou 74,2 s. Foram 18 contextos novos, com reinício entre métodos e cenários. Em 320, 390 e 1440 px, ambos os temas e movimentos. Em 768, 1024 e 1920 px, ambos os temas com movimento normal. As capturas principais usam a demonstração exata. O único arquivo com “dense” é suplementar.

| Critério | Resultado | Evidência |
|---|---|---|
| 1. Prazo e ação antes da dobra | Passou | A linha inteira de Implementar Árvore AVL (01/12) terminou em 518/530/597 px para 1440/390/320. Com 61 atrasos, em 583/614/679 px. A primeira linha mostrou o atraso de 27/11. Nenhuma escolha de semana ou disciplina. |
| 2. Agenda e retorno | Passou | Calendário → Próximo → 01/12 → registro → Voltar, cinco ações no desktop, seis com Menu no celular. O foco voltou à linha original e dezembro permaneceu selecionado. Seta para a esquerda explorou 30/11 sem alterar a agenda; seta direita e Enter confirmaram 01/12. |
| 3. Criar, concluir, reabrir | Passou no Chromium | 18 criações por teclado e 18 por toque emulado, com o mesmo ID recuperado em cada fluxo. Ctrl+K, Enter, título, Tab duas vezes, data, Tab duas vezes, Enter: nove ações contando cada entrada de texto como uma. Tab e Enter concluíram. Ctrl+K, busca, Enter, Tab duas vezes e Enter reabriram. Por toque: Nova atividade, preencher título, preencher data, salvar, Concluir, Desfazer (seis ações lógicas; a automação preencheu texto e exercitou também uma data inválida). Cálculo II e prioridade média já selecionados. Após concluir, foco em Revisão de Casos de Uso; após reabrir, na linha de Revisar integrais. Região de status conferida para criação, conclusão e reabertura. |
| 4. Integridade e isolamento | Passou no escopo | HTML em memória, sem armazenamento, sem requisição adicional registrada. Saída do gerador da base incorporada e comparada byte a byte (JSON indentado, LF final, SHA-256 21694c9baf6d1b9cab0f6cc48fc4633835912385d1310010ba5607ca0971756b). Zero alterações em produto, esquema, testes existentes e dependências. |
| 5. Legibilidade e movimento | Passou nos cenários executados | Fila vazia, atividade única e carga de 60 cópias por execução. Sem overflow horizontal nas medições da fila. Data completa visível no formulário. Ao selecionar dia, uma animação ativa em movimento normal e zero com redução. Forced colors, espaçamento ampliado e movimento reduzido simultâneos a 320 px mantiveram largura, foco e anúncio da agenda. |
| 6. Fluxo reconhecível sem cor | Passou na inspeção estrutural; percepção humana pendente | Ordem, rótulos “Em atraso”, “Próxima entrega” e “Na sequência”, hierarquia de títulos, sublinhado de conclusão e posição da agenda distinguem escolhas e destinos. A seleção sobrevive à abertura de detalhes. Sem pesquisa com usuários. |

## Evidências

A partir de `docs/redesign/prototypes/daily-desk/evidence/`, os 12 PNG principais seguem `{dashboard-demo,calendar-dec01,create-filled}-{1440x900,390x844}-{light,dark}-normal.png`. A gravação `flow-390x844-light-normal.mp4` tem 9,1 s. `dashboard-dense-320x700-light-normal.png` documenta a condição mais apertada. `runs.json` registra IDs, foco, anúncios, dobra, movimento, erros e axe; `adaptation.json` registra adaptação em sessão. Roteiro em `../verify.py`.

Na base: npm ci (499 pacotes), lint, typecheck e build aprovados. Vitest 73/75; as duas falhas preexistentes de label-content-name-mismatch em tests/integration/a11y-axe.test.tsx ocorreram nos módulos vazios e populados. No protótipo, 14 auditorias axe reais a 390 px, sete estados em cada tema (vazio, fila, calendário, detalhe, paleta, erro de data e formulário). Zero violações ou regras incompletas nessas auditorias. Zero erros JavaScript nas execuções.

## Limites e observações

A amostra curta comprime os atrasos e preserva espaço para o prazo seguinte. Para conferir todos os demais atrasos, é necessário expandir a lista. A 320 px, o cabeçalho quebra em duas linhas e o cenário denso deixa apenas 21 px abaixo da próxima entrega; esse é um limite observado. A primeira captura de 390 px mostrou uma quebra indevida em 01/12; a correção reserva uma coluna para a data e impede sua quebra.

O escopo interativo cobre as duas superfícies, detalhe, busca, criação, conclusão e reabertura. A tela vazia oferece cenários de ensaio. As oito rotas e R01–R10 pertencem ao produto, cuja árvore não foi alterada. Pendentes: zoom real de 200%, todos os pares de contraste e alvos de toque manuais, Safari/Firefox, aparelho físico e leitura de tela. Para NVDA/Chrome e VoiceOver/TalkBack: abra a fila, identifique prazo e ação, navegue pelo mês e volte do detalhe; crie a atividade, conclua e reabra, registrando a fala e o foco percebidos. O ensaio automatizado verificou texto na região viva, sem escuta de voz sintetizada.
