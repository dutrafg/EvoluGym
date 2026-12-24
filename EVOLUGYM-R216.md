# EvoluGym Professional 2.0 — R216
## Parecer técnico: GO CONDICIONAL
Candidata aprovada nos testes automatizáveis pertinentes ao escopo. A homologação física permanece MANUAL. Base oficial: R215, commit `3ed891421aef0e8e2e13f2312bf966130cfb24a1`. Referência de recuperação: `recuperacao-r215-pre-r216`.

### Correções e entregas
- Aderência: na R215, pop-up bloqueado gerava apenas HTML; um retorno não nulo de window.open podia sinalizar êxito sem documento. A R216 gera PDF binário pelo aplicativo, com prévia interna, download local, impressão e compartilhamento de arquivo quando suportado. Critério existente preservado: concluídos / (previstos − cancelados − justificadas), pendentes no denominador. Rejeição adicional de datas civis inválidas.
- Alunos: estados Ativo, Inativo e Bloqueado, confirmação antes da mudança, motivo opcional, data da alteração, filtros e histórico preservado. Inativos/bloqueados não aparecem em seleções operacionais; não iniciam sessões nem novos compromissos. Cancelamento manual de compromisso preexistente permanece disponível. Nenhuma exclusão automática.
- Fichas: Compartilhar ficha de treino no perfil e na Prescrição; seleção de uma divisão ou todas, PDF binário offline, cabeçalho profissional com nome/CREF/estabelecimento/logotipo quando cadastrados, paleta, séries, métodos, descanso/cadência, RIR/RPE, orientação e observações com privacidade respeitada. Web Share recebe arquivo PDF quando suportada; fallback download. Prévia HTML e botão Abrir PDF para visualizar o arquivo efetivo.
- Demonstrações: Configurações → Dados demonstrativos → Carregar alunos demonstrativos; confirmação, marcação e IDs próprios. Inclusão idempotente e remoção exclusiva, com trava, validação, diário de recuperação e transações. Nada é carregado automaticamente. Backup demonstrativo exclusivo e validado. A restauração integral substitui dados locais; para acrescentar exemplos sem substituir, usar Carregar alunos demonstrativos.

### Exemplo de 30 dias (25/11/2026 a 24/12/2026)
| Aluno fictício | Frequência | Divisões | Exercícios prescritos | Sessões realizadas | Denominador efetivo | Aderência real | Volume efetivo |
|---|---:|---|---:|---:|---:|---:|---:|
| Gabriel Martins | 3x | ABC | 21 | 13 | 13 | 100% | 102.375,5 kg |
| Mariana Oliveira | 4x | Upper/Lower | 28 | 15 | 17 | 88,2% | 100.041,5 kg |
| Rafael Almeida | 5x | ABCDE | 35 | 19 | 22 | 86,4% | 254.883,8 kg |

56 compromissos, 47 sessões, 84 exercícios prescritos com IDs do catálogo oficial. Os números realizados de Mariana e Rafael são menores que os planejados em razão das faltas simuladas; a taxa é calculada a partir da agenda, não forçada. Todas as fichas são válidas pelo motor, com progressões e variações de carga/repetições, séries preparatórias e efetivas; no avançado, top/back-off, drop set e rest-pause. Os dados não constituem aconselhamento individual real. O carregador usa os 30 dias anteriores à data de utilização; o backup entregue contém o período demonstrado na tabela.

### Evidências
- Build reproduzida byte a byte, sintaxe JavaScript conferida. SHA-256 portátil: `ae20175becd06d3dfec295e6398ab26c83239dd725792da960cd7d8bb49908cf`; PWA: `3c4bc8d0ba7f106029fae69831d63d4c6a804e3d26e2a84c505bac6548c75975`.
- Diagnóstico UI real: rápido 23 PASS; completo 115 PASS e 7 MANUAL (122); auditoria 119 PASS e 7 MANUAL (126). 0 FAIL/WARN/SKIPPED. Foram incluídas verificações distintas para situação operacional, PDF binário de ficha e backup demonstrativo isolado.
- Suite integrada: 32 etapas observadas, zero exceções/erros de console; três alunos carregados offline, repetição sem duplicação, snapshot sintético de controle idêntico antes/depois da remoção, restauração do JSON em contexto separado, reabertura preservada.
- 15 PDFs gerados pelos botões do aplicativo, 35 páginas, zero páginas sem texto ou palavras fora da página; inspeção visual das páginas. Adesão/ficha: downloads binários reais. Evolução/sessão: documentos nativos renderizados pelo mecanismo de impressão do Chromium, três páginas de evolução por aluno. Sem nomes de outros alunos.
- Aderência: 8 downloads reais na UI, período 7/30/90d e aluno individual/consolidado/sem dados, modo offline, impressão invocada. Oráculos 75%, 66,7%, 0% e sem dados. 
- PWA HTTP local: SW real, carregamento dos exemplos e PDF offline, filtro 4 estados, dashboard e seleções de Agenda/Prescrição/Programas, bloqueio do Modo Aluno, reativação e cancelamento manual. Perfil 390px sem overflow; Prescrição 390/768/1366. Web Share simulada por mock com File real, MIME e assinatura; compartilhamento físico MANUAL.
- Identidade profissional testada: logotipo PNG 48×32 incorporado na saída binária, nome/CREF/estabelecimento; regressão de aparência e privacidade, parecer individual sem mistura. 
- Regressões de cadastros, filtros, Agenda desktop/mobile, catálogo, programas, backup integral (inclusive corrompido), execução unilateral, estatística muscular, datas e Modo Aluno aprovadas na candidata de estabilização. PDF/aderência e novas funções reexecutados nos bytes finais acima. Teste de atualização SW com falha 503 sintética: cache anterior preservado, atualização bloqueada durante atendimento ativo, sessão preservada após conclusão e reabertura offline. Não se declara que a matriz histórica R215 de 309 testes foi reexecutada integralmente nesta revisão de escopo delimitado.
- Achados intermediários resolvidos: backup demonstrativo inicialmente rejeitado por configuração vazia; prefixo de DB de teste inválido; formulário com overflow 390px; teste antigo selecionava série preparatória e esperava volume efetivo (reproduzido também na R215). Correções verificadas sem alterar fórmulas.
  
### Pendências reais
MANUAL: instalação e reabertura no Android/iOS físico, diálogo nativo de impressão/salvamento e menu de compartilhamento/WhatsApp, bloqueio de tela/temporizador, teclado virtual/rotação/TalkBack e outros controles físicos/externos já identificados pelo diagnóstico. Não foram usados dados reais nem simuladas evidências físicas. Aprovação condicional para testes em campo; backup antes do uso profissional definitivo.

### Execução
HTML portátil pode ser aberto localmente; instalação PWA e atualizações exigem HTTPS/localhost. Código-fonte modular e licença AGPL/OpenGym preservados; jsPDF MIT incluído. Compilar: `python source/build_r216.py -o EvoluGym-R216-CANDIDATA.html --pwa-output pwa/index.html`. Produção autorizada na main somente após as verificações acima. Commit e deploy devem ser confirmados separadamente.
