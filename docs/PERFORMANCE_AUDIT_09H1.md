# Auditoria WebGL — Etapa 09H.1

Data da auditoria: 2026-12-02. Esta etapa adiciona medição; não altera a aparência, os orçamentos gráficos ou o enquadramento da árvore.

## Como medir

Abra uma árvore acrescentando `?perf=1` ao caminho público. O painel é local ao navegador, começa recolhido e não concede autorização adicional. Escolha um cenário, pressione **Iniciar amostra de 20s** e não altere o cenário durante a medição. A amostra pode ser finalizada antes. **Copiar diagnóstico** usa o clipboard quando disponível e mantém uma caixa de texto selecionável como fallback.

O relatório não contém URL, identificador da árvore, nome, mensagens, cookies, tokens ou dados financeiros. Nenhum resultado é enviado ao servidor. Sem `?perf=1`, o probe não é montado e não existe callback adicional por frame.

Os cenários padronizados são:

1. Árvore parada na câmera inicial, após estabilização.
2. Rotação manual suave.
3. Zoom afastado manualmente.
4. Árvore com presentes publicados.
5. Intervalo contendo estrela cadente ou trenó, quando ocorrer naturalmente.

## Significado das métricas

- FPS médio e frame médio usam o intervalo entre frames do React Three Fiber. Esse intervalo reúne agendamento do navegador, JavaScript, submissão ao renderer e espera de GPU; não é “tempo de GPU”.
- FPS suavizado usa os 30 frames mais recentes.
- `1% low` é `1000 / frame P99`: uma representação da faixa lenta sustentada, não o pior frame isolado.
- P95/P99 são percentis do tempo entre frames.
- Draw calls e triângulos são `WebGLRenderer.info.render` do último render concluído. Como `renderer.info.autoReset` permanece ativo, não representam um acumulado entre frames.
- Geometrias e texturas são contadores residentes conhecidos por `WebGLRenderer.info.memory`, não bytes de VRAM.
- DPR é o pixel ratio efetivamente aplicado; framebuffer é obtido de `getDrawingBufferSize()`.
- Tempo real de GPU não é apresentado porque não há timer query portátil e confiável no conjunto atual de navegadores. Tempo exclusivo de CPU e FPS do vídeo exportado também ficam explicitamente indisponíveis.

## Mapa da arquitetura 3D

| Área | Implementação | Custo estrutural observado |
|---|---|---|
| Canvas principal | `Scene.tsx` | Render contínuo, `preserveDrawingBuffer=true`, fog linear, environment procedural e controles OrbitControls. |
| Árvore | `TreeMesh.tsx` | Duas `InstancedMesh`: preenchimento tetraédrico e folhas externas. São apenas 2 draw calls, mas o total de triângulos cresce com 5–20 mil instâncias. |
| Espiral | `SpiralDecor.tsx` | Até 5 draw calls: tubo, glow transparente, points e duas malhas instanciadas de enfeites. Dois pontos de luz adicionais. |
| Estrela | `Star.tsx` | Malha, halo transparente e Sparkles; point light sem sombra. |
| Céu | `drei/Stars` | Um sistema de points, 600–3.000 estrelas. Grande raio não equivale a milhares de objetos ou draw calls. O custo provável é fill-rate/overdraw, não CPU por estrela. |
| Neve | `Snow.tsx` | Um draw call de points com movimento no vertex shader; 300–1.200 pontos transparentes. |
| Efeitos globais | `Sparkles` | Um draw call por sistema ativo, com transparência aditiva. Há um sistema normal e outro durante celebração. |
| Ambiente ocasional | `AmbientNight.tsx` | Trenó e estrela cadente continuam com dois callbacks de agenda por frame. Grupos invisíveis não geram draw calls; o trenó visível usa várias malhas e Sparkles. |
| Enfeites sociais | `SocialOrnament.tsx` | Um callback `useFrame` por enfeite e 1–3 malhas por item. Item novo pode adicionar uma luz; seleção adiciona halo. Limite funcional: 60. |
| Memórias | `Polaroid.tsx` | Um callback por memória, 4 superfícies aproximadas por cartão e textura progressiva. Limite atual: 6. |
| Presentes | `Presents.tsx` | Várias malhas/material físico por caixa. Até 12 presentes premium visíveis; Mágico acrescenta um draw call de points. |
| Seleção | `SelectionHalo.tsx` | Dois planos transparentes e uma point light apenas no item selecionado. |
| Pós-processamento | `SceneEffects` | Somente perfil Alto elegível: composer, bloom mipmap e vignette, com passes adicionais de tela cheia. |
| Captura | `StoryCaptureController` | Reconfigura temporariamente tamanho, DPR, câmera e exposição. `preserveDrawingBuffer` está sempre ativo para suportar capturas atuais. |
| Prévia premium | `GiftPreviewModal.tsx` | Canvas separado, montado apenas nas etapas com prévia útil. Mágico usa render contínuo quando movimento não está reduzido. |

### Atualizações por frame

Existem callbacks em câmera, prontidão inicial, captura, árvore, espiral, estrela, neve, dois efeitos ambientais e, individualmente, Polaroids, enfeites sociais, caixas animadas, partículas mágicas e halo selecionado. A maior parte reutiliza referências, mas a quantidade de callbacks sociais cresce com o conteúdo. `TreeMesh` e `SpiralDecor` ainda fazem alocações temporárias durante transições de explosão; fora dessas transições, as matrizes instanciadas não são regravadas.

Não há sombras habilitadas na cena principal. Os custos de iluminação vêm de materiais Standard/Physical, environment map e múltiplas luzes, não de shadow maps.

## Matriz real dos perfis

| Parâmetro | Alto | Equilibrado | Econômico |
|---|---:|---:|---:|
| DPR máximo | 1,75 | 1,50 | 1,00 |
| Partículas/instâncias da árvore | 20.000 | 8.000 | 5.000 |
| Folha | extrudada, bevel 3, curve 12, FrontSide | extrudada, bevel 1, curve 8, DoubleSide | ShapeGeometry plana, curve 6, DoubleSide |
| Estrelas base | 3.000 | 1.200 | 600 |
| Neve | 1.200 | 600 | 300 |
| Escala de Sparkles/espiral | 1,00 | 0,55 | 0,30 |
| Environment cubemap | 256 | 128 | 64 |
| Pós-processamento | full, se o perfil automático inicial também for Alto | desligado | desligado |
| Antialias do contexto | orçamento `true` | orçamento `false` | orçamento `false` |
| Luz ambiente base | 0,115 | 0,115 | 0,130 |
| Spotlight superior | sim | sim | não |
| Efeitos ambientais | completos | reduzidos | ocasionais desativados |
| Partículas do presente Mágico | 12 animadas | 7 animadas | 3 estáticas |
| Fog | 55–115 | 55–115 | 55–115 |
| Animações principais | preservadas | preservadas | preservadas |

O antialias do contexto WebGL é definido uma vez a partir do perfil **automático inicial**, pois não pode ser alternado com segurança sem recriar o contexto. A preferência manual continua persistida em `localStorage` e controla o orçamento ativo; o painel não lê nem modifica essa preferência.

O perfil automático usa `hardwareConcurrency`, `deviceMemory` quando disponível, DPR e carga estimada `viewport × DPR²`. Ele não usa user-agent nem fingerprint. O perfil fica estável durante a sessão.

## Por que Equilibrado e Econômico parecem inferiores

As diferenças são consequência direta de menos instâncias de árvore, geometria de folha simplificada, DPR menor, antialias desligado, menos estrelas/neve/Sparkles e environment map de menor resolução. No Econômico, a folha é plana e não existe spotlight superior. A iluminação ambiente levemente maior compensa áreas escuras, mas não recria volume geométrico. Nenhum desses valores foi alterado nesta etapa.

## Hipóteses priorizadas para medições futuras

| Hipótese | Probabilidade | Impacto potencial | Facilidade | Risco visual |
|---|---|---|---|---|
| Fill-rate por framebuffer, transparências e overdraw | alta | alto em Android | média | médio |
| Triângulos das folhas, apesar de só 2 draw calls | alta | alto | média | alto |
| `preserveDrawingBuffer=true` permanente | média/alta | médio/alto | média | baixo se captura for isolada corretamente |
| Materiais Standard/Physical + environment + luzes | média | alto | média | alto |
| Draw calls de presentes, Polaroids e enfeites sociais | média | médio, cresce com conteúdo | média | médio |
| Um `useFrame` por item social | média | CPU médio em árvores cheias | média | baixo |
| Céu estrelado | baixa para CPU, média para GPU/overdraw | baixo/médio | alta | médio |
| Agendas invisíveis de trenó/estrela cadente | baixa | baixo | alta | baixo |
| Pós-processamento | alta apenas no Alto | alto | média | alto; Alto é referência e não deve mudar |

## Ordem recomendada depois das medições

1. Coletar os cinco cenários no mesmo Android em Equilibrado e Econômico, repetindo cada amostra.
2. Comparar framebuffer, draw calls, triângulos, P95 e 1% low; separar árvores vazias e cheias.
3. Testar isoladamente `preserveDrawingBuffer` apenas em uma branch de experimento, garantindo captura e vídeo.
4. Medir transparências por sistema (céu, neve, espiral, Sparkles), uma alteração por vez.
5. Medir custo de geometria/material da folhagem sem alterar o perfil Alto.
6. Consolidar callbacks sociais e alocações de transição somente se árvores cheias demonstrarem custo de CPU.
7. Aplicar ganhos comprovados primeiro; só depois reinvestir parte deles em qualidade de Equilibrado/Econômico.

Nenhum ganho de FPS é afirmado nesta auditoria. A decisão depende das amostras copiadas de aparelhos reais.
