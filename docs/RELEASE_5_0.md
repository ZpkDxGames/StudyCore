# StudyCore 5.0.0 — Notas da versão

O StudyCore 5.0 reúne planejamento semanal, calendário mensal, disciplinas, atividades, avaliações, estudo e desempenho no mesmo espaço acadêmico. No desktop, a grade semanal favorece a leitura de horários; em telas menores, a agenda destaca o dia escolhido. O produto funciona sem conta: os registros são guardados no navegador, não enviados a um serviço de sincronização.

## Onde abrir cada versão

| Rota | Finalidade |
| --- | --- |
| [`/`](https://study-core-eight.vercel.app/) | Aplicação 5.0 e espaço de trabalho com IndexedDB. |
| [`/scheduler-preview`](https://study-core-eight.vercel.app/scheduler-preview) | Demonstração acadêmica em memória. É separada da aplicação e os dados fictícios são opcionais. |
| [`/legado`](https://study-core-eight.vercel.app/legado) | Acesso aos registros originais para recuperação e exportação; não é a entrada principal. |
| `/scheduler-preview/local` | Rota de ensaio técnico, protegida para uso local explícito. Não é parte do roteiro de avaliação pública. |

## Transferência e backup

1. Abra a 5.0 no **mesmo endereço, navegador e perfil** usados na versão anterior. Os registros são separados por origem (protocolo, domínio e porta); uma prévia em outro endereço não consegue lê-los.
2. Em **Configurações**, selecione **Verificar dados legados (somente leitura)**. Examine as contagens e use **Exportar cópia do legado (JSON)** para guardar uma cópia antes de confirmar.
3. **Confirmar cópia única para o StudyCore 5.0** grava os registros elegíveis no IndexedDB. Os originais permanecem em `/legado`. A transferência guiada não sobrescreve nem mescla automaticamente registros de um espaço 5.0 ocupado.
4. Se a origem mudar após a revisão, volte à conferência antes de copiar. Alterações posteriores em uma versão não são sincronizadas com a outra.
5. Use **Exportar backup completo 5.0** para guardar o espaço atual, incluindo a grade. Para restaurar, revise a prévia e confirme a ação. O importador aceita o formato completo 5.0 e o formato legado válido; um arquivo legado não contém a grade da 5.0. Exporte o estado atual antes de restaurar.

Se os registros estiverem em outro navegador ou dispositivo, exporte o JSON na origem e importe-o no destino. Não limpe o armazenamento do navegador para tentar acessar a nova interface. Uma reversão do deploy muda o código servido, mas não restaura dados locais: use os backups exportados para recuperação de registros.

## Organização da entrega

`src/app/` concentra as entradas; `src/features/`, a interface dos módulos; `src/lib/`, domínio e validação; `tests/`, a suíte automatizada; `docs/`, evidências e histórico. Mantivemos o código legado necessário para recuperação, a demonstração acadêmica e o histórico das decisões. Capturas e relatórios de fases anteriores são evidência histórica, não um retrato da build final.

Resultados da validação e limitações verificadas: [diário técnico](../DEVELOPMENT_LOG.md). Professor: veja também o [índice da entrega acadêmica](README.md#entrega-acadêmica).
