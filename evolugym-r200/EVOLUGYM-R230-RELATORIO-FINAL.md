# EvoluGym Professional 2.0 — R217–R230

**Candidata R230, implementação concluída e homologação automatizada executada. Parecer de publicação: NO-GO pelo critério histórico de tamanho.**

Base oficial e produção verificadas em 24/12/2026: main R216 `f25aa1e8459b7d997d48b313a03ae851516afc58`, domínio https://evolugym-teste.vercel.app/, Vercel `READY` apontando ao mesmo commit. Nenhuma alteração na main, nenhum deploy R230. Não iniciado R231.

## Entregas

- R217–R221: auditoria independente dos 16 problemas AUD216; separação real/demonstrativo/todos no motor; treinamento sem ficha orientado; rótulos de métodos e formatação PT-BR; PDFs consolidados sem perfil individual; configurações reorganizadas, prescrição mobile recolhível, indicadores legíveis, cadência ajustada, selo e ações compactos, guia inicial dispensável e estado real de backup. 16/16 retestados na build final.
- R222: carga interna session-RPE CR10 × duração efetiva em minutos, registro posterior e dados externos separados por modalidade. Preserva snapshots anteriores e não deduz PSE de RIR/RPE de série.
- R223: prontidão opcional, sono, recuperação, disposição, fadiga, estresse, dor, motivação, observações; FC repouso, RMSSD e peso opcionais, contexto de medida. Índice descritivo não clínico.
- R224: carga aguda 7d, crônica soma 28d/4, ACWR acoplada, monotonia com DP populacional, strain, cobertura, dados ausentes vs repouso confirmado e proteção contra denominador zero. Sem diagnóstico ou prescrição automática.
- R225: ciclos e planejamento, seis modelos de periodização, micro/mesociclos, semanas de recuperação/deload, versões e comparação. Duplicação e edição sem modificar sessões históricas.
- R226–R228: painel Performance individual integrado, filtros e gráficos, captura pré/pós treino e PDF de Performance em três páginas, offline, com indicadores e limitações. Compartilhamento nativo condicionado ao suporte do navegador.
- R229–R230: geração demonstrativa enriquecida, idempotência, remoção isolada, regressões, responsividade e auditoria. 532 exercícios preservados; nenhuma alteração em outros aplicativos.

## Homologação da candidata exata

HTML SHA-256: `23301a5c4bc6703cf560a9eb0d75af2137747120af5ea703ecbc5cfc8c4db7c7` (7.160.000 bytes). PWA SHA-256: `799d3bb14e8d95867c9d4127d1b30faefdbb5d5f117ab270e1bb76a56c5a47ff` (7.161.003 bytes). Compilação determinística: portátil e PWA reproduzidos byte por byte. ZIPs verificados.

| Conjunto | Resultado |
|---|---|
| Matriz histórica (309 casos) | 303 PASS, 2 FAIL, 4 MANUAL, 0 ausentes |
| 115 subprocessos históricos | 111 bem-sucedidos e 4 mutantes intencionalmente rejeitados, 115 recibos/hash conferidos |
| AUD216 | 16 PASS |
| Central rápido | 25 PASS, zero FAIL |
| Central completo | 120 PASS, 7 MANUAL, zero FAIL |
| Central auditoria | 124 PASS, 7 MANUAL, zero FAIL |
| Paridade histórica de diagnóstico | 109 IDs históricos preservados + 22 adicionais, total 131 sem duplicação; execução comparativa com condições diferentes 123 PASS/8 MANUAL. Nenhum falso PASS. |
| Científico | 7 provas: PSE 420 u.a., prontidão 7,42857, aguda/crônica 1000/1000, ACWR 1, monotonia 0,95346 e strain 953,46259; casos limites, registro e reabertura |
| Performance integrada | 9 provas; 3 alunos, 47 sessões, 47 PSE, 90 registros de prontidão, 43 descansos, 56 compromissos, 3 ciclos, 3 PDFs nativos de performance (9 páginas) |
| Upgrade do demonstrativo R216 | 5 provas, sem modificar os snapshots anteriores |
| Periodização, atendimento real | 3 provas (edição, duplicação, nova sessão e PSE) |
| PWA | 7 provas de operação e 5 de atualização real R216→R230, cache e sessão preservados, reabertura offline |
| Layout | 360 combinações de largura/tema/orientação, sem falhas; 24 telas de Performance; axe automatizado sem violações nas seis telas de periodização verificadas |
| PDFs | 100 páginas de 46 arquivos canônicos, 24 páginas de 9 variantes e 9 páginas dos 3 PDFs Performance inspecionadas. Sem páginas vazias, texto fora de página ou números inválidos nas verificações. Variantes sobrepostas às provas canônicas não são somadas como testes exclusivos. |
| Durabilidade | 30 reloads file + 30 HTTP, 35 rascunhos e 35 com injeção de perda, recuperação comprovada; retestes de métodos agrupados e série segmentada, isolamento de homônimos. |
| Estresse | 100/1.000/10.000/50.000 em dois protocolos representativos (sessões e performance), todos PASS, isolamento, digest de restauração e rollback. |

A regressão preserva os resultados inicialmente negativos e as causas (seleção aleatória de preparatória na fixture; aviso de salvamento anterior, recolhimento assíncrono e foco de teclado em automação). Os retestes exercitam as mesmas operações, não substituem evidências por mera presença de botões. A mutação de vínculo estrangeiro, depois de corrigir a espera do comprovante de gravação específico, foi detectada justamente pelo teste de isolamento, enquanto o original rejeitou o vínculo indevido. O problema real de alvos de toque de 22 px no guia foi corrigido para 44 px e a candidata integral reexecutada.

## Desempenho e decisão de publicação

Benchmark comparativo isolado, Chromium, mesmo dispositivo e perfis vazios, 32 amostras por revisão (não equivale a RAM física ou desempenho de Android real):

| Indicador | R216 | R230 | Variação |
|---|---:|---:|---:|
| HTML portátil (bytes) | 7.081.182 | 7.160.000 | +1,11% |
| p50 | 42,85 ms | 41,81 ms | −2,43% |
| p95 | 78,58 ms | 60,36 ms | −23,19% |

Comparativo histórico (32 amostras cada): R165 6.198.483 bytes, p95 84 ms; R175 6.233.434 bytes, p95 83 ms; R230 p95 65 ms. O limite histórico LOAD-09 exige p95 ≤100 ms E crescimento absoluto ≤10% sobre R165. O tempo passou; o HTML cresceu 15,51% sobre R165 (R216 já excedia o limite). Essa é a única causa técnica de FAIL conhecida na matriz final. Como o gate QA-G10 exige aprovação de todos os automatizáveis, também consta FAIL por essa condição, e o validador registra NO-GO, sem evidências inválidas ou casos ausentes. Não se deve mudar o oráculo para apresentar 100% nem publicar sob esse parecer sem autorização específica para a exceção histórica.

Com 50.000 sessões reais sintéticas gravadas em IndexedDB isolado: 50 alunos/fichas, 50.000 IDs distintos, volume 11.249.803 kg por oráculo independente, restauração idêntica e rollback válido; gravação 5,189 s, leitura 2,810 s, consulta 88 ms, motor 503 ms, exportação 4,204 s, restauração 8,364 s, total 32,674 s. No estresse adicional de 50.000 registros (sessões + PSE, prontidão e ciclos), restauração idêntica, total 12,215 s, cálculo 20,9 ms e isolamento. Tempos observados no ambiente de homologação, não promessas em hardware móvel.

## Limitações reais

- MANUAL no protocolo externo: temporizador com a tela física bloqueada (TRE-21), impressão/compartilhamento físico (PDF-14), instalação PWA em aparelho (PWA-03), navegação/acessibilidade responsiva no aparelho (UX-06). Checklist no JSON de verificação física.
- Sete controles internos requerem ensaio físico/CSV externo. Chromium e toque emulado não são um Android/iOS real. WebKit/Safari não homologado como dispositivo físico. Não houve manipulação dos dados reais do proprietário.
- PSE, prontidão e ACWR são indicadores descritivos; consulte o relatório científico para fórmulas, cobertura, metodologia e limitações.
- A R230 não foi publicada: é possível abrir o HTML portátil para ensaio local com dados fictícios; não importar backup demonstrativo na base real sem selecionar escopo correto. Para PWA, publicar em HTTPS (ou localhost) somente após aprovação; não confundir abertura file:// com instalação PWA.

## Evidências e reprodução

Arquivos entregues em HTML, ZIP fonte/PWA, backup demonstrativo JSON, relatórios PDF reais, diagnóstico JSON, matriz, relatório científico e ZIP de evidências. Caminhos relativos no pacote de evidências ligam cada caso às asserções, recibos brutos e hashes. Compilar com `python3 source/build_r230.py -o output/R230-CANDIDATA.html --pwa-output pwa/index.html` na raiz do pacote fonte (Python 3; navegador Playwright/Chromium para executar testes, conforme scripts). SHA256SUMS.txt relaciona entregáveis. O link de produção acima continua R216, confirmado READY no commit informado.
