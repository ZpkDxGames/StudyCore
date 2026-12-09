# StudyCore

**Organização acadêmica, da semana à próxima entrega.**

Planeje aulas e blocos de estudo, acompanhe prazos e entenda seu desempenho em um só lugar. O StudyCore foi desenvolvido em português brasileiro como projeto de **Engenharia de Prompt**, com o Google Antigravity e revisão humana.

**5.0.0** · Next.js · TypeScript · MIT

[**Abrir StudyCore 5.0 ↗**](https://study-core-eight.vercel.app/) · [**Experimentar com dados fictícios ↗**](https://study-core-eight.vercel.app/scheduler-preview) · [Documentação](docs/README.md)

![Planejador semanal do StudyCore com aulas, blocos de estudo e um conflito sinalizado](docs/evidence/5.0/planejar-desktop.png)

*Captura real da beta 5.0 no desktop, com dados fictícios. Veja também a [agenda no celular](docs/evidence/5.0/agenda-mobile.png) e os [gráficos de desempenho](docs/evidence/5.0/desempenho-desktop.png).*

## Demonstração em um minuto

1. Na [demonstração pública](https://study-core-eight.vercel.app/scheduler-preview), selecione **Carregar semana fictícia**. Não é necessário criar conta e a demonstração não altera o espaço de trabalho.
2. Em **Planejar**, abra um conflito. Mova o bloco de estudo sugerido e use **Desfazer** para voltar ao horário anterior.
3. Em **Desempenho**, carregue a amostra de notas. Compare **0,00** com **—** (sem nota). No celular, experimente a agenda do dia e o menu compacto.

## O que a versão 5.0 organiza

| Área | Recursos |
| --- | --- |
| Planejar e Calendário | Aulas recorrentes, blocos de estudo, conflitos de horário, agenda responsiva e visão mensal. |
| Disciplinas, Atividades e Avaliações | Organização do semestre, entregas pendentes e concluídas, prazos, notas e pesos. |
| Hoje, Estudos e Desempenho | Resumo do semestre, sessões de estudo e gráficos de tempo e médias ponderadas. |
| Configurações | Temas, transferência guiada e backup JSON com validação e confirmação. |

## Dados, backup e acesso à versão anterior

O espaço de trabalho abre em [**StudyCore 5.0**](https://study-core-eight.vercel.app/) e salva os registros no **IndexedDB do navegador**. Não há cadastro nem sincronização entre dispositivos. Use **Configurações** para exportar um backup JSON antes de limpar dados do navegador, trocar de aparelho ou importar outro arquivo.

Já usava o StudyCore? Abra a 5.0 **no mesmo navegador, perfil e endereço** em que salvou os dados. Em **Configurações**, escolha **Verificar dados legados (somente leitura)**, revise as contagens, exporte uma cópia JSON do legado e confirme apenas se quiser copiar. A cópia guiada não sobrescreve um espaço 5.0 já preenchido. Ela não apaga nem altera os originais: [a versão anterior continua acessível para recuperação em `/legado`](https://study-core-eight.vercel.app/legado). A importação de um backup JSON válido é uma alternativa quando os registros antigos estão em outro navegador ou dispositivo. Consulte [compatibilidade e recuperação](docs/RELEASE_5_0.md#transferência-e-backup).

## Engenharia de Prompt

O trabalho foi dividido em etapas de planejamento, implementação e revisão. No Google Antigravity, cada correção partiu de um comportamento observável, especificou o resultado esperado e terminou com um reteste.

**Um caso verificável:** ao voltar da agenda do celular para a grade do desktop, a página saltava de **33 px para 153 px** de rolagem sem mudança de seleção no celular. Depois da correção, a grade voltou aos **33 px**. Um teste de controle confirmou que escolher outro evento na agenda compacta ainda reposiciona a grade quando necessário.

| Evidência | O que mostra |
| --- | --- |
| [Prompt inicial](MASTER_PROMPT.md) e [roteiro de prompts](PROMPTS.md) | Pedido inicial de planejamento e modelos de instrução para cada etapa. |
| [Requisitos do projeto](PROJECT.md) e [registro de desenvolvimento](DEVELOPMENT_LOG.md) | Escopo, decisões, correções e resultados reais, separados das propostas. |
| [Relatório da correção no calendário](docs/redesign/scheduler-5.0/slice-09b-calendar-continuity.md) | Reprodução do salto, comportamento esperado e evidências do reteste. |
| [Índice da entrega acadêmica](docs/README.md#entrega-acadêmica) | Código público, capturas reais e referências para o Diário de Bordo. |

## Executar localmente

Requer **Node.js 24 ou superior** e npm.

```bash
git clone https://github.com/ZpkDxGames/StudyCore.git
cd StudyCore
npm ci
npm run dev
```

Abra [localhost:3000](http://localhost:3000/) ou use a porta indicada pelo terminal. Para verificar o projeto: `npm run lint`, `npm run typecheck`, `npm run test` e `npm run build`. Após o build, `npm run start` serve a compilação local.

## Arquitetura e limitações

A interface usa Next.js (App Router), React, TypeScript e Tailwind CSS. Zod valida os dados e Vitest cobre fluxos e regras. A [interface 5.0](src/features/scheduler-preview/) e a [persistência no navegador](src/features/scheduler-preview/idb-preview/) são separadas das [regras de domínio](src/lib/domain/). Apagar os dados do site no navegador também remove os registros locais. Para conferir os testes executados e os limites da validação, veja o [registro de desenvolvimento](DEVELOPMENT_LOG.md); testes automatizados não equivalem a certificação de acessibilidade.

[Notas da versão 5.0](docs/RELEASE_5_0.md) · [Changelog](CHANGELOG.md) · [Histórico do projeto](docs/HISTORICO.md) · [Licença MIT](LICENSE)
