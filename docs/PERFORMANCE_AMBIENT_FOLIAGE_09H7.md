# Etapa 09H.7 — iluminação ambiental econômica da folhagem

## Diagnóstico

A cena usa um `Environment` procedural com três `Lightformer`, luz ambiente global, duas luzes pontuais e, fora do perfil Econômico, um spot superior. O `AmbientNight` ainda fornece uma luz hemisférica discreta. O renderer usa `ACESFilmicToneMapping`, exposição 1 e o gerenciamento de cor padrão do Three.js.

O material Standard combina essas luzes com:

- resposta difusa reduzida pelo `metalness`;
- irradiância do environment pré-filtrado;
- reflexão especular do environment conforme normal, vista e `roughness`;
- emissão verde discreta.

O Lambert mantém as luzes ambiente, hemisférica e diretas, porém não executa a resposta IBL física do Standard. A emissão usada em F é constante e não codifica direção da normal, horizonte ou iluminação inferior. Isso explica por que F/H preservam desempenho, mas continuam visualmente mais escuros e planos.

## Variantes novas

As variantes só existem com `?perf=1`, são neutralizadas no perfil Alto e não alteram a cena normal.

- **I — Lambert + ambiente por normal:** acrescenta um preenchimento hemisférico em espaço mundial, interpolando cores lineares discretas entre base e topo. Mantém diferenças entre folhas voltadas para cima e para baixo.
- **J — Lambert + ambiente difuso aproximado:** usa uma base pré-calibrada de baixa ordem: termo constante, direção vertical, termo quadrático e uma direção quente ampla. Não amostra o cubemap, não calcula BRDF física e não cria textura ou luz adicional.
- **K — Ambiente difuso + Premium otimizado:** aplica J e, independentemente, preserva a variante premium sem `PointLight` individual.

I e J adicionam somente operações no fragment shader do material Lambert existente. A textura, as cores por instância, a geometria, o DPR, as faces e as luzes globais permanecem iguais. O material experimental possui chave própria de cache de programa e é descartado ao desmontar/trocar variante.

## Comparações recomendadas no Android

Use a mesma árvore, perfil, ângulo, zoom, viewport e tempo de amostra.

1. Compare A × I × J para cor, saturação, nervuras, contraste interno, volume, base e aparência durante rotação.
2. Compare J × K para medir isoladamente o efeito da remoção das luzes individuais dos presentes.
3. Compare A × C para validar fitas, fotografias, brilho, presente Mágico e iluminação da base sem confundir essa decisão com o material da folhagem.
4. Repita A, I, J e K nos perfis Equilibrado e Econômico, registrando FPS médio, 1% low, P95 e P99.

## Limitações e critério de promoção

As constantes são uma aproximação da composição procedural atual, não uma reconstrução do cubemap nem equivalência visual comprovada. J foi escolhido para K por representar mais direções que I, mas a decisão definitiva depende das capturas e medições no Android. Nenhuma variante foi promovida para a aplicação normal. O perfil Alto continua obrigatoriamente com o material Standard original.
