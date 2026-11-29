# StudyCore 2.0.0 — Caderno de Semestre

A interface passa a priorizar a próxima decisão do estudante: o que vence, o que já foi concluído e quanto tempo de estudo foi realmente registrado.

| Área | Entrega |
| --- | --- |
| Painel e Calendário (R01, R05) | Agenda inicial com sete dias, atrasos no topo, navegação por teclado e link direto para a data no calendário, inclusive na virada de mês. |
| Atividades (R03, R09) | Conclusão e opção de desfazer no painel. Alterações em memória não são apresentadas como gravações quando o armazenamento falha. |
| Estudos (R06, R09) | Confirmação com o número exato de minutos e mapa das últimas oito semanas, com total do intervalo, navegação semanal e leitura numérica de cada dia. |
| Experiência (R10) | Lupa ou `⌘K` / `Ctrl+K` para abrir qualquer módulo. Contraste, estados de foco, mensagens anunciáveis e transições CSS que respeitam movimento reduzido. |

## Decisões técnicas

Mantidos Next.js, React, Tailwind, Radix e Recharts. Animação nativa em CSS em vez de acrescentar um framework de movimento para transições, pressionamento de botões e abertura de diálogos. A busca opera sobre as oito rotas, não sobre registros pessoais. A escala visual do mapa é fixa: 0, 1–29, 30–59, 60–119 e 120+ minutos. Células futuras usam contorno tracejado e não entram no total.

A chave `studycore:v1`, o envelope e os backups continuam compatíveis. O armazenamento pertence à origem do site. Ao trocar de endereço, exporte o backup no endereço antigo e importe no novo para levar seus dados. Nenhum serviço externo ou conta é necessário para guardar os registros.

## Verificação

- `npm run lint`, `npm run typecheck`, `npm test` (75 testes em 21 arquivos) e `npm run build` aprovados.
- Chrome com `next start`: 96 combinações de oito rotas, larguras 320/390/768/1024/1440/1920 e temas claro/escuro, sem rolagem horizontal da página. Estado inicial do painel também verificado em 320 e 1440 px.
- Fluxos: dados fictícios opt-in, concluir e desfazer com persistência após recarga, setas e link para a data no calendário, busca sem resultados, Escape com retorno de foco, navegação via busca, mudança de semana no mapa, confirmação de 47 minutos e persistência após recarga.
- Verificado no Chrome que a paleta não anima com movimento reduzido. O axe não encontrou violações WCAG 2.x A/AA na paleta aberta nesse cenário. Isso não constitui certificação de acessibilidade nem teste em todos os navegadores.
- A suíte integrada testa erro de gravação sem confirmar persistência, consulta tolerante a acentos, agregação dos minutos e datas futuras, atalho da agenda e transição de mês.

## Evidências visuais

Capturas da aplicação em execução em modo de produção local, com dados demonstrativos fictícios.

| Tela | Evidência |
| --- | --- |
| Dashboard, claro, 1440 px | [Agenda, atrasos e indicadores](evidence/ui-2.0/dashboard-light-1440.png) |
| Estudos, escuro, viewport 390 px | [Recorte do mapa de estudos e leitura da semana](evidence/ui-2.0/study-dark-390.png) |
| Calendário, escuro, 1440 px | [Busca rápida aberta filtrando por sessões](evidence/ui-2.0/command-dark-1440.png) |
