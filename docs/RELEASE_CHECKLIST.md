# Checklist de Prontidão para Publicação — StudyCore v1.0.0

**Data de atualização:** 2026-11-29 (UTC-03:00)  
**Versão preparada localmente:** `1.0.0` (`package.json` + `package-lock.json`)  
**Schema de persistência:** `studycore:v1` (`schemaVersion: 1`)  
**Estado:** Release local preparada e validada; publicação remota ainda não autorizada/executada.

---

## Matriz de Prontidão

| Item | Categoria | Evidência / Referência | Status | Observações |
|---|---|---|---|---|
| **Requisitos R01–R10** | Funcionalidade | [QA_REPORT.md](QA_REPORT.md) (seção 2) e [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | **PASS** | Todos os 10 requisitos avaliados individualmente com status `PASS` em testes automatizados e servidor de produção (`next start`). |
| **Versão `1.0.0`** | Versionamento | [package.json](../package.json), [package-lock.json](../package-lock.json), [CHANGELOG.md](../CHANGELOG.md) | **PASS** | Versão e descrição sincronizadas entre manifesto e lockfile; `schemaVersion: 1` e Node.js 24 LTS preservados. |
| **Lint (`npm run lint`)** | Qualidade estática | `eslint .` (`eslint-config-next@16.4.6`) | **PASS** | `0` erros e `0` avisos no workspace e na cópia limpa isolada. |
| **Typecheck (`npm run typecheck`)** | Tipagem estrita | `next typegen --webpack && tsc --noEmit` (`tsconfig.json`) | **PASS** | `0` erros em modo `strict`; ajustado na Fase 6 para gerar tipos de rota automaticamente em clones limpos sem `.next/`. |
| **Testes automatizados (`npm run test`)** | Verificação | `vitest run` (`tests/unit/` e `tests/integration/`) | **PASS** | `16` arquivos e `56/56` testes aprovados (domínio, validação Zod, persistência/recuperação, multi-aba, foco, `axe-core` e contraste WCAG). |
| **Build de produção (`npm run build`)** | Empacotamento | `next build --webpack` | **PASS** | Build otimizado aprovado com as `8` páginas funcionais + `/_not-found` pré-renderizadas e `/theme-init.js` em preload. |
| **Execução reproduzível** | Portabilidade | Cópia limpa isolada (`npm ci` -> `lint` -> `typecheck` -> `test` -> `build` -> `start`) | **PASS** | Verificada em diretório temporário sem `.git`, `node_modules`, `.next` ou `next-env.d.ts`, com servidor de produção (`http://localhost:3001`) aprovado em todas as 8 rotas (`0` erros de console/hidratação/rede). |
| **Auditoria de dependências (`npm audit`)** | Segurança | `npm audit` | **PASS** | `found 0 vulnerabilities` (485 pacotes auditados). |
| **Documentação técnica e pública** | Documentação | [README.md](../README.md), [CHANGELOG.md](../CHANGELOG.md), [DEVELOPMENT_LOG.md](../DEVELOPMENT_LOG.md), [QA_REPORT.md](QA_REPORT.md), [DIARIO_DE_BORDO_TEMPLATE.md](DIARIO_DE_BORDO_TEMPLATE.md) | **PASS** | Documentação em `pt-BR` completa, coerente com o estado real, caminhos relativos verificados e limitações explícitas. |
| **Licenciamento** | Jurídico / Governança | [LICENSE](../LICENSE), [package.json](../package.json), [package-lock.json](../package-lock.json) | **PASS** | Licença **MIT** formalizada com `Copyright (c) 2026 ZpkDxGames` na raiz e sincronizada nos manifestos npm. |
| **Privacidade e higiene do repositório** | Segurança / Dados | [.gitignore](../.gitignore) e varredura estática | **PASS** | Sem credenciais, tokens, `.env`, PII/RA estudantil ou caminhos absolutos do computador local; `next-env.d.ts`, `.next/`, `node_modules/`, `*.tsbuildinfo` e `private/` protegidos no `.gitignore`. |
| **Capturas reais da aplicação** | Evidências | [evidence/screenshots/](evidence/screenshots) | **PASS** | `20` capturas reais preservadas (4 da Fase 3, 11 da Fase 4 e 5 da Fase 5), todas sem dados pessoais, com seleção curada no `README.md` e template do Diário de Bordo. |
| **Organização dos arquivos** | Estrutura | Raiz do repositório, `src/`, `tests/`, `docs/`, `public/` | **PASS** | Arquitetura limpa em camadas; documentos originais de especificação (`AGENTS.md`, `PROJECT.md`, `PROMPTS.md`, `MASTER_PROMPT.md`) preservados intactos. |
| **Configuração da identidade Git** | Operador (Fase 7) | `git config user.name` / `user.email` | **PENDING** | A ser configurada pessoalmente pelo operador antes do commit inicial. |
| **Criação do repositório remoto** | Operador (Fase 7) | GitHub (`ZpkDxGames/StudyCore`, público) | **PENDING** | Repositório planejado aprovado; criação manual sob responsabilidade do operador. |
| **Publicação no GitHub** | Operador (Fase 7) | Commits locais + `git push -u origin main` | **PENDING** | Nenhum commit, tag ou push realizado pelo agente; URL pública permanece pendente de verificação pós-push. |
| **Deploy opcional** | Operador (opcional) | Vercel | **PENDING** | Eventual deploy na Vercel é opcional e executado apenas pelo operador. |
| **Entrega acadêmica** | Fase 8 | [DIARIO_DE_BORDO_TEMPLATE.md](DIARIO_DE_BORDO_TEMPLATE.md) -> `docs/DIARIO_DE_BORDO.md` | **PENDING** | Depende da URL pública verificada de `ZpkDxGames/StudyCore`, da reflexão pessoal escrita pelo estudante e dos dados acadêmicos privados fora do repositório público. |

---

## Resumo de Prontidão

- **Itens técnicos e de governança local preparados para a release `1.0.0`:** **13/13 `PASS`** (`0` `FAIL`).
- **Itens sob responsabilidade exclusiva do operador (Fases 7 e 8):** **5 `PENDING`** (identidade Git local, criação de `ZpkDxGames/StudyCore`, commits/push na branch `main`, deploy opcional na Vercel e entrega acadêmica final).

---

## Roteiro para Publicação Manual (Operador)

1. Confirmar arquivos não rastreados/ignorados antes de preparar o commit (`git status`).
2. Configurar a identidade Git no repositório local (`git config user.name "..."` e `git config user.email "..."`).
3. Adicionar e revisar os arquivos (`git add . && git status`), registrando o commit inicial na branch `main`.
4. Criar o repositório público `ZpkDxGames/StudyCore` no GitHub (vazio, sem inicializar novo `README`/`LICENSE`), associar o remoto `origin` e executar `git push -u origin main` (e, opcionalmente, a tag anotada `v1.0.0`).
5. Validar o URL público em sessão anônima/não autenticada antes de registrá-lo no Diário de Bordo.
