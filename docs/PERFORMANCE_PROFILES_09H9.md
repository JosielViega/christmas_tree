# Perfis gráficos consolidados — Etapa 09H.9

Em 4 de dezembro de 2026, após validação manual das seis variantes BAL-GEO no
Android, os perfis inferiores passaram a usar somente implementações existentes
e já testadas. A consolidação não cria uma nova técnica gráfica.

| Perfil | Configuração padrão | Geometria | DPR máximo |
| --- | --- | --- | --- |
| Alto | configuração original | extrudada original; sem casca ou GEO | configuração original |
| Equilibrado | BAL-GEO-5 / BAL-CASCA-2 + K | 6.800 instâncias, 65% externas, 76 triângulos externos | 1,50 |
| Econômico | CASCA-4 + K | 4.250 instâncias, miolo oco, 10 triângulos externos | 1,00 |

Os defaults são definidos em `sceneRenderingPolicy.ts` por meio de
`PRODUCTION_PROFILE_ISOLATIONS`. O Alto continua retornando `full`. O modo
diagnóstico permanece opt-in por `?perf=1`; suas referências históricas, como
`full`, `balanced-geo-0` e `hollow-shell-0`, não são reescritas nem recebem os
defaults de produção.

A troca de perfil mantém a câmera, zoom, renderer, cenários, enfeites,
memórias, presentes, captura PNG/vídeo e a correção de inicialização do
`InstancedMesh` da 09H.8E.1. Não há mudanças em banco, autenticação, pagamentos,
webhook ou cron.

Rollback visual: remover o build consolidado e restaurar o bundle anterior,
mantendo o mesmo `.env`, banco, `storage/` e arquivos privados. Nenhuma migration
é necessária para esta alteração.
