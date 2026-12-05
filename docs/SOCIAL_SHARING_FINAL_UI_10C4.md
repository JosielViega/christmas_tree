# Compartilhamento final — Etapa 10C.4

O modal separa o fluxo em convite da árvore, criação de conteúdo para Stories e arquivo pronto. O link público da árvore continua sendo a referência para o adesivo do Story; links temporários de mídia são usados apenas para baixar o arquivo e expiram em 30 minutos.

Em navegadores internos identificados (Instagram, Facebook e WebViews), a interface prioriza gerar o arquivo e preparar um link HTTPS temporário. A experiência não promete download interno: o usuário pode abrir o link em outro navegador, copiar o link e retornar ao Instagram.

Em navegadores convencionais, o compartilhamento e o download local continuam disponíveis quando suportados. Nenhum upload é feito automaticamente e links de imagem e vídeo são mantidos separadamente para evitar uploads repetidos.

A compatibilidade final deve ser validada manualmente no Instagram Android e no Chrome. As limitações do navegador interno são tratadas como comportamento externo e não são contornadas por novos mecanismos.
