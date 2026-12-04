# Validação operacional e fechamento da auditoria — Etapa 10B

**Data:** 4 de dezembro de 2026  
**Commit de referência:** `1ea439955c8e8704432863ce56bc5d1253c0523b`  
**Origem:** auditoria local do repositório e consultas públicas não invasivas.

## Veredito atualizado

**GO CONDICIONAL — pendência operacional externa.** O código e os testes locais permanecem aptos, mas o estado efetivo de `https://natal.jzlcode.com.br` não pôde ser confirmado nesta execução: as consultas à página inicial, `/health` e `/api/context` falharam por indisponibilidade de conexão. Não há base para declarar a produção online, os pagamentos ativos ou o cron configurado.

## Verificações realizadas

- Worktree local limpo em `main`, sincronizado com `origin/main` no commit de referência.
- Histórico Git revisado: implementação de catálogo por servidor, Orders/Pix, persistência de pedidos, publicação idempotente, webhook HMAC e reconciliação (`2f46764`, `d710c34`, `e68aff4`, `b9913dd`, `14af63b`).
- Código atual mantém separação entre `pending`, `paid` e `published`, consulta oficial antes da transição e proteção contra replay.
- Testes automatizados da 10A continuam sendo a evidência local vigente: frontend, TypeScript, Vite, PHP e auditoria de dependências aprovados.
- Consultas públicas de leitura a `/`, `/health` e `/api/context`: **sem resposta**, erro de conexão; nenhum dado de aplicação foi obtido.
- Não foram criadas árvores, enfeites, Orders ou pagamentos; não houve deploy, migration, alteração de banco ou `.env`.

## Histórico financeiro versus estado atual

| Camada | Evidência | Conclusão |
| --- | --- | --- |
| Histórico do código | Commits de Orders/Pix, webhook, sandbox e publicação | A capacidade financeira está implementada e testada localmente |
| Configuração versionada | `deploy/hostgator/config/production-temporary.env.example` e `docs/HOSTGATOR_DEPLOYMENT.md` | O template da primeira publicação desabilita pagamentos e mantém APRO bloqueado |
| Operação real anterior | Relatos de etapas posteriores não estão presentes como estado verificável no repositório | Não usar o template para afirmar como o servidor está hoje |
| Servidor `natal.jzlcode.com.br` | Consultas públicas sem conexão nesta execução | Estado de pagamentos, webhook, cron, banco e versão publicada: **não confirmado** |

As instruções de produção temporária continuam válidas como histórico e baseline de instalação; não são uma leitura automática do `.env` remoto. Somente o cPanel, os logs privados e uma consulta pública bem-sucedida podem confirmar a operação atual.

## Checklist operacional para o usuário

### cPanel/HostGator

- [ ] Confirmar backup recente e procedimento de rollback não destrutivo.
- [ ] Confirmar Document Root efetivo em `public/` e HTTPS válido.
- [ ] Registrar, sem enviar credenciais pelo chat, `APP_ENV`, `APP_DEBUG`, `PAYMENTS_ENABLED`, `PAYMENTS_ENVIRONMENT`, `PAYMENTS_ALLOW_PRODUCTION` e presença dos segredos.
- [ ] Confirmar banco exclusivo, usuário com privilégios mínimos, migrations aplicadas e logs privados.
- [ ] Confirmar `storage/private/` fora da raiz pública e gravável somente pelo PHP.
- [ ] Se pagamentos estiverem ativos: confirmar URL HTTPS do webhook de Orders, HMAC, cURL e cron `composer gifts:cleanup` com lock e retenção de logs.
- [ ] Verificar que não há cron financeiro ativo quando `PAYMENTS_ENABLED=false`.

### Smartphone e canais sociais

- [ ] Abrir a página no Chrome Android e Safari iOS; confirmar carregamento, rotação, foco e retorno ao link.
- [ ] Criar uma árvore técnica somente se o usuário autorizar um teste de produção; caso contrário, usar uma árvore já existente.
- [ ] Testar decoração como visitante e bloqueio de autodecoração do proprietário.
- [ ] Compartilhar o link pelo navegador e pelo navegador interno do Instagram; validar copiar/baixar quando Web Share não estiver disponível.
- [ ] Testar cartão PNG 9:16 e vídeo 9:16, incluindo restauração da câmera após cancelar/concluir.
- [ ] Confirmar mensagens privadas somente para o proprietário e sem exposição de conteúdo/data para visitantes.
- [ ] Se o financeiro estiver ativo, usar somente um fluxo comercial autorizado e conferir `pending → paid → published` por webhook/reconciliação; nunca alterar status manualmente.

## Pendências reais

1. Restabelecer acesso HTTPS ao domínio ou confirmar com a HostGator se a instalação está suspensa/sem DNS.
2. Obter do cPanel o estado efetivo do `.env`, webhook, cron, banco e permissões.
3. Repetir `/health`, `/api/context`, assets e metadados Open Graph após o domínio responder.
4. Executar a rodada manual em Android/iOS e no navegador interno do Instagram.

## Decisão

Manter **GO CONDICIONAL**. A divulgação só deve ocorrer depois que o domínio responder, o checklist de infraestrutura for confirmado e o usuário concluir a validação manual. Nenhuma alteração financeira ou funcional é necessária com as evidências atuais.

