# Compartilhamento social

O proprietário abre **Compartilhar minha árvore** para copiar a URL pública, usar o compartilhamento nativo, gerar um cartão PNG ou criar um vídeo vertical. Nenhuma dessas operações envia mídia ao servidor.

## Cartão para Stories

O cartão tem 1080×1920. A aplicação reposiciona temporariamente a câmera da cena existente, captura a árvore em formato vertical e compõe a imagem localmente. O download é PNG. Quando `navigator.canShare()` aceita arquivos, a mesma imagem pode ser enviada ao menu de compartilhamento do sistema.

## Vídeo para Stories e Reels

Selecione **Criar vídeo para Stories**. A aplicação verifica `MediaRecorder` e `HTMLCanvasElement.captureStream()`, prepara a cena vertical e grava por oito segundos. A sequência apresenta o proprietário, executa uma órbita suave e termina com o convite para decorar. Com movimento reduzido ativado no sistema, a câmera permanece estática.

O perfil conservador usa 720×1280, 24 FPS e 4 Mbps. Dispositivos com memória e paralelismo adequados podem usar 1080×1920, 30 FPS e 8 Mbps. Durante a gravação é possível acompanhar o progresso ou cancelar. Depois, a interface oferece prévia, download e compartilhamento de arquivo quando suportado.

## MP4 e WebM

O formato não é escolhido por extensão apenas. A aplicação consulta `MediaRecorder.isTypeSupported()` e tenta somente codecs anunciados pelo navegador. Alguns navegadores produzem MP4/H.264; outros produzem WebM/VP8 ou WebM/VP9. Não existe conversão com FFmpeg ou FFmpeg.wasm. O nome do arquivo acompanha o MIME type realmente produzido.

O Instagram não recebe publicação automática. Salve ou compartilhe o arquivo, publique-o manualmente em Stories/Reels e adicione o adesivo de link usando a URL pública copiada.

## Fallbacks e compatibilidade

Sem `MediaRecorder` ou `captureStream`, a interface explica a limitação e mantém disponíveis o cartão PNG e o link. Sem Web Share de arquivos, o resultado é baixado. Cancelamento, erro de codec, stream vazio e interrupção encerram as tracks e restauram câmera, controles, viewport e DPR.

Compatibilidade e desempenho precisam ser confirmados em dispositivos reais. Gravação 1080p pode consumir memória e GPU consideráveis; por isso a seleção de perfil é conservadora. Navegadores podem ainda recusar um codec anunciado ou impedir compartilhamento de determinado tipo de arquivo.

## Estabilização 08A

O link compartilhado é montado com a origem atual do navegador e o `public_path` validado. Isso mantém os cookies quando o proprietário abre o próprio link na mesma origem. `localhost` e `127.0.0.1` são origens distintas; trocar manualmente entre elas exige recuperação.

O vídeo mantém oito segundos e uma volta completa: 0–2 s inicia a órbita com árvore, estrela e base completas; 2–5 s continua ao redor da cena com aproximação limitada; 5–7 s conclui os 360° e retorna à frente; 7–8 s estabiliza a composição frontal para o convite social. Distância deriva do FOV, do aspecto 9:16 e do volume completo da cena. Exposição e luzes de preenchimento são temporárias e restauradas ao finalizar, falhar, cancelar ou desmontar.

Com movimento reduzido, a câmera permanece frontal e estática pelos oito segundos. A trajetória é calculada somente por progresso, ângulo, raio e altura, portanto não depende da taxa de quadros nem acumula erro entre frames.

## Correção de proporção 08A.2

O Canvas do Three.js é uma superfície viva e pode receber atualizações do observador responsivo durante a gravação. A cópia anterior forçava qualquer dimensão encontrada a preencher o destino 9:16, permitindo escalas horizontal e vertical diferentes. Agora a sessão reafirma resolução e aspecto de captura a cada frame quando necessário, enquanto o compositor calcula uma única escala proporcional e centraliza o resultado. Frames já em 9:16 continuam preenchendo toda a saída; uma divergência transitória produz áreas neutras, nunca achatamento.

A órbita continua com oito segundos: plano geral em 0–2 s, aproximação segura e rotação em 2–6 s, retorno frontal em 6–7 s e estabilidade em 7–8 s. Cancelamento, erro e desmontagem continuam restaurando câmera, renderer, viewport, DPR, exposição e controles.

## Compatibilidade com navegadores internos (10C.1)

Instagram, Facebook, Android WebView e iOS WKWebView sao identificados apenas como indicio sanitizado. A decisao de compartilhar continua baseada em `navigator.share()`/`navigator.canShare()` e no payload real do arquivo. O aviso orienta a abrir a pagina no navegador externo e oferece a copia do link; nao ha redirecionamento automatico nem tentativa de forcar Chrome ou Safari.

Downloads de PNG e video anexam temporariamente um elemento `<a>` ao DOM durante a ativacao do usuario e revogam a Object URL depois de um intervalo seguro. A mensagem informa que o download foi solicitado, nao que o sistema confirmou a gravacao. Se o compartilhamento de arquivo falhar, o arquivo permanece disponivel na sessao para uma nova tentativa ou download.

Cookies e armazenamento podem ser diferentes no navegador interno e no navegador externo. O video e os blobs sao locais a sessao; ao trocar de navegador, o proprietario deve abrir o link publico e usar o mecanismo de recuperacao existente, sem incluir tokens ou codigos na URL.

## Privacidade

A composição usa somente o nome público do proprietário e a quantidade de participações. Mensagens secretas, códigos de recuperação, tokens administrativos e credenciais nunca fazem parte do canvas, do vídeo ou do compartilhamento. Blobs e URLs de objeto existem apenas na sessão local e são liberados após o uso.
