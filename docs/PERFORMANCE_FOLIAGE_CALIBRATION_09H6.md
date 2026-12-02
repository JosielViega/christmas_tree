# Etapa 09H.6 — calibração visual da folhagem Lambert

## Diagnóstico

Original e Lambert usam a mesma geometria, normais, matrizes das instâncias, cores por instância, textura procedural e política de faces. O escurecimento não veio da redução de folhas nem de uma troca de câmera ou resolução.

O material original `MeshStandardMaterial` recebe duas contribuições ausentes no Lambert B:

- preenchimento emissivo por perfil (`#0a2510` com intensidade `0.30` no Equilibrado e `#0c3015` com intensidade `0.40` no Econômico);
- resposta PBR ao `scene.environment`, inclusive reflexão indireta controlada por roughness e metalness.

`MeshLambertMaterial` é difuso e não usa a resposta especular do environment map. No B, ele também estava com emissão preta. Com folhas orientadas em muitas direções, faces que recebem pouca luz direta podiam ficar quase pretas. Essa é a diferença material mais diretamente ligada à regressão observada.

## Variantes de calibração

As três variantes continuam exclusivas de `?perf=1` e só podem afetar Equilibrado ou Econômico. Alto força a cena A.

| Variante | Mudança isolada | Recursos preservados |
|---|---|---|
| F — Lambert + preenchimento emissivo | reutiliza exatamente a cor e intensidade emissivas do Standard do perfil ativo | textura, instancing, geometria, cores, faces e luzes |
| G — Lambert + resposta de cor ajustada | aplica multiplicador linear RGB discreto `(1.06, 1.12, 1.06)`, sem emissão | textura, instancing, geometria, faces e luzes |
| H — Lambert calibrado + Premium otimizado | usa F e remove somente a PointLight individual dos presentes, mantendo fitas emissivas | fotografias, caixas, laços, disco, halo e partículas mágicas |

F foi escolhida para H porque atua diretamente sobre as regiões sem preenchimento e reutiliza valores já empregados pela aparência Original. Isso não significa aprovação visual: F, G e H ainda precisam ser comparadas no Android.

G isola uma resposta de cor alternativa. Os valores acima de 1 são multiplicadores lineares modestos antes do tone mapping; não adicionam luz, textura, shader personalizado ou draw call. Caso G apenas aumente saturação sem recuperar regiões escuras, deve ser descartada em favor de F.

## Protocolo visual e de desempenho

1. Usar a mesma árvore, perfil, câmera, zoom e item selecionado.
2. Aguardar fotografias e texturas estabilizarem.
3. Comparar A, B, D, F, G e H no Equilibrado.
4. Repetir A, B, D, F, G e H no Econômico.
5. Registrar FPS médio, 1% low, P95 e P99 em três amostras por variante.
6. Comparar capturas no mesmo ângulo e observar áreas pretas, volume, nervuras, saturação, silhueta e aparência durante rotação.
7. Validar separadamente presentes comuns e Mágico na variante H.

Nenhuma variante deve ser promovida antes da aprovação visual e das medições reais. Captura PNG, vídeo e perfil Alto devem ser revalidados antes de qualquer promoção.
