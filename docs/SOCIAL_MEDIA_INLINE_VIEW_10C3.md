# Visualização nativa de mídia via HTTPS — Etapa 10C.3

Após gerar um link temporário, a API devolve três endereços para o mesmo arquivo:

- `/v/{token}`: arquivo original com `Content-Disposition: inline`.
- `/media/{token}`: página HTML mínima com player `<video>` nativo ou `<img>`.
- `/d/{token}`: download com `Content-Disposition: attachment` (fallback anterior).

Todas as rotas reutilizam o mesmo token, hash, expiração de 30 minutos e storage privado. Não há novo upload, conversão, dependência externa ou cookie administrativo para visualizar/baixar.

Vídeos suportam `HEAD`, `Accept-Ranges: bytes`, intervalos únicos (`206`) e rejeição de intervalos inválidos (`416`). O streaming é feito em blocos, sem carregar o arquivo inteiro na memória PHP.

## Teste manual

No navegador interno do Instagram, após gerar o link:

1. Teste **Abrir vídeo/imagem no navegador** (`/media/...`).
2. Teste o arquivo original (`/v/...`) e os controles nativos de reprodução/salvamento.
3. Use `/d/...` como fallback.
4. Repita no Chrome Android para comparar.

O Instagram pode restringir salvamento, compartilhamento ou abertura de controles; a compatibilidade não é declarada sem validação manual. Não redirecionamos automaticamente para outro navegador.

## Segurança e rollback

Os cabeçalhos permanecem `private, no-store`, `nosniff` e `no-referrer`; tokens inválidos ou expirados retornam 404. Para rollback, substitua os arquivos versionados pelo pacote anterior da 10C.2.1; não há migrations.
