# Etapa 09H.4 — candidatas de folhagem e iluminação premium

## Decisão desta etapa

As medições Android confirmaram ganho relevante com Lambert e sem a `PointLight` individual dos presentes. Ainda não existe aprovação visual no aparelho. Por isso, as alternativas continuam exclusivas de `?perf=1`; a cena normal usa `MeshStandardMaterial` e a iluminação premium original. O perfil Alto permanece bloqueado na opção A.

Nenhum DPR, geometria, quantidade de folhas, câmera ou recurso comercial foi alterado.

## Presets A–E

| Preset | Folhagem | Presente premium | Objetivo |
|---|---|---|---|
| A — Original | Standard original | `PointLight` original | referência e restauração |
| B — Lambert | Lambert texturizado | original | medir somente shader da folhagem |
| C — Premium sem PointLight | original | fitas emissivas, sem luz individual | medir somente iluminação premium econômica |
| D — Lambert + Premium otimizado | Lambert texturizado | fitas emissivas, sem luz individual | medir a combinação identificada |
| E — Lambert + FrontSide | Lambert texturizado, `FrontSide` | original | avaliar culling sem promoção permanente |

O preset C não remove caixa, fotografia, fita, disco no chão, halo nem partículas mágicas. A emissividade é aplicada ao material já existente das fitas, sem nova geometria, textura, luz ou draw call. Presentes mágicos preservam a emissividade mais intensa já usada pelo produto.

Foram consideradas superfícies luminosas adicionais e materiais globais compartilhados. Novas superfícies acrescentariam draw calls e transparência; por isso foram descartadas. Os materiais das fitas continuam separados por presente porque cor e estado mágico variam, enquanto o cache interno do Three.js já reutiliza programas de shader compatíveis. Compartilhar o objeto `Material` não reduziria a quantidade de superfícies desenhadas e complicaria o ciclo de vida/disposal sem evidência de ganho.

Ao trocar entre A, B, C, D e E, as texturas publicadas permanecem montadas. Somente o benchmark legado “somente geometria” desativa e libera a fotografia do presente.

## Contadores WebGL corrigidos

### Causa

`WebGLRenderer.info.autoReset` é `true` por padrão. O reset ocorre no início de cada chamada a `renderer.render()`. Com o `EffectComposer`, um frame contém múltiplas chamadas; a leitura anterior podia representar somente o último passe, produzindo valores impossíveis como 2 calls e 130 triângulos.

### Método novo

Somente enquanto `?perf=1` está ativo:

1. O valor original de `autoReset` é preservado.
2. O auto-reset contábil é desligado.
3. Todos os passes do renderer acumulam seus contadores durante o frame.
4. Um `useFrame` de prioridade negativa lê o frame completo no início do frame seguinte.
5. Os contadores são então zerados para a próxima medição.
6. Ao desmontar o diagnóstico, o valor original é restaurado.

Isso não modifica materiais, passes, resolução nem a ordem de renderização. Caso nenhum frame completo tenha sido capturado, calls e triângulos aparecem como “indisponível” em vez de zero enganoso.

### Limitações

- Os contadores representam trabalho submetido ao WebGL, não tempo de GPU.
- FPS e frame time incluem CPU, GPU, sincronização e agendamento do navegador.
- Em Alto, os números incluem todos os passes do pós-processamento; nos perfis sem composer, incluem a renderização direta.
- Comparações precisam manter perfil, câmera, árvore e item selecionado constantes.

## Texturas: cache esperado versus vazamento

`renderer.info.memory.textures` informa texturas GPU atualmente alocadas; ele não identifica a origem nem mede bytes. A contagem pode subir durante carregamento progressivo de ambiente, Polaroids e fotografias premium.

As variantes de folhagem reutilizam a única `CanvasTexture` criada por `TreeMesh`. Os presets A–E não criam texturas. A dependência do loader premium foi estabilizada para não descartar/recarregar a fotografia ao alternar entre esses presets.

Protocolo para suspeita de vazamento:

1. Aguardar todos os recursos secundários terminarem.
2. Registrar A.
3. Alternar A → D → A várias vezes, aguardando estabilização.
4. Confirmar que texturas e geometrias retornam ao mesmo patamar.
5. Não interpretar o aumento único durante o primeiro carregamento como vazamento.

## Validação Android pendente

Comparar A–E na mesma posição frontal, durante rotação, perto das folhas, com presentes comuns e com Presente Mágico. Registrar FPS médio, 1% low, P95/P99, calls, triângulos, texturas, geometrias, DPR e framebuffer. Verificar volume, contraste, saturação, buracos, faces posteriores, fidelidade fotográfica e percepção luminosa das fitas.

Nenhuma candidata deve sair do modo diagnóstico sem essa aprovação visual e uma repetição A → candidata → A que descarte variação térmica.
