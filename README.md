# StudyCore

**Organização acadêmica, da semana à próxima entrega.**

Planeje aulas e blocos de estudo, acompanhe prazos e entenda seu desempenho em um só lugar. O StudyCore foi desenvolvido em português brasileiro como projeto de **Engenharia de Prompt**, com o Google Antigravity e revisão humana.

**5.0 beta** · Next.js · TypeScript · MIT

[**Abrir demonstração pública ↗**](https://study-core-eight.vercel.app/scheduler-preview) · [Roteiro de demonstração](#demonstração-em-um-minuto) · [Como o projeto foi desenvolvido](#engenharia-de-prompt)

![Planejador semanal do StudyCore com aulas, blocos de estudo e um conflito sinalizado](docs/evidence/5.0/planejar-desktop.png)

*Grade semanal no desktop, com dados fictícios. Veja também a [agenda no celular](docs/evidence/5.0/agenda-mobile.png) e os [gráficos de desempenho](docs/evidence/5.0/desempenho-desktop.png).*

## Demonstração em um minuto

1. Na [demonstração pública](https://study-core-eight.vercel.app/scheduler-preview), selecione **Carregar semana fictícia**. Nenhum cadastro no aplicativo é necessário.
2. Em **Planejar**, abra um conflito. Mova o bloco de estudo sugerido e use **Desfazer** para voltar ao horário anterior.
3. Em **Desempenho**, carregue a amostra de notas. Compare **0,00** com **—** (sem nota). No celular, experimente a agenda do dia e o menu compacto.

> **O que está publicado:** a beta usa dados temporários para demonstrar os fluxos. A [versão com dados salvos no navegador](https://study-core-eight.vercel.app/) continua disponível na raiz, com backup JSON em **Configurações**. A integração experimental de backup 5.0 com IndexedDB não foi publicada.

## Engenharia de Prompt

O trabalho foi dividido em etapas de planejamento, implementação e revisão. No Google Antigravity, cada correção partiu de um comportamento observável, especificou o resultado esperado e terminou com um reteste.

**Um caso verificável:** ao voltar da agenda do celular para a grade do desktop, a página saltava de **33 px para 153 px** de rolagem sem mudança de seleção no celular. Depois da correção, a grade voltou aos **33 px**. Um teste de controle confirmou que escolher outro evento na agenda compacta ainda reposiciona a grade quando necessário.

| Evidência | O que mostra |
| --- | --- |
| [Prompt inicial](MASTER_PROMPT.md) e [roteiro de prompts](PROMPTS.md) | O pedido inicial de planejamento e os modelos de instrução para cada etapa. |
| [Requisitos do projeto](PROJECT.md) e [registro de desenvolvimento](DEVELOPMENT_LOG.md) | Escopo, decisões, correções e resultados registrados durante o trabalho. |
| [Relatório da correção no calendário](docs/redesign/scheduler-5.0/slice-09b-calendar-continuity.md) | Reprodução do salto, comportamento esperado e evidências do reteste. |

A [revisão acadêmica publicada](https://github.com/ZpkDxGames/StudyCore/commit/92dfaf3c09085ebb9d88ad90964fcb3c583b7160) passou em **152 testes automatizados**, além de verificações em Chromium. Isso não substitui testes em aparelho físico ou com leitor de tela.

## Executar localmente

Requer **Node.js 24 ou superior** e npm.

```bash
git clone https://github.com/ZpkDxGames/StudyCore.git
cd StudyCore
npm ci
npm run dev
```

Abra [localhost:3000/scheduler-preview](http://localhost:3000/scheduler-preview) ou use a porta indicada pelo terminal. Para verificar o projeto: `npm run lint`, `npm run typecheck`, `npm run test` e `npm run build`.

## Arquitetura e documentação

A interface usa Next.js (App Router), React, TypeScript e Tailwind CSS. Zod valida os dados, e Vitest cobre fluxos e regras. A [interface da beta](src/features/scheduler-preview/) é separada das [regras de domínio](src/lib/domain/) e não grava na base da versão anterior.

[Documentação da beta](docs/redesign/scheduler-5.0/README.md) · [Histórico do projeto](docs/HISTORICO.md) · [Licença MIT](LICENSE)
