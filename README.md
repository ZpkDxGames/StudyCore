# StudyCore 5.0 beta

StudyCore é uma aplicação web em português brasileiro para organizar a rotina universitária. A beta apresenta a semana em uma grade no computador e destaca a agenda do dia no celular. O projeto foi desenvolvido para a disciplina de **Engenharia de Prompt**, com implementação assistida pelo Google Antigravity e revisão humana.

- [Demonstração 5.0 beta na Vercel](https://study-core-git-redesign-50-beta-zpkdxgames-projects.vercel.app/scheduler-preview) — a prévia pode exigir acesso autorizado. A execução local abaixo não exige conta no aplicativo.
- [Código da beta demonstrada](https://github.com/ZpkDxGames/StudyCore/commit/389dff725ba77db5a64206e125bcabb662cbdbd6) — revisão usada nas capturas, publicada na branch `redesign/5.0-beta`.

![Grade semanal da beta com dados fictícios e um conflito sinalizado](docs/evidence/5.0/planejar-desktop.png)

## O que testar

1. Abra `/scheduler-preview` e selecione **Carregar semana fictícia**. Os dados são exemplos, não registros reais.
2. Em **Planejar**, abra o aviso de conflito, mova o bloco de estudo sugerido e use **Desfazer** para recuperar o horário anterior.
3. Visite **Atividades**, **Avaliações**, **Disciplinas**, **Estudos** e **Desempenho**. Na amostra de notas, compare `0,00` com `—` (sem nota).
4. Reduza a largura da janela para experimentar a agenda diária e a navegação compacta. Veja as capturas de [agenda no celular](docs/evidence/5.0/agenda-mobile.png) e [desempenho no computador](docs/evidence/5.0/desempenho-desktop.png), geradas em Chromium com o código da beta e dados fictícios.

**Escopo da beta:** a experiência em `/scheduler-preview` usa dados temporários e não substitui as páginas com armazenamento real. A versão anterior continua disponível na raiz `/`: disciplinas, atividades, avaliações, calendário mensal, estudos, desempenho e configurações. Dados dessa versão ficam no navegador da mesma origem; faça backup JSON em **Configurações** antes de limpar dados ou mudar de navegador. Os avanços posteriores de Configurações e backup 5.0 em IndexedDB foram validados à parte e não fazem parte desta entrega publicada.

## Execução local

Requer Node.js **24 ou superior** e npm. Após baixar ou clonar o repositório:

```bash
npm ci
npm run dev
```

Abra [localhost:3000/scheduler-preview](http://localhost:3000/scheduler-preview) ou use a porta indicada no terminal. Não é necessário habilitar a rota persistente experimental.

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Arquitetura

Next.js (App Router), React, TypeScript e Tailwind CSS compõem a interface; Zod valida dados e Vitest executa os testes. Os recursos da beta ficam separados em [src/features/scheduler-preview/](src/features/scheduler-preview/). As regras de cálculo e datas ficam em [src/lib/domain/](src/lib/domain/); a persistência da aplicação anterior é separada, sem backend ou login.

## Engenharia de Prompt e evidências

O desenvolvimento partiu de uma especificação e de um [prompt inicial de planejamento](MASTER_PROMPT.md). As solicitações foram refinadas com comportamento observado, critérios de aceitação e limites de escopo. Um caso concreto foi a volta da agenda compacta para o desktop: a grade saltava mesmo sem mudança da seleção no celular. O [relatório da correção](docs/redesign/scheduler-5.0/slice-09b-calendar-continuity.md) registra a reprodução, o teste de controle e o reteste.

- [Requisitos do projeto](PROJECT.md), [roteiro de prompts](PROMPTS.md) e [registro de desenvolvimento](DEVELOPMENT_LOG.md).
- [Documentação e limites da beta 5.0](docs/redesign/scheduler-5.0/README.md).
- [Histórico de documentação e evidências](docs/HISTORICO.md).

A revisão publicada passou por **152 testes automatizados** e verificações em Chromium. Esses resultados não são uma certificação de acessibilidade nem substituem testes em aparelho físico ou com leitor de tela.

## Licença

[MIT](LICENSE).
