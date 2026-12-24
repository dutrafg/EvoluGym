# EvoluGym R230 — matriz dos 309 casos (NO-GO)

HTML: 23301a5c4bc6703cf560a9eb0d75af2137747120af5ea703ecbc5cfc8c4db7c7
PWA: 799d3bb14e8d95867c9d4127d1b30faefdbb5d5f117ab270e1bb76a56c5a47ff
Classificados: 309/309. PASS: 303; FAIL: 2. MANUAL: 4. Demais não homologados.

| ID | Prioridade | Estado | Requisito | Evidência |
|---|---|---|---|---|
| BASE-01 | P0 | PASS | Verificar hash de cada arquivo, integridade ZIP, versão e fonte | canonical/cases/BASE-01.json |
| BASE-02 | P1 | PASS | Abrir HTML limpo e atualizar página várias vezes | canonical/cases/BASE-02.json |
| BASE-03 | P1 | PASS | Abrir os nove módulos e rotas profundas; voltar/avançar | canonical/cases/BASE-03.json |
| BASE-04 | P1 | PASS | Abrir com banco vazio, com dados, com legado importado | canonical/cases/BASE-04.json |
| BASE-05 | P1 | PASS | Inspecionar consola/rede durante boot e fluxos | canonical/cases/BASE-05.json |
| BASE-06 | P1 | PASS | Rebuild a partir da fonte empacotada, comparar HTML/PWA | canonical/cases/BASE-06.json |
| BASE-07 | P2 | PASS | Inventariar botões, rotas, módulos, funções e diagnósticos | canonical/cases/BASE-07.json |
| BASE-08 | P1 | PASS | Abrir configurações e Sobre, comparar versão | canonical/cases/BASE-08.json |
| DASH-01 | P1 | PASS | Abrir sem alunos e sem agenda | canonical/cases/DASH-01.json |
| DASH-02 | P1 | PASS | Cadastrar/arquivar aluno e voltar ao início | canonical/cases/DASH-02.json |
| DASH-03 | P1 | PASS | Criar agenda hoje, concluir/alterar status | canonical/cases/DASH-03.json |
| DASH-04 | P1 | PASS | Definir datas de revisão passada/próxima/futura | canonical/cases/DASH-04.json |
| DASH-05 | P1 | PASS | Gerar sessões e feedbacks em períodos diferentes | canonical/cases/DASH-05.json |
| DASH-06 | P1 | PASS | Usar Nova ficha, Alunos, Iniciar treino, Agenda, demais atalhos existentes | canonical/cases/DASH-06.json |
| DASH-07 | P2 | PASS | Alterar perfil de módulos e preferências do dashboard existentes | canonical/cases/DASH-07.json |
| DASH-08 | P2 | PASS | Comparar desktop/mobile, com zero e muitos registros | canonical/cases/DASH-08.json |
| STU-01 | P0 | PASS | Cadastrar aluno com nome obrigatório apenas | canonical/cases/STU-01.json |
| STU-02 | P1 | PASS | Cadastrar todos os campos suportados (inventariar os 17 da R162) | canonical/cases/STU-02.json |
| STU-03 | P1 | PASS | Data de nascimento futura, impossível e válida; aniversário nas fronteiras | canonical/cases/STU-03.json |
| STU-04 | P1 | PASS | Peso/altura vazios, decimais vírgula/ponto, zero, negativos e limites | canonical/cases/STU-04.json |
| STU-05 | P0 | PASS | Criar dois homônimos, alterar nome de um | canonical/cases/STU-05.json |
| STU-06 | P0 | PASS | Editar aluno, salvar e recarregar | canonical/cases/STU-06.json |
| STU-07 | P1 | PASS | Atualizar peso em duas datas; editar registro se suportado | canonical/cases/STU-07.json |
| STU-08 | P1 | PASS | Cancelar cadastro/edição com e sem alterações | canonical/cases/STU-08.json |
| STU-09 | P1 | PASS | Busca, acentos, filtros ativo/arquivado/revisão e ordenação | canonical/cases/STU-09.json |
| STU-10 | P0 | PASS | Arquivar/restaurar aluno com agenda, fichas e sessões | canonical/cases/STU-10.json |
| STU-11 | P0 | PASS | Excluir definitivamente apenas se suportado, com confirmação; recriar homônimo | canonical/cases/STU-11.json |
| STU-12 | P0 | PASS | Abrir perfil de A e B alternadamente, inclusive por link direto | canonical/cases/STU-12.json |
| STU-13 | P1 | PASS | ID inexistente/malformado em rota | canonical/cases/STU-13.json |
| STU-14 | P0 | PASS | Cliques duplos em salvar, aba concorrente e falha de armazenamento | canonical/cases/STU-14.json |
| PERF-01 | P1 | PASS | Abrir perfil e todas as seções principais/subseções | canonical/cases/PERF-01.json |
| PERF-02 | P1 | PASS | Visão geral e dados pessoais, editar informações | canonical/cases/PERF-02.json |
| PERF-03 | P0 | PASS | Fichas/versões/programas/ciclos; escolher ficha específica | canonical/cases/PERF-03.json |
| PERF-04 | P1 | PASS | Agenda, histórico, feedback e check-in no perfil | canonical/cases/PERF-04.json |
| PERF-05 | P1 | PASS | Estatísticas, evolução, PDFs e troca de período | canonical/cases/PERF-05.json |
| PERF-06 | P0 | PASS | Entrar no modo aluno, navegar, tentar abrir registros de outro ID | canonical/cases/PERF-06.json |
| PERF-07 | P1 | PASS | Voltar, trocar seção, abrir ficha e retornar | canonical/cases/PERF-07.json |
| CAT-01 | P0 | PASS | Inventariar IDs da base, complementos e personalizados | canonical/cases/CAT-01.json |
| CAT-02 | P0 | PASS | Biblioteca sem filtro: percorrer páginas/rolagem até fim, coletar IDs | canonical/cases/CAT-02.json |
| CAT-03 | P0 | PASS | Prescrição (Biblioteca rápida): repetir varredura pela UI | canonical/cases/CAT-03.json |
| CAT-04 | P0 | PASS | Editor de Programas: repetir varredura pela UI | canonical/cases/CAT-04.json |
| CAT-05 | P1 | PASS | Pesquisar tríceps e triceps nos três seletores | canonical/cases/CAT-05.json |
| CAT-06 | P1 | PASS | Filtrar Tríceps primário; distinguir secundário | canonical/cases/CAT-06.json |
| CAT-07 | P1 | PASS | Pesquisar nomes exatos da primeira, intermediária e última página | canonical/cases/CAT-07.json |
| CAT-08 | P1 | PASS | Buscar pulley, corda, testa, francês, variações e termos combinados | canonical/cases/CAT-08.json |
| CAT-09 | P1 | PASS | Todos os grupos musculares, equipamentos e categorias/padrões existentes | canonical/cases/CAT-09.json |
| CAT-10 | P1 | PASS | Limpar filtros, pesquisa sem resultados, espaços e caixa | canonical/cases/CAT-10.json |
| CAT-11 | P1 | PASS | Favoritar/desfavoritar, filtrar favoritos e recarregar | canonical/cases/CAT-11.json |
| CAT-12 | P0 | PASS | Criar personalizado com dados válidos, nome homônimo e sinônimos | canonical/cases/CAT-12.json |
| CAT-13 | P1 | PASS | Editar/arquivar/remover personalizado conforme recursos existentes | canonical/cases/CAT-13.json |
| CAT-14 | P1 | PASS | Abrir detalhes, músculos primário/secundário, execução, orientação, erros e mídia existentes | canonical/cases/CAT-14.json |
| CAT-15 | P1 | PASS | Filtrar por equipamentos disponíveis, editar cadastro/preferência se existente | canonical/cases/CAT-15.json |
| CAT-16 | P0 | PASS | Selecionar múltiplos exercícios com nomes semelhantes, adicionar/desmarcar | canonical/cases/CAT-16.json |
| CAT-17 | P1 | PASS | Selecionar cardio/unilateral/assistido no catálogo | canonical/cases/CAT-17.json |
| CAT-18 | P1 | PASS | Backup/importação de favoritos, personalizados e mídias | canonical/cases/CAT-18.json |
| CAT-19 | P2 | PASS | 532+ registros, scroll, busca rápida alternada, touch e teclado | canonical/cases/CAT-19.json |
| CAT-20 | P0 | PASS | Simular seletor defeituoso com lista de 14 ou truncamento inacessível em cópia | canonical/cases/CAT-20.json |
| FIC-01 | P0 | PASS | Criar ficha diretamente para aluno A, nome e datas, 21 ocorrências ABC | canonical/cases/FIC-01.json |
| FIC-02 | P1 | PASS | Criar pela rota contextual do perfil | canonical/cases/FIC-02.json |
| FIC-03 | P1 | PASS | Acrescentar, renomear, reordenar/duplicar/remover dias A/B/C/D | canonical/cases/FIC-03.json |
| FIC-04 | P1 | PASS | Adicionar, remover, reordenar, duplicar/substituir exercícios | canonical/cases/FIC-04.json |
| FIC-05 | P1 | PASS | Editar reps, carga, descanso, RIR/RPE, cadência, notas e duração | canonical/cases/FIC-05.json |
| FIC-06 | P1 | PASS | Testar tipos de séries: trabalho, aquecimento, preparatória, top set, back-off e demais existentes | canonical/cases/FIC-06.json |
| FIC-07 | P1 | PASS | Testar todos os métodos suportados: tradicional, pirâmides, drop, rest-pause, cluster, bi/tri-set, superset, circuito, isometria | canonical/cases/FIC-07.json |
| FIC-08 | P1 | PASS | Usar descanso em lote, copiar séries, presets e desfazer | canonical/cases/FIC-08.json |
| FIC-09 | P1 | PASS | Inserir cardio, isometria, unilateral E/D e assistido | canonical/cases/FIC-09.json |
| FIC-10 | P1 | PASS | Inserir entradas inválidas, ficha sem dia/exercício, datas incoerentes | canonical/cases/FIC-10.json |
| FIC-11 | P0 | PASS | Salvar e reabrir ficha; conferir versão, dias, todos os IDs e valores | canonical/cases/FIC-11.json |
| FIC-12 | P0 | PASS | Salvar nova versão, editar e comparar com anterior | canonical/cases/FIC-12.json |
| FIC-13 | P1 | PASS | Criar ficha nova, cancelar sem editar | canonical/cases/FIC-13.json |
| FIC-14 | P1 | PASS | Editar ficha nova, cancelar e descartar | canonical/cases/FIC-14.json |
| FIC-15 | P0 | PASS | Editar ficha persistida, cancelar | canonical/cases/FIC-15.json |
| FIC-16 | P1 | PASS | Recarregar durante edição; recuperar e descartar rascunho | canonical/cases/FIC-16.json |
| FIC-17 | P0 | PASS | Trocar aluno enquanto ficha tem alterações | canonical/cases/FIC-17.json |
| FIC-18 | P0 | PASS | Criar sem aluno, tentar vincular se fluxo permitido; verificar validação | canonical/cases/FIC-18.json |
| FIC-19 | P0 | PASS | Salvar duas vezes rapidamente e simular falha de gravação | canonical/cases/FIC-19.json |
| FIC-20 | P1 | PASS | Gerar PDF ficha a partir de ficha e perfil | canonical/cases/FIC-20.json |
| FIC-21 | P1 | PASS | Conferir resumo força/cardio/músculos/tempo calculado | canonical/cases/FIC-21.json |
| FIC-22 | P2 | PASS | Construir ficha no smartphone, abrir teclado, navegar catálogo e salvar/cancelar | canonical/cases/FIC-22.json |
| PROG-01 | P1 | PASS | Abrir sete modelos base (ABC, ABCD, ABCDE, Full Body, PPL, Upper/Lower, Upper/Lower/Arms) | canonical/cases/PROG-01.json |
| PROG-02 | P1 | PASS | Criar programa personalizado, divisão ABC, nome, frequência e duração | canonical/cases/PROG-02.json |
| PROG-03 | P1 | PASS | Editar divisão: adicionar D, renomear, ordenar, remover D; tentar apagar último dia | canonical/cases/PROG-03.json |
| PROG-04 | P0 | PASS | Adicionar exercício fora dos 18, editar cardio/unilateral, salvar e reabrir | canonical/cases/PROG-04.json |
| PROG-05 | P1 | PASS | Editar exercícios, séries, cargas, descanso, método e observações | canonical/cases/PROG-05.json |
| PROG-06 | P1 | PASS | Cancelar edição com e sem alterações, confirmar descarte | canonical/cases/PROG-06.json |
| PROG-07 | P1 | PASS | Duplicar, arquivar/restaurar programa, pesquisar e filtrar | canonical/cases/PROG-07.json |
| PROG-08 | P0 | PASS | Aplicar programa ao aluno A pelo botão e confirmação | canonical/cases/PROG-08.json |
| PROG-09 | P0 | PASS | Aplicar a B homônimo; alterar modelo depois | canonical/cases/PROG-09.json |
| PROG-10 | P0 | PASS | Aplicar nova ficha vigente a aluno com ficha anterior | canonical/cases/PROG-10.json |
| PROG-11 | P0 | PASS | Simular falha durante desativação/gravação e clique duplo | canonical/cases/PROG-11.json |
| PROG-12 | P0 | PASS | Tentar aplicar programa vazio, inválido ou aluno inexistente | canonical/cases/PROG-12.json |
| PROG-13 | P1 | PASS | Restaurar modelo original, se disponível | canonical/cases/PROG-13.json |
| PROG-14 | P1 | PASS | Criar/editar ciclo, fase, semanas, progressão e sugestão | canonical/cases/PROG-14.json |
| PROG-15 | P1 | PASS | Comparar ciclos, trocar datas/fases e arquivar conforme recursos existentes | canonical/cases/PROG-15.json |
| PROG-16 | P1 | PASS | Usar programas no mobile, editar divisão e aplicar | canonical/cases/PROG-16.json |
| TRE-01 | P0 | PASS | Selecionar aluno e ficha aplicada, iniciar A/B/C separadamente | canonical/cases/TRE-01.json |
| TRE-02 | P0 | PASS | Iniciar B primeiro e alternar dias/fichas com sessão ativa | canonical/cases/TRE-02.json |
| TRE-03 | P1 | PASS | Marcar/desmarcar série, autoavanço, modos foco/lista | canonical/cases/TRE-03.json |
| TRE-04 | P1 | PASS | Editar carga/reps/RIR/RPE durante treino | canonical/cases/TRE-04.json |
| TRE-05 | P1 | PASS | Pré-preencher última carga/rep e editar manualmente | canonical/cases/TRE-05.json |
| TRE-06 | P1 | PASS | Desfazer ação, editar/duplicar séries quando suportado | canonical/cases/TRE-06.json |
| TRE-07 | P1 | PASS | Substituir exercício de forma equivalente, cancelar substituição | canonical/cases/TRE-07.json |
| TRE-08 | P1 | PASS | Métodos avançados e supersets/cluster/rest-pause | canonical/cases/TRE-08.json |
| TRE-09 | P1 | PASS | Unilateral, isometria, peso corporal, assistência, carga inicial zero | canonical/cases/TRE-09.json |
| TRE-10 | P1 | PASS | Executar cardio com tempo/distância/velocidade | canonical/cases/TRE-10.json |
| TRE-11 | P1 | PASS | Cronômetro de descanso iniciar, pausar, ajustar ±, retomar, zerar | canonical/cases/TRE-11.json |
| TRE-12 | P1 | PASS | Cronômetro execução iniciar, pausar/zerar e recarregar | canonical/cases/TRE-12.json |
| TRE-13 | P1 | PASS | Calculadora de anilhas 60kg com barra 20kg; lb, anilhas disponíveis e impossível | canonical/cases/TRE-13.json |
| TRE-14 | P0 | PASS | Fechar/reabrir durante sessão incompleta, inclusive offline | canonical/cases/TRE-14.json |
| TRE-15 | P0 | PASS | Concluir treino por clique, duplo clique e reload | canonical/cases/TRE-15.json |
| TRE-16 | P1 | PASS | Cancelar/descartar sessão ou finalizar incompleta conforme regra | canonical/cases/TRE-16.json |
| TRE-17 | P0 | PASS | Editar ficha/programa após sessão concluída | canonical/cases/TRE-17.json |
| TRE-18 | P1 | PASS | Alterar sessão passada se edição histórica disponível | canonical/cases/TRE-18.json |
| TRE-19 | P1 | PASS | Progressão linear, dupla, Greyskull/RIR e outros modelos efetivamente existentes | canonical/cases/TRE-19.json |
| TRE-20 | P0 | PASS | Aplicar/recusar sugestão de atualização da ficha | canonical/cases/TRE-20.json |
| TRE-21 | P1 | MANUAL | Treinar em offline, background/reabertura e bloquear tela em aparelho físico | canonical/cases/TRE-21.json |
| TRE-22 | P1 | PASS | Navegar no modo aluno, finalizar e voltar ao perfil | canonical/cases/TRE-22.json |
| TRE-23 | P0 | PASS | Simular quota ou falha ao concluir | canonical/cases/TRE-23.json |
| AGE-01 | P1 | PASS | Criar compromisso único para A, editar data/hora se suportado | canonical/cases/AGE-01.json |
| AGE-02 | P1 | PASS | Criar recorrência semanal, atravessar mês/ano | canonical/cases/AGE-02.json |
| AGE-03 | P1 | PASS | Alternar Dia/Semana/Mês/Lista e navegar datas | canonical/cases/AGE-03.json |
| AGE-04 | P1 | PASS | Filtrar aluno e período, testar homônimos | canonical/cases/AGE-04.json |
| AGE-05 | P1 | PASS | Concluir, faltar, justificar, cancelar e reagendar conforme ações existentes | canonical/cases/AGE-05.json |
| AGE-06 | P0 | PASS | Executar treino que corresponde à agenda, verificar vínculo | canonical/cases/AGE-06.json |
| AGE-07 | P1 | PASS | Fixture 10 eventos de controle | canonical/cases/AGE-07.json |
| AGE-08 | P1 | PASS | Eventos fora do intervalo, futuros, duplicados, sem data e limites | canonical/cases/AGE-08.json |
| AGE-09 | P1 | PASS | Aderência sem denominador efetivo | canonical/cases/AGE-09.json |
| AGE-10 | P1 | PASS | Registrar feedback pós-treino com esforço, dificuldade, satisfação, desconforto e observações suportados | canonical/cases/AGE-10.json |
| AGE-11 | P1 | PASS | Registrar check-in, recuperação, disposição, aderência subjetiva e preferências | canonical/cases/AGE-11.json |
| AGE-12 | P1 | PASS | Editar/excluir feedback/compromisso quando suportado; recarregar | canonical/cases/AGE-12.json |
| AGE-13 | P1 | PASS | Comparar Agenda, Dashboard, Perfil, Evolução e PDF Aderência | canonical/cases/AGE-13.json |
| AGE-14 | P2 | PASS | Agendar no mobile, abrir calendário e teclado, cancelar | canonical/cases/AGE-14.json |
| EVO-01 | P1 | PASS | Selecionar A, B e todos, períodos 7/30/90/180/365 e personalizado se suportado | canonical/cases/EVO-01.json |
| EVO-02 | P0 | PASS | Comparar prescrito e realizado com fixture de controle | canonical/cases/EVO-02.json |
| EVO-03 | P1 | PASS | Carga por exercício/semanas, 30 dias e semana parcial | canonical/cases/EVO-03.json |
| EVO-04 | P1 | PASS | Ver recordes, séries, reps, carga, frequência e evolução temporal | canonical/cases/EVO-04.json |
| EVO-05 | P1 | PASS | Fórmulas 1RM Epley, Brzycki, Lombardi no oráculo | canonical/cases/EVO-05.json |
| EVO-06 | P1 | PASS | Cadência/TUT e descanso | canonical/cases/EVO-06.json |
| EVO-07 | P1 | PASS | Distribuição muscular, principais/secundários, dez grupos de relatório | canonical/cases/EVO-07.json |
| EVO-08 | P1 | PASS | Cardio, distância, duração e velocidade | canonical/cases/EVO-08.json |
| EVO-09 | P1 | PASS | Unilateral, peso corporal, assistência, carga zero | canonical/cases/EVO-09.json |
| EVO-10 | P1 | PASS | Comparar ciclos e períodos com datasets diferentes | canonical/cases/EVO-10.json |
| EVO-11 | P1 | PASS | Esforço/fadiga/recuperação, metas, consistência e mapas quando disponíveis | canonical/cases/EVO-11.json |
| EVO-12 | P1 | PASS | Alterar data/estado de sessão e alternar períodos | canonical/cases/EVO-12.json |
| EVO-13 | P1 | PASS | Sem dados, período vazio, único ponto, valor extremo e dados incompletos | canonical/cases/EVO-13.json |
| EVO-14 | P0 | PASS | Mesmo nome, histórico diferente, exportação de A | canonical/cases/EVO-14.json |
| EVO-15 | P1 | PASS | Trocar kg/lb, km/mi e fórmula de 1RM | canonical/cases/EVO-15.json |
| EVO-16 | P1 | PASS | Comparar módulo global e perfil com mesmo aluno/período | canonical/cases/EVO-16.json |
| PDF-01 | P1 | PASS | Clicar PDF Aderência na tela Evolução | canonical/cases/PDF-01.json |
| PDF-02 | P1 | PASS | Aderência 7/30/90 dias, A e todos, 75% do oráculo | canonical/cases/PDF-02.json |
| PDF-03 | P1 | PASS | Bloquear popup, testar fallback offline e sem dados | canonical/cases/PDF-03.json |
| PDF-04 | P1 | PASS | Clicar PDF Evolução no perfil e tela global | canonical/cases/PDF-04.json |
| PDF-05 | P1 | PASS | Gerar PDF Gabriel 30 dias | canonical/cases/PDF-05.json |
| PDF-06 | P1 | PASS | Comparar PDF com oráculos e tela, inclusive semana parcial | canonical/cases/PDF-06.json |
| PDF-07 | P1 | PASS | Gerar PDF de ficha ABC com 21 exercícios | canonical/cases/PDF-07.json |
| PDF-08 | P1 | PASS | Gerar PDF sessão executada | canonical/cases/PDF-08.json |
| PDF-09 | P1 | PASS | Gerar PDF de distribuição muscular, ciclos/comparação e outros modelos existentes | canonical/cases/PDF-09.json |
| PDF-10 | P1 | PASS | Configurar nome profissional, CREF, estabelecimento, logo, parecer e privacidade | canonical/cases/PDF-10.json |
| PDF-11 | P0 | PASS | Parecer de A, trocar B; texto HTML malicioso/acentos | canonical/cases/PDF-11.json |
| PDF-12 | P1 | PASS | Renderizar variações: sem dados, longo, bilateral, cardio, assistência e unidades | canonical/cases/PDF-12.json |
| PDF-13 | P1 | PASS | Imprimir A4 e gerar arquivo com leitor PDF | canonical/cases/PDF-13.json |
| PDF-14 | P1 | MANUAL | Executar em Android/PWA e offline | canonical/cases/PDF-14.json |
| PDF-15 | P1 | PASS | Inspecionar todos os PDFs renderizados página a página | canonical/cases/PDF-15.json |
| CFG-01 | P1 | PASS | Abrir Ajustes, navegar categorias e subpáginas | canonical/cases/CFG-01.json |
| CFG-02 | P1 | PASS | Alterar nome profissional/CREF/estabelecimento e preferências | canonical/cases/CFG-02.json |
| CFG-03 | P1 | PASS | Mudar claro/escuro e aparência existente | canonical/cases/CFG-03.json |
| CFG-04 | P1 | PASS | Trocar kg/lb e voltar várias vezes; km/mi | canonical/cases/CFG-04.json |
| CFG-05 | P1 | PASS | Alterar fórmulas 1RM, período, padrões séries/reps/descanso | canonical/cases/CFG-05.json |
| CFG-06 | P1 | PASS | Ajustar timer, som/vibração, anilhas e demais parâmetros existentes | canonical/cases/CFG-06.json |
| CFG-07 | P1 | PASS | Alternar Essential, Professional e personalizado | canonical/cases/CFG-07.json |
| CFG-08 | P1 | PASS | Ocultar/restaurar módulo, alterar sidebar e recarregar | canonical/cases/CFG-08.json |
| CFG-09 | P1 | PASS | Mudar privacidade/parecer/logo e abrir PDF | canonical/cases/CFG-09.json |
| CFG-10 | P1 | PASS | Restaurar padrões quando disponível, cancelar confirmação | canonical/cases/CFG-10.json |
| CFG-11 | P1 | PASS | Acessar Diagnóstico/Sobre e exportar logs | canonical/cases/CFG-11.json |
| CFG-12 | P2 | PASS | Testar Ajustes em ambas aparências e mobile | canonical/cases/CFG-12.json |
| DB-01 | P0 | PASS | Inspecionar todas as stores do núcleo e Pro, schema, índices e representações duplicadas | canonical/cases/DB-01.json |
| DB-02 | P0 | PASS | Criar aluno/ficha/programa/agenda/sessão/feedback/personalizado, fechar e reabrir | canonical/cases/DB-02.json |
| DB-03 | P0 | PASS | Testar duas abas editando mesma ficha/aluno | canonical/cases/DB-03.json |
| DB-04 | P0 | PASS | Injetar falha no meio de gravação e quota cheia | canonical/cases/DB-04.json |
| DB-05 | P0 | PASS | Migrar dados R165/R175 a partir de cópia compatível | canonical/cases/DB-05.json |
| DB-06 | P0 | PASS | Abrir armazenamento inválido/corrompido em contexto isolado | canonical/cases/DB-06.json |
| DB-07 | P0 | PASS | Verificar IDs únicos em grande volume, homônimos e atualização | canonical/cases/DB-07.json |
| BKP-01 | P0 | PASS | Exportar backup completo pelo botão | canonical/cases/BKP-01.json |
| BKP-02 | P0 | PASS | Restaurar backup em base vazia | canonical/cases/BKP-02.json |
| BKP-03 | P0 | PASS | Export→restaurar→export→comparar | canonical/cases/BKP-03.json |
| BKP-04 | P0 | PASS | Backup adulterado, hash ausente, JSON truncado, schema incompatível | canonical/cases/BKP-04.json |
| BKP-05 | P0 | PASS | Backup com store ausente versus store vazia | canonical/cases/BKP-05.json |
| BKP-06 | P0 | PASS | Restaurar em base populada, conflito por ID, homônimos | canonical/cases/BKP-06.json |
| BKP-07 | P0 | PASS | Cancelar restauração e simular interrupção/erro no meio | canonical/cases/BKP-07.json |
| BKP-08 | P1 | PASS | Backup automático/manual, histórico e retenção conforme recursos existentes | canonical/cases/BKP-08.json |
| BKP-09 | P0 | PASS | Restaurar mídia, personalizados, favoritos e rascunho/sessão conforme contrato | canonical/cases/BKP-09.json |
| IMP-01 | P1 | PASS | Importar JSON e CSV oficiais suportados, amostra válida realista | canonical/cases/IMP-01.json |
| IMP-02 | P1 | PASS | Formatos Strong/Hevy/FitNotes/OpenGym efetivamente suportados | canonical/cases/IMP-02.json |
| IMP-03 | P0 | PASS | Importar o mesmo arquivo novamente, conflitos e dois alunos homônimos | canonical/cases/IMP-03.json |
| IMP-04 | P1 | PASS | Importar arquivo inválido, colunas ausentes, tamanho/encoding/datas problemáticas | canonical/cases/IMP-04.json |
| IMP-05 | P0 | PASS | Cancelar prévia e forçar falha durante importação | canonical/cases/IMP-05.json |
| IMP-06 | P1 | PASS | Exportar e reimportar tipos e unidades diferentes | canonical/cases/IMP-06.json |
| UX-01 | P1 | PASS | Barra inferior em smartphone e gaveta Mais | canonical/cases/UX-01.json |
| UX-02 | P1 | PASS | Abrir subrota de perfil/ficha, voltar, deep link e rota inválida | canonical/cases/UX-02.json |
| UX-03 | P1 | PASS | Percorrer nove módulos e quatro seções do perfil | canonical/cases/UX-03.json |
| UX-04 | P1 | PASS | Verificar matriz 162 combinações mínimas | canonical/cases/UX-04.json |
| UX-05 | P1 | PASS | Abrir modal de aluno, programa, catálogo, cancelamento, PDF e backup | canonical/cases/UX-05.json |
| UX-06 | P1 | MANUAL | Teclado virtual, safe-area, rotação e barras do navegador no aparelho | canonical/cases/UX-06.json |
| UX-07 | P2 | PASS | Desktop 1366/1920/2560, sidebar expandida/recolhida e tablet | canonical/cases/UX-07.json |
| UX-08 | P1 | PASS | Zoom 200%, escala de fonte, contraste claro/escuro e foco visível | canonical/cases/UX-08.json |
| UX-09 | P1 | PASS | Navegar somente por teclado/Tab/Shift+Tab/Enter/Escape | canonical/cases/UX-09.json |
| UX-10 | P1 | PASS | Labels, ARIA, leitor de tela e estados de erro | canonical/cases/UX-10.json |
| UX-11 | P2 | PASS | Alvos de toque, espaçamento, ícones, ação principal, textos repetidos | canonical/cases/UX-11.json |
| UX-12 | P1 | PASS | Capturar páginas vazias e preenchidas, scroll até última ação | canonical/cases/UX-12.json |
| UX-13 | P1 | PASS | Aula ativa: barra inferior e ferramentas, retorno sem perder sessão | canonical/cases/UX-13.json |
| UX-14 | P2 | PASS | Comparar oito capturas R165 e versão candidata | canonical/cases/UX-14.json |
| PWA-01 | P1 | PASS | Abrir HTML portátil sem rede e executar fluxo de aluno/ficha/treino | canonical/cases/PWA-01.json |
| PWA-02 | P1 | PASS | Manifest, ícones, start_url, escopo, SW em HTTPS | canonical/cases/PWA-02.json |
| PWA-03 | P1 | MANUAL | Instalar PWA real, fechar e abrir offline após cache | canonical/cases/PWA-03.json |
| PWA-04 | P0 | PASS | Atualizar SW/build com sessão/rascunho persistido | canonical/cases/PWA-04.json |
| PWA-05 | P1 | PASS | Alternar conexão e recuperar falha durante cache/atualização | canonical/cases/PWA-05.json |
| SEC-01 | P0 | PASS | Inserir textos maliciosos em nomes/notas/parecer/importações (inertes no ambiente de teste) | canonical/cases/SEC-01.json |
| SEC-02 | P1 | PASS | Mídia/URL inválida, arquivo inesperado, campos gigantes | canonical/cases/SEC-02.json |
| SEC-03 | P0 | PASS | Auditoria de privacidade e acesso a dados por aluno/rota | canonical/cases/SEC-03.json |
| SEC-04 | P1 | PASS | Auditar dependências, permissões, requests externos e exposição de QA | canonical/cases/SEC-04.json |
| DIA-01 | P1 | PASS | Abrir diagnóstico e executar modos disponíveis | canonical/cases/DIA-01.json |
| DIA-02 | P1 | PASS | Exportar JSON e logs pelo botão | canonical/cases/DIA-02.json |
| DIA-03 | P1 | PASS | Injetar falha controlada em contexto de teste | canonical/cases/DIA-03.json |
| DIA-04 | P1 | PASS | Comparar os 105 checks R165 com 24 Pro R175 e posteriores | canonical/cases/DIA-04.json |
| DIA-05 | P0 | PASS | Falha durante diagnóstico, confirmar isolamento antes/depois | canonical/cases/DIA-05.json |
| ENG-01 | P1 | PASS | Verificar sintaxe JS, dependências, eventos, promises, timers e erros | canonical/cases/ENG-01.json |
| ENG-02 | P1 | PASS | Inspecionar CSS duplicado, estilos conflitantes, código morto e legado | canonical/cases/ENG-02.json |
| ENG-03 | P1 | PASS | Verificar licença/créditos, fonte/base, build e README | canonical/cases/ENG-03.json |
| ENG-04 | P1 | PASS | Comparar executável avulso, ZIP e PWA | canonical/cases/ENG-04.json |
| LOAD-01 | P1 | PASS | 100 alunos/100 sessões e catálogo completo, medir boot/CRUD/busca | canonical/cases/LOAD-01.json |
| LOAD-02 | P1 | PASS | 1.000 alunos/sessões sintéticos em banco descartável | canonical/cases/LOAD-02.json |
| LOAD-03 | P1 | PASS | 10.000 registros/sessões em IndexedDB real | canonical/cases/LOAD-03.json |
| LOAD-04 | P2 | PASS | 50.000 registros quando ambiente permitir | canonical/cases/LOAD-04.json |
| LOAD-05 | P1 | PASS | 100 buscas variadas incluindo catálogo completo e personalizados | canonical/cases/LOAD-05.json |
| LOAD-06 | P1 | PASS | 100 trocas de rota/aluno, timers e modal repetido | canonical/cases/LOAD-06.json |
| LOAD-07 | P1 | PASS | Backup/restore/importar dataset de 100/1k/10k | canonical/cases/LOAD-07.json |
| LOAD-08 | P1 | PASS | Métricas e PDF com histórico extenso | canonical/cases/LOAD-08.json |
| LOAD-09 | P1 | FAIL | Comparar R165/R175/candidata no mesmo ambiente e fixture | canonical/cases/LOAD-09.json |
| LOAD-10 | P1 | PASS | Stress simultâneo de consulta e edição, perda temporária de storage | canonical/cases/LOAD-10.json |
| E2E-01 | P0 | PASS | Início → Alunos → criar Gabriel A → Perfil → criar ficha ABC 7 exercícios/dia → catálogo completo → salvar → retornar | canonical/cases/E2E-01.json |
| E2E-02 | P0 | PASS | Programas → criar/editar ABC → adicionar exercício fora dos primeiros 18/30 → salvar → reabrir → aplicar a A → confirmar → abrir perfil | canonical/cases/E2E-02.json |
| E2E-03 | P0 | PASS | Aplicar o mesmo programa a B homônimo → editar original → editar ficha A → reabrir B | canonical/cases/E2E-03.json |
| E2E-04 | P0 | PASS | A: agenda → executar treino A/B/C em dias diferentes → registrar séries e concluir → feedback → histórico/evolução | canonical/cases/E2E-04.json |
| E2E-05 | P0 | PASS | Treino ativo → fechar e abrir offline → retomar → concluir → reload | canonical/cases/E2E-05.json |
| E2E-06 | P1 | PASS | Ficha nova e existente → editar → cancelar → retornar → reload | canonical/cases/E2E-06.json |
| E2E-07 | P1 | PASS | Criar personalizado → favoritar → buscar em Fichas/Programas → usar → executar → backup/restore | canonical/cases/E2E-07.json |
| E2E-08 | P1 | PASS | Agenda com fixture de controle → Evolução → PDF Aderência → salvar PDF → abrir e conferir | canonical/cases/E2E-08.json |
| E2E-09 | P1 | PASS | Gabriel histórico 30 dias → Evolução → PDF evolução e PDF ficha → comparar com oráculo | canonical/cases/E2E-09.json |
| E2E-10 | P0 | PASS | Backup integral de A/B → restaurar em novo contexto → navegar todos os módulos | canonical/cases/E2E-10.json |
| E2E-11 | P0 | PASS | Aplicar programa com ficha anterior → falha injetada → recuperar | canonical/cases/E2E-11.json |
| E2E-12 | P0 | PASS | Trocar aluno em edição/sessão, usar voltar e deep link | canonical/cases/E2E-12.json |
| E2E-13 | P1 | PASS | Ajustes unidades/tema → ficha/treino/evolução/PDF → reload | canonical/cases/E2E-13.json |
| E2E-14 | P1 | PASS | Importação compatível → conferir prévia → confirmar → executar/visualizar/importar novamente | canonical/cases/E2E-14.json |
| E2E-15 | P1 | PASS | Repetir E2E-01/02/04/06/08 em 390×844, toque real quando possível | canonical/cases/E2E-15.json |
| MA001 | P0 | PASS | Iniciar pelo Dashboard; aluno e compromisso corretos | canonical/cases/MA001.json |
| MA002 | P0 | PASS | Iniciar pelo perfil; aluno correto | canonical/cases/MA002.json |
| MA003 | P0 | PASS | Iniciar pela Agenda; vínculo ao compromisso correto | canonical/cases/MA003.json |
| MA004 | P0 | PASS | Iniciar por Treinamento; mesmo motor | canonical/cases/MA004.json |
| MA005 | P0 | PASS | Alternar dois alunos homônimos; isolamento por ID | canonical/cases/MA005.json |
| MA006 | P0 | PASS | Carregar ficha vigente, não arquivada | canonical/cases/MA006.json |
| MA007 | P1 | PASS | Selecionar A/B/C; exercícios e séries correspondentes | canonical/cases/MA007.json |
| MA008 | P1 | PASS | Aluno sem ficha; orientação e bloqueio seguro | canonical/cases/MA008.json |
| MA009 | P1 | PASS | Registrar carga; persistir valor e unidade | canonical/cases/MA009.json |
| MA010 | P1 | PASS | Registrar repetições; validar limites e persistência | canonical/cases/MA010.json |
| MA011 | P1 | PASS | Registrar RIR/RPE; manter valores válidos | canonical/cases/MA011.json |
| MA012 | P1 | PASS | Registrar lados independentes; recuperar cargas distintas | canonical/cases/MA012.json |
| MA013 | P1 | PASS | Temporizador; pausa, retomada e alerta conforme configuração | canonical/cases/MA013.json |
| MA014 | P1 | PASS | Cronômetro; duração consistente após suspensão | canonical/cases/MA014.json |
| MA015 | P1 | PASS | Anilhas; cálculo e unidades corretos | canonical/cases/MA015.json |
| MA016 | P1 | PASS | Substituir exercício; catálogo completo e histórico preservado | canonical/cases/MA016.json |
| MA017 | P1 | PASS | Executar métodos existentes; séries e métricas corretas | canonical/cases/MA017.json |
| MA018 | P1 | PASS | Desfazer; restaurar estado anterior | canonical/cases/MA018.json |
| MA019 | P1 | PASS | Pausar e retomar; preservar dados | canonical/cases/MA019.json |
| MA020 | P1 | PASS | Cancelar com confirmação; não contabilizar conclusão | canonical/cases/MA020.json |
| MA021 | P0 | PASS | Concluir; resumo e persistência corretos | canonical/cases/MA021.json |
| MA022 | P0 | PASS | Duplo clique/reenvio; nenhuma duplicidade | canonical/cases/MA022.json |
| MA023 | P0 | PASS | Fechar/reabrir durante sessão; recuperação real | canonical/cases/MA023.json |
| MA024 | P1 | PASS | Executar offline; dados persistem | canonical/cases/MA024.json |
| MA025 | P0 | PASS | Histórico; aluno, ficha, séries e datas corretos | canonical/cases/MA025.json |
| MA026 | P0 | PASS | Agenda/aderência; atualizar apenas compromisso associado | canonical/cases/MA026.json |
| MA027 | P1 | PASS | Evolução/estatísticas; reconciliar com séries executadas | canonical/cases/MA027.json |
| MA028 | P1 | PASS | Gerar PDFs reais de evolução e aderência | canonical/cases/MA028.json |
| MA029 | P0 | PASS | Backup/restauração; sessões e isolamento preservados | canonical/cases/MA029.json |
| MA030 | P1 | PASS | Usabilidade em smartphone/tablet/desktop, temas claro/escuro | canonical/cases/MA030.json |
| DIAG-A01 | P1 | PASS | Modos Rápido/Completo/Auditoria executam conjuntos declarados e exibem progresso e contagens corretas. | canonical/cases/DIAG-A01.json |
| DIAG-A02 | P1 | PASS | Inventário e paridade dos checks anteriores; IDs e cobertura preservados, novas verificações justificadas. | canonical/cases/DIAG-A02.json |
| DIAG-A03 | P1 | PASS | Seleção de módulo e reexecução de falhas; novos runs identificados, resultados anteriores preservados. | canonical/cases/DIAG-A03.json |
| DIAG-A04 | P1 | PASS | Timeout e exceção injetados geram status correto, mensagem útil e continuação segura. | canonical/cases/DIAG-A04.json |
| DIAG-A05 | P0 | PASS | Falha de asserção e valor nulo detectados; motor e exportadores não atribuem PASS. | canonical/cases/DIAG-A05.json |
| DIAG-A06 | P1 | PASS | Cancelamento durante execução; pendentes não aprovados, limpeza e retorno ao estado normal. | canonical/cases/DIAG-A06.json |
| DIAG-A07 | P0 | PASS | Verificação de isolamento cadastral antes/depois, inclusive simulação de falha e interrupção do diagnóstico. | canonical/cases/DIAG-A07.json |
| DIAG-A08 | P1 | PASS | Logs de erros reais, deduplicação e retenção; ausência de dados pessoais e sensíveis na exportação. | canonical/cases/DIAG-A08.json |
| DIAG-A09 | P1 | PASS | Exportar Markdown e JSON válidos, mesma revisão, runId, IDs e contagens; abrir arquivos e conferir correspondência. | canonical/cases/DIAG-A09.json |
| DIAG-A10 | P1 | PASS | Histórico e comparação de runs, diferenciação por revisão, limpeza com confirmação. | canonical/cases/DIAG-A10.json |
| DIAG-A11 | P1 | PASS | Estresse em armazenamento sintético 100/1.000/10.000/50.000 onde aplicável; métricas reais, sem travar UI, cancelamento testado. | canonical/cases/DIAG-A11.json |
| DIAG-A12 | P1 | PASS | Offline/reload e armazenamento indisponível/quota; status honesto, sem perda dos dados reais. | canonical/cases/DIAG-A12.json |
| DIAG-A13 | P1 | PASS | Evidências externas/etapas manuais não tratadas como executadas internamente; proveniência verificável quando usadas. | canonical/cases/DIAG-A13.json |
| DIAG-A14 | P1 | PASS | UI mobile/tablet/desktop, claro/escuro, foco teclado e leitura sem poluição visual; só detalhes sob demanda. | canonical/cases/DIAG-A14.json |
| DIAG-A15 | P0 | PASS | Controles negativos reais do motor (resultado ausente, duplicado, build errado, catálogo truncado e vínculo trocado); detectar cada problema e demonstrar recuperação. | canonical/cases/DIAG-A15.json |
| QA-G01 | P0 | PASS | runner executa casos identificados, registra revisão/hash, ambiente, início/fim, passos e assertions efetivos. | canonical/cases/QA-G01.json |
| QA-G02 | P0 | PASS | resultado ausente, campo obrigatório vazio ou oráculo nulo não pode se tornar PASS; relatório detecta falta e lista IDs. | canonical/cases/QA-G02.json |
| QA-G03 | P0 | PASS | IDs duplicados/desconhecidos, evidência de outro ID, hash errado, artefato inexistente ou outro build invalidam aprovação. | canonical/cases/QA-G03.json |
| QA-G04 | P0 | PASS | falha real de assertion produz FAIL, saída não zero do runner/gate quando aplicável e bloqueio de GO quando essencial. | canonical/cases/QA-G04.json |
| QA-G05 | P0 | PASS | injetar erro de vínculo aluno/ficha em cópia isolada; mesmo teste de isolamento deve falhar; executar novamente na versão original/corrigida e provar resultado. | canonical/cases/QA-G05.json |
| QA-G06 | P0 | PASS | mutar fonte de catálogo para ocultar registros; teste de conjuntos deve detectar, inclusive quando totais forem iguais por substituição artificial. | canonical/cases/QA-G06.json |
| QA-G07 | P0 | PASS | mutar cálculo de aderência, volume, unidades ou 1RM; teste com oráculo independente deve detectar divergência; testar PDF bloqueado/falha de persistência. | canonical/cases/QA-G07.json |
| QA-G08 | P0 | PASS | relatório demonstra distinção entre PASS de detecção de mutante (controle negativo) e PASS funcional; não contar testes simulados como E2E real. | canonical/cases/QA-G08.json |
| QA-G09 | P0 | PASS | somas e parecer são derivados dos registros validados; cenários artificialmente incompletos/piorados devem produzir NO-GO ou INCONCLUSIVO conforme gate, nunca GO automático. | canonical/cases/QA-G09.json |
| QA-G10 | P0 | FAIL | reexecução desde perfil limpo na versão final de todos os casos e controles, com logs, evidências, scripts e comandos reproduzíveis; preservar evidências anteriores, incluindo FAIL. Sem aprovação com resultados emprestados de outra revisão. | canonical/cases/QA-G10.json |
