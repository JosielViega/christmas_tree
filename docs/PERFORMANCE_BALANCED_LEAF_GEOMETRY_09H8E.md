# Etapa 09H.8E — geometrias externas da folhagem Equilibrada

## Evidência Android de entrada

Com nove enfeites, BAL-CASCA-3 apresentou cobertura visual melhor que a
referência usando 5.600 instâncias, mas o renderer reportou 543.230 triângulos.
A repetição de BAL-CASCA-0 caiu de 42,7 para 36,0 FPS, portanto existe possível
variação térmica durante a sessão. Esta etapa não atribui os resultados apenas
à geometria e não promove nenhuma candidata.

## Auditoria da folha `reduced`

A folha externa original é criada por duas curvas Bézier que preservam ponta,
largura e base da silhueta. `ExtrudeGeometry` adiciona:

- faces frontal e traseira;
- faces laterais;
- profundidade de 0,2;
- bevel de tamanho 0,1 e espessura 0,05;
- um segmento de bevel e um passo de extrusão;
- normais geradas pela própria topologia;
- UVs normalizados posteriormente no plano XY.

Com oito segmentos de curva, a geometria não indexada possui 372 vértices e
124 triângulos. A mesma instância de `BufferGeometry` é compartilhada por todas
as folhas do `InstancedMesh` externo. Ela é criada em `useMemo`, ganha bounds
explícitos e é descartada ao ser substituída ou desmontada.

A simplificação experimental mantém curvas, extrusão, bevel, espessura,
material K, textura, dimensões e normalização de UV. Somente a discretização das
duas curvas Bézier muda. Isso remove subdivisões ao longo do contorno sem
transformar a folha em um cartão plano.

## Topologias efetivas

| Nome visual | Segmentos de curva | Vértices | Triângulos efetivos | Redução por folha |
|---|---:|---:|---:|---:|
| GEO-124 | 8 | 372 | 124 | referência |
| GEO-96 | 6 | 276 | 92 | 25,8% |
| GEO-80 | 5 | 228 | 76 | 38,7% |
| GEO-64 | 4 | 180 | 60 | 51,6% |

As metas 96/80/64 não são resultados possíveis com essa topologia preservando
um segmento completo de bevel: cada redução de segmento remove 16 triângulos.
Os valores 92/76/60 são os vizinhos inferiores e ficam documentados no seletor
para evitar métricas fictícias.

## Variantes diagnósticas

Todas aparecem apenas no perfil Equilibrado com `?perf=1`:

| Variante | Distribuição | Instâncias | Geometria externa | Triângulos nominais da folhagem |
|---|---|---:|---:|---:|
| BAL-GEO-0 | original | 8.000 | 124 | ≈392.000 |
| BAL-GEO-1 | BAL-CASCA-3 | 5.600 | 124 | 459.200 |
| BAL-GEO-2 | BAL-CASCA-3 | 5.600 | 92 | 342.720 |
| BAL-GEO-3 | BAL-CASCA-3 | 5.600 | 76 | 284.480 |
| BAL-GEO-4 | BAL-CASCA-3 | 5.600 | 60 | 226.240 |
| BAL-GEO-5 | BAL-CASCA-2 | 6.800 | 76 | 345.440 |

Os totais usam 65% de folhas externas e 35% de tetraedros internos com quatro
triângulos. São nominais antes das exclusões de colisão com memórias. O contador
do renderer também inclui o restante da cena e seus passes; por isso seus
valores serão superiores e deverão ser registrados diretamente no Android.

BAL-GEO-1 a BAL-GEO-4 compartilham exatamente a mesma distribuição, seed e
quantidade. Apenas a geometria externa muda. BAL-GEO-5 reutiliza BAL-CASCA-2 e
GEO-80 para comparar densidade maior com uma folha mais barata.

## Isolamento e recursos

- Alto permanece original.
- Econômico e suas famílias ECO/CASCA permanecem inalterados.
- Equilibrado normal permanece em K, distribuição original e GEO-124.
- Material, textura, DPR, framebuffer, luzes, câmera, zoom e efeitos não mudam.
- Continuam existindo dois `InstancedMesh`, sem novos passes ou draw calls.
- A geometria não é criada em `useFrame` e é descartada deterministicamente.

## Protocolo Android pendente

Usar a mesma árvore, nove enfeites, câmera, DPR e amostras de 20 segundos,
parada e em rotação. Intercalar referência e candidata para reduzir viés térmico:

1. BAL-GEO-0 × BAL-GEO-1;
2. BAL-GEO-1 × BAL-GEO-2;
3. BAL-GEO-1 × BAL-GEO-3;
4. BAL-GEO-1 × BAL-GEO-4;
5. BAL-GEO-3 × BAL-GEO-5;
6. quando possível, usar A → B → A → B.

Registrar FPS médio, 1% low, P95, P99, draw calls, triângulos e DPR. Avaliar
silhueta, volume, curvatura, cintilação, ponta, base, laterais, zoom e rotação.
Também confirmar coerência visual com enfeites, Polaroids e presentes.

Nenhuma variante está promovida ao modo normal nesta etapa.

## Correção 09H.8E.1 — ciclo de troca da geometria

O teste Android revelou folhagem fragmentada ao alternar de BAL-GEO-1 para
BAL-GEO-2, BAL-GEO-3 ou BAL-GEO-4. A causa foi confirmada no reconciliador da
versão instalada do React Three Fiber: qualquer alteração em um elemento de
`args` reconstrói o objeto Three.js. Como `leafGeometry` estava no `args` do
`InstancedMesh`, essas trocas criavam uma malha nova, mas o `useLayoutEffect`
dependia somente das listas de partículas, que permaneciam idênticas. A nova
malha podia, portanto, chegar ao renderer sem suas matrizes e cores repovoadas.
BAL-GEO-5 não apresentava o defeito porque também alterava a distribuição e
acionava o efeito.

A geometria agora é atualizada pela propriedade `geometry`, preservando a
identidade do `InstancedMesh` quando sua capacidade não muda. O efeito de
inicialização depende também de `leafGeometry` e sempre repovoa matrizes,
cores, contagem e bounds depois de uma troca. A rotina foi extraída para uma
função testável que marca os buffers como atualizados e rejeita capacidades
insuficientes.

O teste de regressão usa objetos Three.js reais para percorrer
GEO-1 → GEO-2 → GEO-3 → GEO-4 → GEO-1 e confirma identidade da malha,
estabilidade dos buffers, matrizes e cores finitas, bounds e descarte das
geometrias substituídas. GEO-5 e a restauração original cobrem o caminho em
que a mudança de distribuição exige uma malha com outra capacidade. A
validação visual no Android continua obrigatória após a publicação manual.
