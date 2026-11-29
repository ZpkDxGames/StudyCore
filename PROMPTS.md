# Engenharia de Prompt — roteiro de execução

Use um prompt por etapa, após revisar o anterior. Os textos abaixo são propostas, não histórico de uso. Personalize conforme os resultados reais e registre a versão efetivamente enviada, inclusive correções espontâneas. Fase 1: envie MASTER_PROMPT.md. As fases seguintes devem ser enviadas separadamente.

## Fase 2 — Fundação e domínio
> Aprovo o plano revisado [indicar alterações, se houver]. Execute a Fase 2: inicialize o projeto Next.js com TypeScript strict, npm e Tailwind; preserve os documentos e arquivos existentes, sem usar inicialização destrutiva. Crie a estrutura modular, tipos, funções de domínio, validação e persistência versionada com tratamento de hidratação. Configure lint, typecheck, test e build. Escreva testes para médias ponderadas, notas nulas/zero, prazos locais, semana, integridade e importação inválida. Execute as verificações possíveis e documente versões, comandos e resultados reais. Ainda não implemente todas as páginas nem publique. Pare para revisão.

## Fase 3 — Funcionalidades
> Com base na fundação aprovada, implemente os fluxos R01–R09 de PROJECT.md: dashboard com indicadores reais, CRUD de disciplinas/atividades/avaliações/sessões, calendário, desempenho e configurações. Aplique todas as regras de domínio; nenhum controle inoperante. Use dados de demonstração fictícios, opt-in ou claramente identificados, e estados vazios. Valide os fluxos e a persistência após recarregar. Registre o que foi efetivamente executado. Pare para revisão.

## Fase 4 — Design e acessibilidade
> Revise a interface existente, mantendo as funcionalidades. Implemente identidade StudyCore graphite/navy com acento índigo, temas claro/escuro/sistema, navegação responsiva, estados vazios, feedback, formulários acessíveis e gráficos legíveis. Evite excesso de decoração. Use o navegador para inspecionar desktop e mobile; verifique foco, contraste, overflow, navegação e erros observáveis. Capture evidências reais antes/depois quando disponíveis; explique as mudanças e preserve os dados. Pare para revisão.

## Fase 5 — Testes e correções
> Audite R01–R10 de ponta a ponta. Execute lint, typecheck, testes e build. No navegador, crie uma disciplina, atividade e avaliação com nota zero e outra sem nota; valide médias, atraso, conclusão, calendário e sessão de estudo. Recarregue a página, verifique persistência, exporte JSON, teste importação válida e inválida sem perder dados. Teste tema, navegação mobile e console. Registre cada resultado PASS/FAIL/NÃO EXECUTADO com evidência. Para falhas reais, reproduza, diagnostique, corrija e reteste. Não invente falhas. Registre os comandos, limitações e pendências. Pare para revisão.

## Fase 6 — Preparação da entrega
> Prepare a release 1.0.0 somente se os critérios de aceitação forem satisfeitos; caso contrário, indique pendências. Revise README.md com descrição, funcionalidades implementadas, instalação reproduzível, arquitetura, limitações, metodologia e capturas reais. Revise .gitignore e verifique ausência de segredos/dados pessoais; não exponha nome/RA. Capture a aplicação real funcionando em docs/evidence/screenshots/ ou indique a impossibilidade. Atualize a matriz de evidências e o diário. Prepare o histórico Git local, se autorizado, sem push. Apresente o relatório final de validação e aguarde autorização explícita de publicação.

## Fase 7 — Publicação (somente após aprovação)
> Autorizo a publicação do StudyCore em [confirmar proprietário/repositório e visibilidade pública]. Verifique o diff final, escopo, conta autenticada, licença aprovada e ausência de segredos. Crie ou reutilize somente o repositório autorizado, publique sem force push e valide o URL público em sessão não autenticada, se possível. Registre o commit e link reais. Não modifique outros repositórios. Não faça deploy Vercel sem autorização adicional. Se não houver credenciais ou acesso, forneça os comandos manuais e indique que não publicou.

## Fase 8 — Diário de Bordo
> Com base exclusivamente nos registros e evidências reais, prepare docs/DIARIO_DE_BORDO.md para minha revisão: nome do projeto, descrição, link GitHub efetivo, capturas reais com legendas, prompts efetivamente enviados, decisões que tomei, melhorias e problemas realmente encontrados, verificação e reflexão pessoal a ser escrita/revisada por mim. Marque lacunas como pendentes e não invente participação, aprovação, capturas, links ou resultados. Mantenha a versão com dados acadêmicos pessoais fora do repositório público.

## Prompt adaptável de correção (preencher quando houver problema)
> Observei [comportamento real] ao executar [passos]. Esperava [resultado]. Evidência: [captura/log]. Reproduza o problema, identifique a causa, proponha a menor correção segura, implemente e reteste o cenário e possíveis regressões. Registre a evidência antes/depois e explique a causa. Não altere módulos não relacionados.
