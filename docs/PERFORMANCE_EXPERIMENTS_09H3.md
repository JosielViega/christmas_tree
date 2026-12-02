# Etapa 09H.3 — experimentos de folhagem e presentes premium

## Escopo e decisão

Os resultados Android da 09H.2 apontaram dois gargalos: o material da folhagem e os efeitos auxiliares dos presentes premium. A 09H.3 adiciona variantes controladas somente ao painel `?perf=1`. Nenhuma variante é aplicada à cena normal e o perfil Alto continua bloqueado na cena completa.

Não há medição de GPU Android automatizada neste repositório. Assim, nenhuma variante abaixo é considerada otimização de produção antes da comparação no aparelho real, com a mesma árvore, câmera e perfil.

## Auditoria da folhagem

A camada externa é um `InstancedMesh`; cada folha usa a mesma geometria e material, com cor por instância. A camada interna é outro `InstancedMesh`, com tetraedros e `MeshStandardMaterial` separado.

Configuração original da camada externa:

| Propriedade | Alto | Equilibrado | Econômico |
|---|---|---|---|
| Geometria | Extrudada, bevel 3, curva 12 | Extrudada, bevel 1, curva 8 | `ShapeGeometry` plana |
| Material | `MeshStandardMaterial` | `MeshStandardMaterial` | `MeshStandardMaterial` |
| Faces | `FrontSide` | `DoubleSide` | `DoubleSide` |
| Roughness | 0,64 | 0,72 | 0,76 |
| Metalness | 0,35 | 0,20 | 0,12 |
| Emissive / intensidade | `#08220e` / 0,35 | `#0a2510` / 0,30 | `#0c3015` / 0,40 |
| Mapa | `CanvasTexture` RGB 256×256, branca com nervuras verdes | igual | igual |
| Transparência | desligada | desligada | desligada |
| Blending | normal, mas sem passagem transparente | igual | igual |
| Alpha test | desligado | desligado | desligado |
| Depth test / write | ligados | ligados | ligados |
| Normal map | nenhum | nenhum | nenhum |

A textura procedural preenche todos os pixels com branco antes de desenhar as nervuras. Portanto ela não contém cobertura alfa. Uma variante com `alphaTest` não isolaria custo real nem alteraria pixels. `alphaToCoverage` também não é aplicável aos perfis Equilibrado/Econômico porque o Canvas é criado sem MSAA (`antialias=false`). Essas duas opções não foram habilitadas artificialmente.

### Variantes disponíveis

| Opção no painel | Única alteração | O que ajuda a identificar | Risco visual esperado |
|---|---|---|---|
| Cena completa | nenhuma | referência original | nenhum |
| Folhagem: textura sem iluminação | Standard → Basic | custo total da iluminação/PBR, preservando textura | volume e resposta às luzes reduzidos |
| Folhagem: iluminação Lambert | Standard → Lambert | custo do PBR contra iluminação difusa simples | brilho metálico/emissivo diferente |
| Folhagem: material original sem textura | remove somente `map` | custo do sample da textura procedural | nervuras desaparecem |
| Folhagem: somente face frontal | DoubleSide → FrontSide | custo de fragmentos nas faces traseiras | folhas podem parecer mais abertas em alguns ângulos |
| Folhagem: sem escrita de profundidade | `depthWrite=false` | efeito da escrita/overdraw de profundidade | ordenação incorreta; apenas diagnóstico |
| Folhagem opaca simplificada | Basic, sem textura, FrontSide | referência extrema já medida na 09H.2 | aparência não aprovada |

## Auditoria dos presentes premium

Cada presente publicado mantém caixa texturizada e fitas 3D. No modo completo, também pode criar:

- uma `PointLight` por presente, com alcance 2,8;
- um anel no chão com material transparente, `depthWrite=false`;
- um `SelectionHalo` transparente somente no item selecionado;
- um sistema de pontos aditivos somente no produto Mágico.

As quatro novas opções removem exatamente um grupo por vez: luz pontual, disco no chão, halo de seleção ou partículas mágicas. As opções anteriores “somente geometria” e “sem efeitos auxiliares” continuam disponíveis como limites de comparação. Caixa, fotografia e laços são preservados em todas as novas opções.

Hipótese prioritária: as luzes pontuais repetidas podem ampliar o custo dos shaders iluminados de toda a cena, enquanto disco, halo e partículas tendem a afetar principalmente transparência/overdraw e draw calls. Isso precisa ser confirmado no Android; contagem estática não substitui a medição.

## Protocolo de comparação

1. Abrir a mesma árvore com `?perf=1` e selecionar Equilibrado ou Econômico.
2. Manter orientação, zoom e item selecionado constantes.
3. Medir primeiro “Cena completa”.
4. Trocar uma única variante, aguardar estabilização e iniciar a amostra de 20 segundos.
5. Copiar o relatório, que inclui FPS médio, 1% low, P95/P99, draw calls, triângulos, texturas, geometrias, DPR e resolução.
6. Voltar para “Cena completa” sem recarregar e repetir ao final para detectar variação térmica.
7. Registrar, além dos números, diferenças de volume, luz, silhueta, bordas, profundidade e cintilação.

O perfil Alto deliberadamente não aceita isolamentos. Os resultados de desktop servem apenas para verificar funcionamento; a decisão visual e de desempenho depende do Android real.

## Critério para uma futura mudança permanente

Uma variante só deve migrar para Equilibrado/Econômico se demonstrar ganho repetível no mesmo aparelho e preservar cor, volume, iluminação natalina, silhueta, detalhes e estabilidade visual. O material Basic opaco não é candidato automático, apesar do ganho já observado.
