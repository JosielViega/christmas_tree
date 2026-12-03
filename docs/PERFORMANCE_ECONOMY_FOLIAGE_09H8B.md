# Etapa 09H.8B — experimentos de folhagem Econômica

## Arquitetura e orçamento atual

A árvore utiliza dois `InstancedMesh`: tetraedros no interior e folhas na camada externa. Todas as instâncias de cada grupo compartilham geometria e material. A seed `0x25122026` torna posições, orientações, cores e escalas reproduzíveis. As regiões reservadas às seis Polaroids continuam excluídas.

| Perfil | Instâncias solicitadas | Folha externa | Triângulos por folha | Triângulos por tetraedro |
|---|---:|---|---:|---:|
| Alto | 20.000 | extrudada, bevel 3 | 380 | 4 |
| Equilibrado | 8.000 | extrudada, bevel 1 | 124 | 4 |
| Econômico | 5.000 | plana, 6 segmentos | 10 | 4 |

O número efetivo de cada grupo depende da amostragem radial e das exclusões de colisão. Os aproximadamente 106 mil triângulos observados no Econômico e 474 mil no Equilibrado são contadores da cena completa e de seus passes, não apenas da folhagem. A diferença resulta da combinação entre 60% mais instâncias, folha externa 12,4 vezes mais cara no Equilibrado e demais efeitos escalados por perfil. Mais triângulos não garantem melhor silhueta: cobertura angular, orientação e escala também são determinantes.

## Experimentos disponíveis

Os controles aparecem somente no perfil Econômico com `?perf=1`. Fora do diagnóstico, Econômico continua exatamente em ECO-0/K.

- **ECO-0 — K atual:** 5.000 instâncias e geração original.
- **ECO-1 — distribuição estratificada:** conserva quantidade e geometria, substituindo apenas altura/ângulo aleatórios por sequência determinística de baixa discrepância. Busca reduzir aglomerações e vazios.
- **ECO-2 — formato e orientação:** conserva dez triângulos por folha e 5.000 instâncias; amplia discretamente a silhueta da folha plana e aplica orientação alternada por camada.
- **ECO-3 — variação visual:** conserva geometria e contagem; pré-calcula pequenas variações em tonalidade, luminosidade, orientação e escala.
- **ECO-4A — +10%:** 5.500 instâncias com a geração K original.
- **ECO-4B — +20%:** 6.000 instâncias, limite inicial do experimento de densidade.

Somente uma variante é montada por vez. Trocar a opção regenera matrizes/buffers determinísticos e restaura ECO-0 ao sair do diagnóstico. Nenhum experimento adiciona cálculo por fragmento, transparência, draw call, material ou alocação por frame.

## Metodologia Android

Usar a mesma árvore, nove itens, câmera, zoom, viewport, perfil Econômico e amostras de 20 segundos. Comparar ECO-0 separadamente contra ECO-1, ECO-2, ECO-3, ECO-4A e ECO-4B, tanto parada quanto durante rotação. Registrar FPS médio, 1% low, P95, P99 e triângulos. Avaliar frente, laterais e traseira antes de aprovar cobertura ou densidade.

Nenhum ganho é declarado antes dessas medições reais.

## Nitidez e antialiasing

O serrilhamento Econômico é coerente com DPR 1, framebuffer menor, MSAA desativado, ausência de pós-processamento e silhuetas finas em movimento. A rotação produz aliasing temporal que uma captura estática não representa.

Alternativas para uma etapa futura, em ordem de risco/custo a medir:

1. ajustar apenas largura/orientação da geometria para reduzir arestas subpixel, sem aumentar resolução;
2. testar MSAA do framebuffer, com custo de memória/banda e necessidade de validar Android e capturas;
3. avaliar FXAA como passe único barato, sabendo que pode suavizar fotografias e textos;
4. considerar SMAA somente se FXAA não preservar detalhes, pois usa mais recursos;
5. evitar TAA no fluxo atual: histórico temporal, ghosting, captura PNG e gravação exigiriam mudanças maiores.

Nenhuma dessas alternativas foi ativada. DPR, resolução, passes, captura PNG e vídeo permanecem inalterados.

## Limitações

ECO-1 pode alterar a proporção efetiva entre interior e exterior devido às colisões. ECO-2/3 precisam ser observadas em rotação para excluir padrões por camada. ECO-4A/B aumentam custo de vértice e triângulos mesmo sem novos draw calls. A promoção depende de aprovação visual e benchmark Android atual, não do resultado histórico de 83,4 FPS.
