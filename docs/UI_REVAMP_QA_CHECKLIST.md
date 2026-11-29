# Checklist de revisão do StudyCore 1.1.0

Use um build de produção local, em uma origem de teste separada, com registros fictícios. Este documento descreve critérios de aceitação, não resultados de uma auditoria concluída.

| Área | Cenário | Critério |
| --- | --- | --- |
| Layout | Abrir as oito rotas em 320, 390, 768, 1280, 1440 e 1920 px, em claro e escuro | Sem rolagem horizontal na página, botões sobrepostos ou conteúdo que dependa de hover para ser descoberto |
| Dados vazios | Abrir todas as rotas sem carregar demonstração | Ações de entrada e estados vazios explicam o próximo passo; dados pessoais não são criados |
| Dados fictícios | Carregar demonstração e navegar pelos oito módulos | Contagens, notas, avisos, totais e gráficos refletem os registros; nota zero e nota ausente são distinguíveis |
| Teclado | Testar Tab, Shift+Tab, Enter, Espaço e Escape na navegação e nos diálogos | Foco visível e ordem lógica; fechar o diálogo devolve o foco ao controle que o abriu |
| Tema | Alternar claro, escuro e sistema e recarregar | Preferência preservada; texto, controles e sinais de estado continuam legíveis |
| Backup | Exportar, importar backup válido e tentar importar JSON inválido | Nenhuma substituição sem confirmação; arquivo inválido não altera os registros |
| Persistência | Abrir dados compatíveis de v1.0.0 e simular JSON corrompido em origem de teste | Mantém `studycore:v1`; exibe alerta e preserva a carga corrompida até recuperação expressa |
| Regressão | Rodar lint, typecheck, testes, build e checagens axe-core | Resultados documentados; sem alegar conformidade integral sem teste humano de leitor de tela |

Ao fechar a auditoria, registre o commit ou estado local testado, viewports, tema e estados observados. Preserve as capturas originais de v1.0.0 e, quando possível, grave imagens do novo build em `docs/evidence/ui-revamp/after/`.
