# Relatório de revisão da interface 1.1.0

**Estado:** candidata local em `release/1.1.0`, a partir de `fb8d440`. Alterações não publicadas; `main` permanece em `4804a34`.

## Escopo e colaboração

- O painel inicial e o sistema visual Graphite Precision foram preservados. O Milestone 3 renovou Disciplinas, Atividades, Avaliações e Calendário.
- No Milestone 4, o ChatGPT no navegador foi usado para revisão independente de design e planejamento, sem editar o código. O Antigravity implementou Estudos, Desempenho e Configurações. A coordenação verificou o resultado em uma cópia isolada.
- Não houve alteração nas regras de domínio, validação, estado, persistência, dependências ou no esquema `studycore:v1`.

## Verificação

| Checagem | Resultado |
| --- | --- |
| Lint, TypeScript, Vitest e compilação de produção | Aprovados; 69 testes em 19 arquivos |
| Layout com dados fictícios | Oito rotas em seis larguras (320, 390, 768, 1280, 1440 e 1920 px) nos temas claro e escuro; 96 medições sem rolagem horizontal da página |
| Layout sem registros | Oito rotas a 320 e 1440 px; 16 medições sem rolagem horizontal |
| Estudos e Desempenho | Histórico presente após recarga; abertura da sessão com Enter e devolução do foco com Escape; barras SVG de médias e minutos verificadas |
| Configurações e integridade | O cancelamento da limpeza foi verificado no navegador. Os testes cobrem importação inválida e válida, recuperação de JSON corrompido, backup e compatibilidade com `studycore:v1` |
| Acessibilidade | Axe testado nas oito rotas vazias e populadas, no diálogo de disciplina e em estado de armazenamento corrompido. Contraste dos tokens verificado separadamente; sem declaração de conformidade integral por leitor de tela |

A auditoria inicial encontrou um fixture de Estudos que esperava três sessões embora a demonstração inclua quatro, e um erro de lint no novo teste axe. Ambos foram corrigidos e retestados.

A [captura móvel do Milestone 4](evidence/ui-revamp/after/milestone4-performance-light-320x568.png) foi coletada pelo Antigravity no build real, com dados fictícios. Ela registra a etapa anterior à correção de truncamento dos indicadores em 320 px. As imagens históricas de 1.0.0 permanecem intactas. O [checklist](UI_REVAMP_QA_CHECKLIST.md) orienta a revisão final e a captura dos outros módulos.
