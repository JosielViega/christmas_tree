# Etapa 09H.8A — promoção controlada da variante K

## Política promovida

- **Alta:** permanece com a renderização Original: `MeshStandardMaterial`, environment e `PointLight` individual dos presentes.
- **Equilibrada:** passa a usar a folhagem Lambert com aproximação ambiental difusa de J e presentes com fitas emissivas sem `PointLight` individual.
- **Econômica:** recebe a mesma configuração otimizada, preservando seu DPR, geometria e contagem de folhas atuais.

A política somente escolhe implementações já existentes. O shader de J/K continua único em `TreeMesh`, e a iluminação econômica continua única em `Presents`.

## Diagnóstico

Com `?perf=1`, a opção **A — Original histórica (Standard + PointLight)** força a referência anterior à promoção nos perfis Equilibrado e Econômico. A opção **K — Otimizada (ambiente difuso + Premium sem PointLight)** força a configuração promovida. Alta ignora variantes e permanece Original.

Sem `?perf=1`, Equilibrado e Econômico selecionam K automaticamente.

## Ciclo de vida e capturas

O material ambiental é memorizado por aproximação, textura e face; não é criado dentro de `useFrame` e é descartado na troca/desmontagem. A mudança entre A e K não troca a URL nem a habilitação das texturas publicadas dos presentes, portanto não inicia novo carregamento de fotografia. Captura de Stories e gravação continuam usando a cena e o perfil ativos, sem alteração de FPS ou arquitetura.

## Rollback no cPanel

O rollback é somente de arquivos frontend e não requer banco ou migration:

1. preservar o ZIP incremental da versão anterior `4aaee7a`;
2. substituir `public/assets/app/index.html` e `.vite/manifest.json` pelos arquivos anteriores;
3. garantir que o JavaScript referenciado pela versão anterior continue presente em `public/assets/app/assets/`;
4. atualizar a página ignorando o cache e confirmar o asset antigo com HTTP 200.

Não apagar assets antigos antes da validação Android. Se apenas a iluminação dos presentes falhar na comparação A × C, revisar essa política separadamente, sem desfazer automaticamente a folhagem otimizada.

## Validação manual pendente

- medir a aplicação real sem `?perf=1` nos perfis Equilibrado e Econômico;
- repetir A × K com o diagnóstico;
- validar rotação, presentes, fotografias, PNG e vídeo;
- concluir a comparação isolada A × C para caixas e iluminação da base.
