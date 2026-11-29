---
name: studycore-development
description: Implementa, valida e documenta fases do StudyCore com arquitetura Next.js local-first, testes verificáveis e evidências reais de Engenharia de Prompt. Use ao planejar, implementar, revisar ou preparar a entrega do projeto.
---
# Procedimento StudyCore

1. Leia PROJECT.md e AGENTS.md; identifique a fase solicitada em PROMPTS.md. Inspecione diretório, git status, manifests e ferramentas disponíveis. Não sobrescreva trabalho existente.
2. Defina requisitos e critérios verificáveis; produza plano curto com riscos e arquivos previstos. Na fase 1, pare após planejamento e aguarde revisão.
3. Para fases autorizadas de implementação, realize alterações pequenas e coerentes. Preserve lockfile e valide entradas e estados. Nunca use dados pessoais nos exemplos.
4. Execute verificações adequadas à fase: testes unitários de médias (zero, null, pesos), prazos e datas, integridade de referências, importação inválida e persistência. Teste fluxos CRUD, tema, calendário e backup no navegador quando disponíveis. Registre comando, resultado e limitações reais.
5. Para UI, inspecione desktop (1440×900 ou próximo) e mobile (390×844 ou próximo); verifique overflow, navegação, foco, erros e estados vazios. Não alegue conformidade de acessibilidade completa sem auditoria.
6. Corrija problemas reproduzíveis e repita a verificação. Se nenhuma falha aparecer, registre esse fato; não crie falhas artificiais para o relatório.
7. Atualize DEVELOPMENT_LOG.md com evidências, alterações e critérios atendidos; deixe capturas reais em docs/evidence/screenshots/ quando possível. Não misture intenção com resultado.
8. Entregue resumo conciso, pendências e próximo gate. Aguarde autorização para fase seguinte, push ou deploy. Não execute ações externas fora do escopo.
