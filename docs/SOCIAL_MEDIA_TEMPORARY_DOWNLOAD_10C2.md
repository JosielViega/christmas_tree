# Download temporário de mídia — Etapa 10C.2

## Arquitetura

O navegador continua gerando PNG, MP4 ou WebM. Somente quando o proprietário escolhe **Gerar link para download**, o arquivo é enviado por `POST /api/share-media` como multipart. O backend valida e move o arquivo para `storage/private/share-media/`; `GET /d/{token}` faz streaming com URL temporária. Não há conversão, recompressão, banco ou integração externa.

O upload exige sessão do proprietário, CSRF e rate limit. O token tem 256 bits, aparece apenas na URL temporária e somente seu hash é gravado no metadata privado. Links podem ser reutilizados durante 30 minutos e não exigem cookie administrativo no navegador que baixa.

## Limites e privacidade

- PNG: 5 MB; MP4/WebM: 15 MB.
- Quota global: 250 MB.
- Validade: 30 minutos.
- Rate limit inicial: 3 uploads por minuto por origem.
- Assinaturas e MIME são verificados; WebM não é renomeado para MP4.
- Download usa `Content-Disposition: attachment`, `no-store`, `nosniff` e `Referrer-Policy: no-referrer`.
- Qualquer pessoa com o link pode baixar durante a validade; não inclua mensagens secretas, tokens ou dados financeiros.
- URLs podem aparecer nos logs de acesso do provedor; mantenha retenção curta e logs fora de `public/`.

## Limpeza e cPanel

Execute `composer share-media:cleanup` a cada 15 minutos, usando o mesmo usuário PHP e caminho confirmado do Composer. A validade é verificada em cada download mesmo antes do cron; a limpeza física pode ocorrer até a próxima execução. O comando só remove arquivos do diretório `share-media`.

Exemplo, ajustando caminhos:

```cron
*/15 * * * * cd /home/CPANEL_USER/christmas-tree-production && /CAMINHO/php composer share-media:cleanup >> storage/logs/share-media-cron.log 2>&1
```

Em ambientes sem Composer no cron, use diretamente:

```cron
*/15 * * * * cd /home/CPANEL_USER/christmas-tree-production && /CAMINHO/php bin/cleanup-share-media.php >> storage/logs/share-media-cron.log 2>&1
```

O caminho de PHP CLI deve ser confirmado no cPanel/Terminal com `command -v php` (ou pelo seletor de versão PHP da HostGator); `/CAMINHO/php` é apenas um marcador e não é uma suposição de configuração.

Confirme `upload_max_filesize`/`post_max_size` acima de 15 MB, espaço disponível e permissão exclusiva do usuário PHP. Nunca exponha `storage/private` no Document Root e não sobrescreva `.env`, banco ou storage de presentes.

## Rollback e monitoramento

O rollback é apenas a substituição dos arquivos versionados do pacote anterior; não há migration. Em caso de incidente, remova a rota do build publicado e interrompa o cron de mídia. Monitore tamanho do diretório, erros 413/422/507, expirações e falhas de rede sem registrar tokens completos.

## Limitações conhecidas

Navegadores internos podem bloquear o download mesmo de uma URL HTTPS. O usuário pode copiar ou abrir o link no Chrome/Safari. A aplicação não força a abertura externa, não faz upload automático e não declara que o download foi concluído. A validação final no Instagram Android, Chrome e iOS permanece manual.
