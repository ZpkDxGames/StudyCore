# StudyCore — revisão visual para desktop

Implementação local na branch `feature/desktop-depth`, baseada em `v2.0.0` (`615c5d6`). A estrutura do produto foi mantida: a navegação, a agenda, os indicadores, o calendário, a busca e o histórico de estudos continuam funcionando com os mesmos dados.

## Direção visual

As três referências móveis foram traduzidas para uma composição horizontal: gradientes lavanda e pêssego, cartões pastel com sombras discretas e uma ilustração vetorial original. No painel povoado, a agenda e o gráfico semanal ficam lado a lado em telas largas; a agenda volta ao fluxo vertical em telas menores. A primeira visita mantém o cadastro como ação principal e só carrega exemplos fictícios quando solicitado. O tema escuro usa uma paleta própria, sem simplesmente inverter o claro.

## Implementação

- **R01/R06:** dashboard com capa ilustrada, indicadores separados por cor semântica e gráfico de minutos já existentes, sem números fictícios fora da demonstração.
- **R05/R10:** preservados atalhos, foco, busca rápida e links de datas. Os rótulos da busca e das abas da agenda passaram a incluir seu texto visível para navegação por voz.
- **R08/R09:** sem mudança em `studycore:v1`, importação de backups ou temas da versão publicada.
- Mantidos Next.js, React, Tailwind e Radix. A ilustração é um SVG local; não há nova dependência de execução. A animação inicial respeita movimento reduzido.
- A prévia do Windows é local e tem origem separada da Vercel. Não foi realizado push ou deploy nesta etapa.

## Evidências

As capturas são da aplicação real no Chrome, com dados fictícios ou estado vazio. Estão na pasta [docs/evidence/desktop-depth](evidence/desktop-depth).

## Verificação concluída

- Lint, TypeScript, 75 testes em 21 arquivos e build de produção aprovados.
- Chrome no Windows: 96 combinações de oito rotas, dois temas e seis larguras (320, 390, 1024, 1280, 1440 e 1920 px). Verificados posicionamento das colunas, arte carregada, movimento reduzido e ausência de overflow horizontal.
- Exercitados conclusão e desfazer, persistência após recarga, calendário com data selecionada, busca por teclado e mapa de estudos. Nenhum erro de console observado. O axe não encontrou violações A/AA no Dashboard testado; isso não constitui certificação.
