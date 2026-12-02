# Etapa 09H.2 — isolamento WebGL no Android

## Objetivo e limites

O modo `?perf=1` permite comparar grupos de renderização no mesmo aparelho, árvore, câmera, perfil e resolução. Fora desse parâmetro a cena segue exatamente o caminho normal. O perfil `high` fica bloqueado em **Cena completa**, portanto nenhum benchmark altera sua composição.

Os controles não alteram APIs, registros, arquivos, perfil, DPR, câmera ou preferências. Trocar um isolamento encerra uma amostra ativa, apaga o resultado anterior e limpa os buffers móveis. O operador deve aguardar a estabilização visual antes de iniciar os 20 segundos.

## Isolamentos

| Opção | Implementação real | Atualização por quadro | Recursos |
|---|---|---|---|
| Cena completa | referência | normal | normal |
| Sem céu estrelado | desmonta `Stars` | suspensa | recursos React Three Fiber liberados |
| Sem partículas/ambiente | desmonta `AmbientNight`, `Snow` e `Sparkles` | callbacks suspensos | recursos dos componentes liberados |
| Sem presentes premium | não monta `PremiumPresent`; caixas decorativas permanecem | callbacks premium suspensos | texturas premium não são solicitadas |
| Presentes: somente geometria | mantém posição/escala e corpo principal com material básico | sem partículas mágicas | textura publicada não é solicitada; fitas, luz, disco e halo não são montados |
| Presentes: sem efeitos auxiliares | mantém caixa, textura e laço | remove `MagicGiftEffect` | remove luz, disco e halo |
| Sem Polaroids | desmonta `Polaroid` | callbacks suspensos | referências progressivas são liberadas |
| Sem enfeites sociais | desmonta `SocialOrnament` | callbacks suspensos | geometrias globais compartilhadas permanecem |
| Sem folhagem | desmonta `TreeMesh` | callback suspenso | recursos próprios são liberados |
| Somente árvore essencial | mantém `TreeMesh` e iluminação/ambiente necessários | somente callback da árvore entre os grupos testados | cenário e objetos secundários desmontados |
| Folhagem opaca simplificada | mantém contagem, matrizes e geometria | callback idêntico | material externo vira `MeshBasicMaterial`, opaco, `FrontSide`, sem mapa |

Não foi usado `visible=false`: a desmontagem garante que o grupo não desenhe nem continue executando seu `useFrame`. Isso também significa que texturas podem precisar ser reaplicadas ao restaurar um grupo; o cache progressivo existente reduz downloads duplicados de Polaroids, mas o teste deve aguardar a estabilização.

## Pipeline auditado

- `preserveDrawingBuffer: true` permanece ativo. Ele é um candidato plausível a custo de composição/memória, mas não foi alterado porque PNG e vídeo dependem do comportamento atual. Uma mudança futura exige captura sob demanda validada em Android, desktop e gravação 9:16.
- Perfis Equilibrado e Econômico usam renderização direta, sem pós-processamento; o Alto mantém o composer existente.
- Antialias e DPR permanecem definidos pelo perfil. Nenhuma redução de resolução é usada como suposta otimização.
- O framebuffer, DPR, draw calls, triângulos, geometrias e texturas são capturados no relatório de cada amostra.
- Materiais transparentes relevantes estão em neve, Sparkles, efeitos mágicos, halos e disco dos presentes. O isolamento ambiental e os dois benchmarks premium permitem estimar seus custos agregados.
- A folhagem é instanciada em dois draw calls principais. O benchmark opaco mantém a geometria para separar custo geométrico de iluminação, mapa, face dupla e fragmentos.

## Protocolo comparável

1. Abra a mesma árvore com `?perf=1` e mantenha o mesmo perfil manual (`balanced` ou `economy`).
2. Posicione a câmera uma vez e não altere zoom entre a referência e a variação.
3. Selecione **Cena completa**, aguarde estabilizar e colete 20 segundos.
4. Selecione somente um isolamento, aguarde texturas/contadores estabilizarem e repita.
5. Repita cada par pelo menos três vezes e compare a mediana; não conclua por uma única amostra.
6. Copie os relatórios. Eles registram cenário, isolamento e técnica, duração, FPS médio/1% low, P95/P99, calls, triângulos, DPR e resolução.

Ordem recomendada para o Android observado:

1. Cena completa × folhagem opaca.
2. Cena completa × sem folhagem.
3. Cena completa × sem partículas/ambiente.
4. Cena decorada × sem Polaroids.
5. Cena decorada × sem presentes premium.
6. Cena decorada × presentes somente geometria × presentes sem efeitos.
7. Cena completa × somente árvore essencial.

## Interpretação

- FPS muito maior sem folhagem e também com material opaco aponta para fragmentos/material/overdraw; aumento apenas sem folhagem aponta mais para geometria/instâncias.
- Ganho no zoom afastado e no material opaco, sem redução relevante de calls/triângulos, reforça limitação de fill-rate.
- Ganho sem Polaroids com queda de texturas/calls aponta para fotografias e seus materiais; uma queda apenas durante montagem pode ser decodificação/upload, não custo contínuo.
- Ganho em `premium-no-effects` mede o agregado de luz, disco, halo e partículas; `premium-box-only` também remove textura e fitas, oferecendo um limite inferior, não atribuição individual perfeita.
- A instrumentação não fornece GPU timer query; frame time inclui CPU, GPU, sincronização e agendamento. Nenhum ganho deve ser atribuído sem pares comparáveis no aparelho real.

O painel atualiza a interface uma vez por segundo e mantém buffers fixos. O custo existe, mas é pequeno e constante entre referência e variação quando `?perf=1` permanece ativo.
