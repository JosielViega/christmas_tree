# Etapa 09H.8C — folhagem volumétrica em casca oca

## Auditoria da distribuição original

O gerador original amostra a altura com `yNorm = u^1.5` e o raio com
`r = sqrt(v) * rMax`, onde `rMax = 6 * (1 - yNorm)`. A raiz quadrada produz
densidade uniforme por área em cada seção circular, portanto as instâncias
ocupam todo o disco e não apenas a superfície do cone.

A separação visual original considera externa uma instância acima do limiar
`0.75 + 0.10 * yNorm` do raio local. Pela distribuição usada, a estimativa
analítica média é de aproximadamente 37,5% das instâncias na malha externa e
62,5% na malha interna. Isso descreve o algoritmo; não prova, por si só, que a
região central seja a causa dos buracos escuros.

O perfil Econômico preserva duas chamadas instanciadas: a região interna usa
tetraedros de quatro triângulos e a externa usa a folha plana de dez
triângulos. O Equilibrado e o Alto não são alterados por este experimento.

## Algoritmo de casca

As variantes CASCA usam uma sequência determinística de baixa discrepância
para altura e ângulo, mantendo a mesma tendência de densidade vertical da
árvore original. Sete de cada dez instâncias ficam na camada externa e três na
camada de profundidade:

- camada externa: aproximadamente 84% a 102,5% do raio local;
- camada de profundidade: aproximadamente 68% a 84% do raio local;
- miolo: abaixo de 68% do raio local, sem instâncias;
- irregularidade: duas ondas radiais pequenas e determinísticas evitam uma
  superfície perfeitamente cônica;
- colisões: continuam respeitando os espaços reservados às seis memórias.

CASCA-4 estreita e sobrepõe discretamente as duas faixas e aplica inclinações
pré-calculadas por camada. Ela não aumenta folhas nem muda seu tamanho. O
orçamento intermediário de 4.250 instâncias é provisório e não representa uma
promoção antes das medições Android.

## Orçamentos nominais

| Variante | Total | Camada externa | Profundidade | Triângulos nominais | Redução de instâncias |
|---|---:|---:|---:|---:|---:|
| CASCA-0 | 5.000 | ≈1.875 | ≈3.125 | ≈31.250 | 0% |
| CASCA-1 | 5.000 | 3.500 | 1.500 | 41.000 | 0% |
| CASCA-2 | 4.250 | 2.975 | 1.275 | 34.850 | 15% |
| CASCA-3 | 3.500 | 2.450 | 1.050 | 28.700 | 30% |
| CASCA-4 | 4.250 | 2.975 | 1.275 | 34.850 | 15% |

São limites nominais antes da exclusão de uma rara instância que não encontre
posição livre após as tentativas de colisão. O `InstancedMesh` recebe o tamanho
real dos arrays resultantes, portanto instâncias excedentes não são enviadas ao
renderer. Bounding box e bounding sphere são recalculadas após a configuração
das matrizes.

A CASCA-1 tem o mesmo total de instâncias, porém mais instâncias usam a folha
plana de dez triângulos em vez do tetraedro interno de quatro. Logo, ela pode
aumentar rasterização e triângulos mesmo sem aumentar draw calls. CASCA-2 ainda
fica cerca de 11,5% acima da estimativa geométrica da referência; CASCA-3 fica
cerca de 8,2% abaixo. O desempenho precisa ser medido no aparelho.

## Isolamento e preservação

CASCA-0…4 aparecem apenas com perfil Econômico e `?perf=1`. Fora do diagnóstico,
o Econômico continua em K/ECO-0. O perfil Equilibrado e o perfil Alto continuam
inalterados. Material K, DPR, resolução, luzes, animações, posições persistidas,
enfeites, memórias e presentes não mudam.

## Protocolo Android pendente

Use a mesma árvore, câmera, zoom, DPR e duração de 20 segundos. Faça uma amostra
parada e outra durante rotação para cada comparação:

1. ECO-0 × CASCA-1;
2. ECO-0 × CASCA-2;
3. ECO-0 × CASCA-3;
4. melhor ECO × melhor CASCA;
5. CASCA-4 apenas depois de escolher a contagem visualmente aceitável.

Registrar FPS médio, 1% low, P95, P99, triângulos, draw calls e geometrias.
Avaliar frente, laterais, traseira, visão superior/inferior e zoom. A validação
visual deve observar silhueta, ponta, base, buracos escuros, transparência na
rotação e compatibilidade superficial de enfeites, Polaroids e presentes.

Nenhuma variante CASCA é promovida automaticamente pelo resultado desta etapa.
