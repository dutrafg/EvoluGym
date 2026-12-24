# EvoluGym Professional 2.0 · R215
**Parecer técnico: GO CONDICIONAL para publicação e teste em campo.** Sem P0/P1 reproduzíveis restantes; protocolo automatizável concluído. O validador canônico exige revisão independente; nenhum teste físico foi aprovado por emulação. Main autorizada pelo proprietário em 24/12. Não é homologação definitiva em dispositivo físico.
## Base e alterações
Base oficial R210 c3cec61b619df50c38bb51a5556fd44e6986437e, publicação original conferida; fonte e PWA reconstruídas byte a byte. R211 matriz de pendências; R212 regressões de todos os módulos; R213 busca Configurações corrigida (44px ambos alvos) e X redundante removido; R214 diagnóstico/regressão/estresse; R215 consolidação do HTML/PWA. Sem novo módulo, alteração de fórmulas, identificadores, catálogo ou banco; EvoluForce intocado.
## Evidência
- 309/309 classificados, 305 PASS, 0 FAIL, 4 MANUAL, 0 SKIPPED. 115 subprocessos com recibos íntegros; 111 sucesso e quatro controles negativos detectados (rc2 esperado); 16/16 unitários Node; 14 verificações de sintaxe. 
- Nove módulos e Modo Aluno, 532 IDs de exercícios comprovados na interface e comparados ao catálogo original, busca com/sem acentos. Fluxo integrado de três alunos, dois homônimos, programa ABC 21 exercícios e 26 sessões de histórico em 30 dias; PDFs reais, backup/restauração e isolamento. 60 reaberturas file/HTTP com volume real de 611 kg, 35 reaberturas de rascunho e seis retestes adicionais.
- Diagnósticos rápido 22 PASS; completo 112 PASS/7 MANUAL; auditoria 116 PASS/7 MANUAL. Zero FAIL/WARN. Modos separados, exportações JSON/Markdown e cancelamento testados. 
- 360 layouts em dez larguras, dois temas e orientações, sem controles pequenos/sem identificação/cortes/overflow indevido ou exceções detectados pelo script. 18 auditorias axe sem violações detectadas (não certificação). 7/7 larguras da busca/limpar com 44px.
- Estresse 100/1.000/10.000/50.000 sessões reais sintéticas persistidas, lidas, restauradas; integridade, isolamento e rollback. 50.000: ~32,63s no Chromium nesta execução, não medição de smartphone físico.
- R210→R215 PWA reais na mesma origem isolada: atualização aguardou e bloqueou em duas abas durante atendimento, snapshot único, cache novo ativado somente após conclusão e reabertura offline. 
- 45 PDFs/100 páginas canônicas e sete variantes/20 páginas com sobreposição, conferidos visualmente, sem páginas vazias ou NaN/Infinity. Relatório Gabriel de evolução com três páginas.
- Primeira regressão consolidada marcou NO-GO: seis retestes/artefatos complementares ausentes e fixture de reabertura com série preparatória (volume 0). Corrigida metodologia sem reduzir asserções; todos retestes com séries de trabalho explícitas comprovaram 611 kg e preservação. Primeiro desempenho paralelo p95 106ms, não aprovado; repetição das três builds isoladas p50/p95 R165 44,5/54ms, R175 42/66ms, R215 42/60ms, respeitando limite de 100ms. Preservada primeira medição e todas falhas.
## Limitações
TRE-21 temporizador com tela bloqueada, PDF-14 compartilhamento/gravação nativa, PWA-03 instalação/reabertura Android física e UX-06 teclado/rotação/TalkBack permanecem MANUAL. Sete diagnósticos internos manuais sobrepostos incluem arquivo físico e amostra real externa. Nenhum dado real do proprietário foi usado. Usar backup verificado e testar no aparelho antes de uso definitivo.
## Integridade
HTML portátil SHA256 4968845c309e9b694a309ea8526742b8e3ca6e3c6834b50883c4660fecd2ee6b.
PWA index SHA256 696b8fdbe57537131c37cb37a3eb8189aa322a8b2a170a2b9bbb6a8a1e36411a.
Fonte modular: python source/build_r215.py -o EvoluGym-R215-CANDIDATA.html --pwa-output pwa/index.html. HTML isolado pode ser aberto por arquivo; instalação PWA requer origem HTTPS/localhost. Não iniciar R216.
