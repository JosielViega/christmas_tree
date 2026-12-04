# Auditoria de prontidão para lançamento — Etapa 10A

**Data:** 4 de dezembro de 2026  
**HEAD auditado:** `8504bd616251f21f53164b18e09a99491f3c8ab0`  
**Escopo:** auditoria de prontidão, sem alteração funcional, sem deploy e sem acesso a dados de produção.

## Veredito

**GO CONDICIONAL.** A aplicação e a suíte automatizada estão consistentes para prosseguir, mas a publicação exige a validação operacional manual do HostGator e uma rodada final em dispositivos/canais reais. Não há evidência de bloqueador P0 no código auditado.

## Evidências automatizadas

| Verificação | Resultado |
| --- | --- |
| Frontend (`npm test`) | 212/212 testes aprovados |
| TypeScript (`npm run typecheck`) | Aprovado |
| Build Vite (`npm run build`) | Aprovado; `public/assets/app/assets/index-CMP_8bvL.js` e CSS gerados |
| PHP (`composer check`) | 189 arquivos válidos; 184 testes, 779 asserções; 2 skips preexistentes |
| Dependências de produção (`npm audit --omit=dev`) | 0 vulnerabilidades |
| Estado Git inicial | `main` sincronizado com `origin/main`, worktree limpo |

O build mantém apenas os avisos conhecidos de fonte GreatVibes resolvida em runtime e de chunk JavaScript grande; ambos estão classificados como P3, não como falha de lançamento.

## Funcionalidades e controles aprovados

- **Jornada e API:** frontend usa rotas same-origin, CSRF no cabeçalho e estados explícitos de erro/carregamento (`frontend/App.tsx`, `frontend/api/trees.ts`).
- **Proprietário/visitante:** autodecoração é recusada no backend (`app/Controllers/TreeOrnamentApiController.php`); ações e mensagens privadas são separadas por autorização.
- **Mensagens secretas:** a API pública retorna somente `has_message`; conteúdo privado usa endpoint autorizado e `Cache-Control: private, no-store` (`docs/ARCHITECTURE.md`, `docs/GIFT_STORAGE.md`).
- **Liberação temporal:** padrão `2026-12-25 00:00:00` em `America/Sao_Paulo` (`2026-12-25T03:00:00Z`), com relógio injetável nos testes; `LIBERAR_MENSAGEM` não amplia acesso de visitantes (`config/app.php`, `tests/MessageReleasePolicyTest.php`, `tests/TreeGiftMessageApiControllerTest.php`).
- **Presentes e pagamentos:** confirmação ocorre fora da transação, publicação é `paid → published`, idempotente; navegador não confirma pagamento; preços comerciais permanecem R$ 1,99/R$ 3,99/R$ 5,99 (`docs/PAYMENTS.md`).
- **Webhook:** HMAC é validado antes da consulta oficial; reconciliação e limpeza são jobs separados e protegidos contra sobreposição (`docs/PAYMENTS.md`).
- **Acesso persistente e privacidade:** cookie selector/verifier com hash no banco; armazenamento privado fora de `public/`; sem tokens administrativos em `localStorage` (`docs/ARCHITECTURE.md`, `docs/GIFT_STORAGE.md`).
- **Renderização:** perfis Alto, Equilibrado e Econômico estão consolidados; o Alto permanece original e os demais usam as configurações aprovadas (`docs/PERFORMANCE.md`).
- **Compartilhamento/captura:** há fallback para cópia/download e tratamento de limitações de Web Share/MediaRecorder; não há dependência de automação gráfica nesta auditoria.

## Gates e problemas classificados

| Prioridade | Item | Evidência/impacto | Recomendação |
| --- | --- | --- | --- |
| P1 | Infraestrutura HostGator não foi comprovada nesta execução | Documentação exige confirmar Document Root `public/`, SSL, PHP Web/CLI, extensões, MySQL, permissões de `storage/private/`, logs, backup e rollback (`docs/HOSTGATOR_DEPLOYMENT.md`) | Executar checklist no cPanel e validar `/health`, `/api/context`, assets e logs antes de divulgar |
| P1 | Validação manual cross-device/canal pendente | Não foram executados nesta auditoria Android Chrome, iOS Safari, navegador interno do Instagram, Web Share, PNG 9:16 e vídeo 9:16 | Testar a jornada completa em dispositivos reais, inclusive rede lenta e recuperação WebGL |
| P1 | Estado financeiro do servidor não foi comprovado | O template da primeira instalação mantém pagamentos desabilitados, mas o repositório não permite inferir o `.env` remoto nem alterações operacionais posteriores | Confirmar no cPanel; só abrir ou manter o gate financeiro conforme a configuração efetiva, webhook HTTPS e reconciliação verificados |
| P2 | Compatibilidade de APIs de captura/compartilhamento varia por navegador | Web Share, `MediaRecorder` e `captureStream` têm fallbacks e capacidades diferentes | Confirmar fallback de copiar/baixar e informar a limitação na validação manual |
| P2 | Prévia social usa imagem OG genérica | Metadados são renderizados no servidor sem dados privados; a limitação é apenas visual para links compartilhados | Considerar imagem dinâmica em etapa futura, sem bloquear o lançamento |
| P3 | Bundle inicial grande | Vite emite aviso de chunk; build funcional e gzip disponível | Avaliar code-splitting após o lançamento, sem alterar a auditoria atual |

Não foi encontrado P0 (perda de dados, vazamento comprovado, bypass de autorização ou falha automática da suíte).

## Riscos potenciais a observar

- Desempenho WebGL e memória variam entre aparelhos; os perfis adaptativos reduzem o risco, mas exigem observação real.
- Limites de CPU, memória, cron e permissões do plano HostGator podem divergir do ambiente local.
- Webhook e cron só devem ser habilitados junto com o gate financeiro; com pagamentos desligados não há publicação financeira a validar.
- Navegação privada/limpeza de cookies pode exigir o fluxo de recuperação, conforme documentado.

## Checklist manual de pré-lançamento

1. **Aplicação:** acessar `/health` e `/api/context`; criar uma árvore técnica; fechar/reabrir o navegador; testar recuperação e uma árvore de amigo.
2. **Social:** decorar como visitante, confirmar bloqueio de autodecoração, testar compartilhamento/cópia e retorno pelo link público.
3. **Mensagens:** antes e depois do instante controlado em ambiente de teste, confirmar que visitante nunca recebe conteúdo/data privada e que somente o proprietário autorizado lê após a liberação.
4. **Mobile/captura:** Android Chrome, iOS Safari e navegador interno do Instagram; testar foco, halo, PNG 9:16, vídeo 9:16, rotação e restauração do renderer.
5. **HostGator:** confirmar Document Root `public/`, HTTPS, versão/extensões PHP, banco exclusivo, `.env` fora da raiz pública, `storage/private/` inacessível, permissões, logs privados, backup e rollback.
6. **Financeiro futuro:** manter pagamentos desabilitados até haver autorização separada; quando habilitado, verificar webhook HTTPS, HMAC, consulta oficial, reconciliação e idempotência sem usar APRO em produção.

## Limites desta auditoria

Nenhum deploy, migration remota, pagamento, Order, alteração de banco, túnel, mudança de `.env` ou dado de produção foi realizado. Não foi feita validação visual automatizada; a aprovação final de aparência, dispositivos e infraestrutura permanece manual.

## Decisão de lançamento

O código está apto para um lançamento **condicional** após os gates P1 acima. Se o checklist manual de HostGator e os testes reais de dispositivos forem aprovados sem regressões, a decisão pode ser elevada para GO. Até lá, manter a configuração financeira bloqueada e não divulgar o domínio como operação definitiva.
