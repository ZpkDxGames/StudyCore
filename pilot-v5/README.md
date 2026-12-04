# StudyCore 5.0 · Agenda do semestre

Piloto local para revisão de direção. Para abrir, execute a partir da raiz da worktree:

```sh
python -m http.server 3225 --bind 127.0.0.1 --directory pilot-v5
```

Abra http://localhost:3225. Os arquivos estáticos já incluem o módulo de navegador compilado. A demonstração Semestre Aurora começa em 03/12/2026. Use as setas para percorrer semanas, selecione um dia ou agende uma atividade. O nome da disciplina sob a atividade abre o mesmo registro no curso. Voltar à data restaura o foco. Recarregar reinicia o ensaio.

## Recorte e decisão

No desktop, a data ocupa uma coluna inteira, a semana é um índice horizontal e as atividades são linhas de leitura. No celular, a data vira cabeçalho compacto sobre sete alvos de toque. Os pontos sob as datas indicam registros; o nome acessível contém a contagem. A disciplina ocupa toda a área de trabalho ao abrir. A ida e volta entre o registro e sua disciplina requer duas ativações em ambas as versões, sem contar o preenchimento do formulário. Na 5.0 o percurso completo exige quatro ativações além do preenchimento: abrir Agendar, confirmar, abrir disciplina, voltar. A vantagem proposta é ver de imediato qual registro está em foco.

A decisão para Tonim é se a semana merece ser o ponto de partida habitual mesmo com menos visibilidade do restante do mês. Recomenda-se testar essa direção antes da integração. O quadro mensal continua sendo um requisito.

## Fronteira e migração

O único fetch carrega semestre-aurora.json da própria origem. A projeção de leitura recebe exclusivamente essa massa confiável com schemaVersion 1, copia cursos, atividades e avaliações; cada atividade tem um ID compartilhado pelas duas vistas. Alterações existem só na memória desta página. A referência TypeScript ao envelope é apagada na compilação. Não há leitor de backup de usuário nem acesso a armazenamento no código do piloto.

| Requisito | Cobertura deste recorte e trabalho futuro |
| --- | --- |
| R01 | Indicadores, recálculo e painel inicial pendentes. |
| R02 | Consulta do curso. Cadastro, edição, arquivamento e exclusão com dependências pendentes. |
| R03 | Agendamento com título, prazo e curso. Prioridade média e estado pendente na criação. Edição, conclusão, exclusão, filtros e atraso pendentes. |
| R04 | Leitura de avaliações do curso e do dia. CRUD, pesos e médias pendentes. |
| R05 | Semana, seleção de dia e retorno ao registro. Visão mensal e navegação completa por avaliações pendentes. |
| R06–R07 | Sessões, totais, distribuição e desempenho pendentes. |
| R08–R09 | Temas, backup JSON, validação, recuperação, persistência e sincronização entre abas pendentes no piloto. |
| R10 | pt-BR, formulário nativo, validação, foco, anúncio, vazio, teclado e reflow no recorte. Auditoria ampla pendente. |

Após aprovação da direção, conectar a projeção a dados já validados pela camada existente, verificar paridade de IDs e resultados com backups fictícios, depois integrar comandos através do estado existente. Manter intactos domínio, validação, storage e schema; verificar recuperação e duas abas antes de habilitar escrita. Reintegrar progressivamente as oito entradas /, /disciplinas, /atividades, /avaliacoes, /calendario, /estudos, /desempenho e /configuracoes. Validar R01–R10 e links antigos antes de qualquer proposta de substituição.

## Diário de desenvolvimento · 04/12/2026 UTC

Solicitação V5-0: iniciar uma direção do zero usando a revisão 669c0db49aeb7b8c156f85480560d14ab94e0fb7 para comparação. A identidade de PROJECT.md e o gate em BRIEF.md continuam vigentes no produto. A autorização desta tarefa cobre o piloto isolado. O registro fica aqui porque o brief reserva os documentos centrais para integração.

- HTML, layout, CSS e composição novos. Sem biblioteca de UI adicional, backend ou dependência nova. Nenhuma mudança em testes anteriores.
- Node 24.22.3, Chromium 156.0.8078.79 em Linux. Instalação inicial encontrou cache sem permissão de escrita; npm ci com cache em /tmp/v5-npm instalou 499 pacotes do lockfile. Uma primeira compilação da referência dentro da worktree encontrou o TS do piloto pelo glob da raiz; a comparação final usou git archive da revisão exata em /tmp/v5-baseline, build de produção concluído. Corrigidos os índices do piloto e verificado com noUncheckedIndexedAccess.
- Compilar módulo com node pilot-v5/build.mjs. Na raiz, node_modules/.bin/tsc -p pilot-v5 --noUncheckedIndexedAccess e node_modules/.bin/eslint pilot-v5/app.ts pilot-v5/build.mjs passaram. Não executada a suíte integral da aplicação 4.0.
- Com o piloto servido, python pilot-v5/verify.py exercitou 1440×900 com teclado e movimento padrão, 390×844 e 320×844 com toque emulado e movimento reduzido. Verificações de foco após fechar e voltar, troca de semana, criação fora da semana, identidade única, ausência de overflow, erros JS, requisições externas e escrita em storage. A inspeção das capturas identificou título do curso e ação de retorno na mesma linha no celular. CSS corrigido e matriz repetida.
- Para comparar, servir a compilação de produção da referência em localhost:3221, entrar em pilot-v5 e executar python compare.py. O roteiro injeta a mesma massa somente em um contexto de navegador descartável da origem 4.0. Capturas em evidence/compare-{date,course}-{1440,390}.webp, com originais PNG e versão derivada em cinza identificada por gray. As duas versões mostram Árvore AVL, mesmo curso e prazo.
- Pendentes testes em hardware físico, leitores de tela, outros navegadores, axe, temas, semestre denso, histórico de navegação do navegador e paridade das oito rotas. O recorte não implementa URLs próprias nem promete acessibilidade integral.
