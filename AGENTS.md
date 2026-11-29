# StudyCore — Instruções do agente

## Missão e autoridade
Desenvolver o StudyCore no Google Antigravity conforme PROJECT.md. Leia MASTER_PROMPT.md, PROMPTS.md e DEVELOPMENT_LOG.md. Use a skill `studycore-development` em `.agents/skills/studycore-development/SKILL.md`. O estudante dirige e aprova decisões; não simule que ele revisou algo. A cada etapa, apresente resultados, diferenças, comandos e bloqueios. Não avance automaticamente para a fase seguinte sem aprovação explícita, para preservar a Engenharia de Prompt.

## Limites operacionais
- Atue somente na pasta aberta; verifique conteúdo e `git status` antes de alterar. Preserve arquivos preexistentes. Não faça reset, force push, exclusão ampla ou mudanças fora do workspace.
- Não use contas, credenciais, dados acadêmicos reais ou serviços pagos. Não publique, crie repositórios remotos, faça push ou deploy sem autorização específica. Não leia segredos desnecessários. Não inclua tokens, logs privados ou arquivos .env no Git.
- Pode instalar dependências necessárias e rodar comandos locais não destrutivos, respeitando permissões do Antigravity. Se o ambiente impedir a ação, registre a limitação e proponha alternativa.

## Qualidade de engenharia
- TypeScript strict; evitar any, duplicação e dependências desnecessárias. Código, identificadores e comentários técnicos em inglês; UI e documentação acadêmica em pt-BR.
- Separar domínio, persistência e interface. Validar entradas; evitar erros de hidratação; proteger exportação/importação e alterações destrutivas.
- Preservar a arquitetura e os requisitos; explicar mudanças propostas antes de adotá-las. Não improvisar APIs; conferir documentação oficial e manifests.
- Configurar scripts `lint`, `typecheck`, `test`, `build` e `dev`. Usar testes unitários para cálculos/validação e testes de integração ou navegador para fluxos críticos.
- Nenhum botão fictício, dado apresentado como real sem fonte, captura inventada ou teste alegado sem execução. Mock somente quando identificado e permitido.

## Evidências e registro
Atualize DEVELOPMENT_LOG.md depois de cada etapa, com data real, prompt efetivamente recebido (ou referência à transcrição), ações, arquivos, comandos/resultados reais, decisões e bloqueios. Registre falhas observadas, diagnóstico, correção e reteste sem inventar erros. Diferencie propostas, implementações e verificações. Salve capturas reais da aplicação em docs/evidence/screenshots/ quando possível, sem dados pessoais. Registre caminho, cenário e viewport. Peça revisão do estudante e não declare aprovação sem recebê-la.

## Entrega
Relate IDs de requisitos atendidos, testes executados e resultados, pendências e próximo passo. README deve incluir instalação, uso, recursos, arquitetura, limitações, licenciamento e metodologia de Engenharia de Prompt. Licença MIT é proposta e depende de confirmação de titularidade. Não inserir nome/RA do estudante em conteúdo público sem autorização.
