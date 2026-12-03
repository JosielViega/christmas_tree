# Etapa 09H.8D — casca experimental no perfil Equilibrado

## Auditoria da referência

O perfil Equilibrado usa 8.000 instâncias, `leafDetail=reduced` e o material
ambiental K. A geometria externa é um `ExtrudeGeometry` com 124 triângulos por
folha; a interna permanece um tetraedro de quatro triângulos. O perfil Econômico
usa uma folha plana de dez triângulos, portanto seus orçamentos não são
diretamente transferíveis.

A distribuição radial de referência continua sendo `r = sqrt(u) * rMax`. O
limiar externo médio estimado pela fórmula existente coloca aproximadamente
37,5% das instâncias na geometria externa e 62,5% na interna:

- externas: aproximadamente 3.000 × 124 triângulos;
- internas: aproximadamente 5.000 × 4 triângulos;
- total nominal aproximado: 392.000 triângulos da folhagem.

O material K, as geometrias, dois `InstancedMesh`, DPR, framebuffer, luzes e
animações permanecem iguais. A alteração experimental afeta somente posição,
classificação de camada e quantidade efetivamente instanciada.

## Parâmetros próprios do Equilibrado

A rotina determinística é compartilhada com a CASCA Econômica, mas recebe o
perfil `balanced`:

- 65% das instâncias na camada externa;
- 35% na camada de profundidade;
- miolo vazio abaixo de 65% do raio local;
- camada externa entre aproximadamente 82% e 102,5% do raio;
- camada de profundidade entre aproximadamente 65% e 83,7%;
- pequenas ondas determinísticas preservam irregularidade;
- BAL-CASCA-4 estreita e sobrepõe as faixas e ajusta orientação sem aumentar
  tamanho, material, draw calls ou quantidade de folhas.

Os três sorteios originais de posição continuam sendo consumidos no seed. Isso
evita mudar indiretamente a sequência posterior de escala, cor e inclinação.

## Variantes e geometria nominal

| Variante | Instâncias | Externas | Profundidade | Triângulos nominais | Diferença vs. referência |
|---|---:|---:|---:|---:|---:|
| BAL-CASCA-0 | 8.000 | ≈3.000 | ≈5.000 | ≈392.000 | referência |
| BAL-CASCA-1 | 8.000 | 5.200 | 2.800 | 656.000 | +67,3% |
| BAL-CASCA-2 | 6.800 | 4.420 | 2.380 | 557.600 | +42,2% |
| BAL-CASCA-3 | 5.600 | 3.640 | 1.960 | 459.200 | +17,1% |
| BAL-CASCA-4 | 6.800 | 4.420 | 2.380 | 557.600 | +42,2% |

Esses totais são nominais antes das exclusões por colisão com memórias. As
malhas recebem o comprimento real dos arrays; instâncias excedentes não são
desenhadas. Bounding box e bounding sphere são recalculadas depois das matrizes.

Concentrar instâncias na folha externa mais complexa pode aumentar triângulos e
rasterização mesmo reduzindo a quantidade total. Nenhum ganho é declarado sem
medição no Android.

## Isolamento

BAL-CASCA-0…4 aparecem somente no perfil Equilibrado com `?perf=1`. As opções
ECO/CASCA permanecem exclusivas do Econômico. O perfil Alto permanece bloqueado
na cena original. Fora do diagnóstico:

- Alto: original;
- Equilibrado: K com 8.000 instâncias e distribuição atual;
- Econômico: K/ECO-0 com 5.000 instâncias.

Trocar de perfil com uma variante incompatível selecionada restaura `full`. Os
relatórios copiados usam o identificador e rótulo da BAL-CASCA ativa.

## Protocolo Android pendente

Usar a mesma árvore com nove enfeites, câmera, zoom, DPR e duração de 20 segundos.
Medir árvore parada e em rotação:

1. BAL-CASCA-0;
2. BAL-CASCA-1;
3. BAL-CASCA-2;
4. BAL-CASCA-3;
5. BAL-CASCA-4;
6. repetir BAL-CASCA-0 ao final para observar variação térmica.

Registrar FPS médio, 1% low, P95, P99, triângulos, draw calls e geometrias.
Comparar frente, laterais, traseira, ponta, base, zoom e rotação completa. Também
verificar a posição aparente de enfeites, Polaroids e presentes sobre a nova
superfície.

Nenhuma variante desta etapa está promovida ao comportamento normal.
