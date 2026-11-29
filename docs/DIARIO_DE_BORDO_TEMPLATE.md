# Diário de Bordo — Template preenchido com evidências verificadas (Fases 1–6)

> **Instrução de uso:** Os campos factuais das Fases 1–6 já foram preenchidos com base exclusiva em registros e evidências reais de [DEVELOPMENT_LOG.md](../DEVELOPMENT_LOG.md) e [QA_REPORT.md](QA_REPORT.md). Os campos marcados como **`[Pendente ...]`** dependem da publicação no GitHub (Fase 7) e da autoria pessoal do estudante (Fase 8). Não incluir nome/RA pessoal no repositório público sem autorização explícita.

---

**Projeto:** StudyCore (`v1.0.0` preparada localmente)

**Descrição:** Aplicação web *local-first* de organização acadêmica pessoal em português brasileiro (`Next.js 16` + `React 19` + `TypeScript strict` + `Tailwind CSS v4` + `Zod`), dedicada ao gerenciamento integrado de disciplinas, atividades, avaliações com média ponderada, calendário mensal, sessões de estudo e gráficos de desempenho em `localStorage` (`studycore:v1`).

**Identificação do estudante (para entrega privada ao professor):** `[Pendente — preencher fora do repositório público caso solicitado pela disciplina]`

**Repositório público:** `[Pendente de verificação — repositório planejado: ZpkDxGames/StudyCore (branch main); preencher e validar URL após o push manual]`

**Deploy opcional (Vercel):** `[Pendente / Opcional — não realizado]`

---

## Capturas reais selecionadas

*(Capturas verificadas sem dados pessoais reais, geradas durante o desenvolvimento e auditoria em servidor de produção local `next start`.)*

| Cenário demonstrado | Viewport / Tema | Caminho relativo |
|---|---|---|
| Estado inicial vazio antes da primeira carga (Fase 3) | `1440×900` Claro | [evidence/screenshots/phase3-preliminary-empty-desktop-1440x900.png](evidence/screenshots/phase3-preliminary-empty-desktop-1440x900.png) |
| Dashboard em servidor de produção `next start` (Fase 5) | `1440×900` Claro | [evidence/screenshots/phase5-prod-dashboard-desktop-1440x900.png](evidence/screenshots/phase5-prod-dashboard-desktop-1440x900.png) |
| Dashboard em tema escuro graphite/navy + índigo (Fase 4) | `1440×900` Escuro | [evidence/screenshots/phase4-dashboard-desktop-dark-1440x900.png](evidence/screenshots/phase4-dashboard-desktop-dark-1440x900.png) |
| Gestão de disciplinas ativas/arquivadas (Fase 4) | `1440×900` Claro | [evidence/screenshots/phase4-disciplinas-desktop-1440x900.png](evidence/screenshots/phase4-disciplinas-desktop-1440x900.png) |
| Bloqueio de exclusão com dependências associadas (Fase 5) | `1440×900` Claro | [evidence/screenshots/phase5-delete-blocked-disciplinas-1440x900.png](evidence/screenshots/phase5-delete-blocked-disciplinas-1440x900.png) |
| Validação acessível de nota/peso em Avaliações (Fase 5) | `1440×900` Claro | [evidence/screenshots/phase5-form-validation-avaliacoes-1440x900.png](evidence/screenshots/phase5-form-validation-avaliacoes-1440x900.png) |
| Calendário mensal e detalhes diários (Fase 4) | `1440×900` Claro | [evidence/screenshots/phase4-calendario-desktop-1440x900.png](evidence/screenshots/phase4-calendario-desktop-1440x900.png) |
| Gráficos de Desempenho e tabelas acessíveis (Fase 4) | `1440×900` Claro | [evidence/screenshots/phase4-desempenho-desktop-1440x900.png](evidence/screenshots/phase4-desempenho-desktop-1440x900.png) |
| Rejeição segura de backup JSON inválido (Fase 5) | `1440×900` Claro | [evidence/screenshots/phase5-invalid-import-configuracoes-1440x900.png](evidence/screenshots/phase5-invalid-import-configuracoes-1440x900.png) |
| Navegação responsiva mobile (Fase 4) | `390×844` Claro | [evidence/screenshots/phase4-dashboard-mobile-390x844.png](evidence/screenshots/phase4-dashboard-mobile-390x844.png) |

---

## Engenharia de Prompt — Histórico verificado por etapa

| Etapa | Modelo / Modo selecionado | Prompt efetivamente enviado (ou síntese fiel) | Resultado observado | Evidência |
|---|---|---|---|---|
| **Fase 1 — Planejamento** | Google Antigravity (`Gemini 4`) | Prompt literal de `MASTER_PROMPT.md` / Fase 1 + anexo `StudyCore_Antigravity_Starter.zip` solicitando leitura das especificações e plano sem implementação. | Workspace extraído sem sobrescrita; diagnosticada ausência inicial de Node.js/npm e definidas 6 decisões pendentes. | [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md), [DEVELOPMENT_LOG.md](../DEVELOPMENT_LOG.md) |
| **Fase 2 — Fundação e domínio** | Orchestrator (`effort High`) | Síntese fiel da autorização da Fase 2: adoção de **Node.js 24 LTS**, rotas em `pt-BR` com código em inglês, médias com 2 casas decimais e vírgula, preservação de arquivadas e início vazio opt-in. | Base Next.js 16 + TS strict + Zod + `studycore:v1` configurada; descoberta falha do Turbopack e configurado `--webpack`; `31` testes unitários aprovados. | `package.json`, `src/lib/`, `tests/unit/` |
| **Fase 3 — Funcionalidades** | Orchestrator com `Gemini 4 Carbon` (`effort High`) | Síntese fiel da autorização da Fase 3: preflight (`@types/node@^24`, `--webpack` no `dev`), implementação completa de R01–R09 e inspeção no navegador. | Implementadas todas as 8 páginas em `pt-BR`; corrigida sobrescrita de `AGENTS.md` (`agentRules: false`) e tipagem Recharts v3; `39` testes aprovados e 4 capturas iniciais. | `src/features/`, `src/app/`, `phase3-preliminary-*.png` |
| **Fase 4 — Design e acessibilidade** | Orchestrator com `Gemini 4 Neon` (`effort xHigh`) | Síntese fiel da autorização da Fase 4: design system graphite/navy + índigo, temas claro/escuro/sistema sem flash inseguro, acessibilidade e testes em `1440×900`, `768×1024` e `390×844`. | Tokens semânticos unificados em `globals.css`, `theme-init.js`, ajuste de barras Recharts (`56px`) e grid `2×2` mobile; `41` testes aprovados e 11 capturas `phase4-*.png`. | `src/app/globals.css`, `public/theme-init.js`, `phase4-*.png` |
| **Fase 5 — Testes e correções** | Orchestrator com `Gemini 4 Carbon` (`effort High`) | Síntese fiel da autorização da Fase 5: congelamento em R01–R10, auditoria formal, storage corrompido, multi-aba, `axe-core`, foco em mouse/teclado e servidor `next start`. | Identificados e corrigidos `QA-001`–`QA-007` (proteção contra sobrescrita de storage corrompido, evento `storage` multi-aba, foco mouse/teclado, contraste `#526075`, rótulo em file input); `56` testes aprovados e 5 capturas `phase5-*.png`. | [QA_REPORT.md](QA_REPORT.md), `tests/integration/`, `phase5-*.png` |
| **Fase 6 — Preparação da entrega** | Orchestrator com `Gemini 4 Neon` (`effort xHigh`) | Síntese fiel da autorização da Fase 6: versão local `1.0.0`, `README.md`, `CHANGELOG.md`, `RELEASE_CHECKLIST.md`, higiene de caminhos locais e teste reproduzível em cópia limpa. | Versão `1.0.0` preparada em `package.json`/`package-lock.json`; `typecheck` corrigido para execução limpa pós-`npm ci`; caminhos absolutos locais sanitizados; entrega pronta para revisão pré-Fase 7. | `README.md`, `CHANGELOG.md`, [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) |
| **Fase 7 — Handoff para publicação** | Orchestrator com `Gemini 4 Carbon` (`effort Medium`) | Prompt literal da Fase 7 (`# StudyCore — Phase 07: Final Publication Handoff`): criação de `LICENSE` (MIT, `Copyright (c) 2026 ZpkDxGames`), sincronização de metadados/documentos e roteiro de publicação manual para `ZpkDxGames/StudyCore` (`main`). | `LICENSE` criado, metadados `1.0.0`/`MIT` sincronizados, `README.md`/`RELEASE_CHECKLIST.md` atualizados, `lint`/`typecheck`/`56` testes/`build`/`npm audit` aprovados sem commits ou push automáticos. | [LICENSE](../LICENSE), [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) |

---

## Reflexão pessoal

`[Pendente — a ser redigida e revisada com as próprias palavras do estudante na Fase 8, descrevendo as decisões de projeto (ex.: Node 24 LTS, local-first, início vazio opt-in, precisão das notas, arquivamento), problemas reais encontrados e o aprendizado sobre Engenharia de Prompt aplicada.]`

---

## Checklist de entrega acadêmica

- [x] Nome, descrição e evidências reais correspondem ao produto final (`1.0.0`).
- [x] Capturas reais, sem dados pessoais e legíveis selecionadas.
- [x] Exemplos de prompts, decisões e correções reais documentados sem invenção de resultados.
- [x] Licença MIT formalizada (`Copyright (c) 2026 ZpkDxGames`).
- [ ] Identidade Git configurada pelo operador e commits locais realizados.
- [ ] Link público do repositório GitHub (`ZpkDxGames/StudyCore`) validado após publicação manual (Fase 7).
- [ ] Reflexão pessoal redigida e revisada pelo estudante antes do envio final (Fase 8).
