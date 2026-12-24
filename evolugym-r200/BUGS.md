# Defeitos e pendências
- UX210-11 P3: alvo de busca 38px, limpar 28px em sete larguras; corrigidos para 44px. Capturas antes/depois.
- UX215-01 P3: busca preenchida mostrava dois controles X (nativo + próprio). Suprimido X nativo, mantido botão acessível, filtro e limpar comprovados.
- QA215-01: fixture R191 não copiada inicialmente no novo ambiente; recuperada do pacote aprovado, catálogo repetido.
- MANUAL: TRE-21, PDF-14, PWA-03, UX-06 e sete internos sobrepostos. Não simular validação física.
- Histórico R205/R210: consultar referencias e retestes. 
- QA215-03: primeira reabertura verificou preparatória (volume 0) por não carregar fixture de séries de trabalho; reprodução com fixture explícita gerou 611 kg em 30+30 ciclos, sem perda. Não se trata de erro do cálculo, que exclui preparatórias corretamente. Primeira prova preservada.
- QA215-04: primeira métrica de performance p95 106ms sob execução paralela. Reexecução das três versões em ambiente isolado p95 60ms R215, mesma asserção <=100. Medição inicial preservada.

## R216
- PDF-216-01: R215 reproduzido com pop-up bloqueado: saída apenas HTML, false positive quando window.open retorna objeto sem página. Corrigido caminho binário local e prévia interna, teste real por botão.
- PDF-216-02: diagnóstico verificava HTML e não o conteúdo binário. Corrigido com asserções de PDF real, página, trailer e taxa.
- UX-216-01: formulário de perfil com campos cortados em 390 px. Corrigido por grade mobile e campos com largura limitada.
- DEMO-216-01: backup inicial sem configuração profissional válida; restauração rejeitada pelo validador. Corrigido com preferências padrão validadas e teste isolado.
- DEMO-216-02: teste isolado usou prefixo de DB fora da política de limpeza; corrigido para prefixo aprovado e reexecutado.
- QA-216-01: fixture de volume executava série preparatória, produzia zero volume efetivo também na base R215. Corrigida preparação explícita de série de trabalho, preservando oráculo de 264 kg e sem alterar fórmula.
- QA-216-02: testes que esperavam pop-up de aderência foram adaptados para validar download binário e conteúdo.
