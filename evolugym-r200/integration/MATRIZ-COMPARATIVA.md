# R231 — matriz inicial Professional R230 × Trainer R100
Base main verificável 8ce5da78a72a93b734a1ef7c85568fd2f77fdd49, último commit R230. Fonte modular idêntica à Biblioteca; HTML SHA-256 23301a5c4bc6703cf560a9eb0d75af2137747120af5ea703ecbc5cfc8c4db7c7. Nenhuma branch beta posterior nem pacote beta distinto localizado. A descrição de beta refere-se à entrada em beta, não a uma revisão comprovada. R100 Trainer: 12 arquivos comprovados SHA-256. HTML dos dois aplicativos abertos em Chromium (inventário JSON e capturas), zero pageerrors. Nenhum repositório remoto alterado.

| Grupo | Professional antes | Trainer R100 | Classificação / decisão |
|---|---|---|---|
| Cadastro, IDs e homônimos | 03/08, UUID nativo e metadados, filtros | personalStore, profileEngine | EXISTENTE E EQUIVALENTE; preservar |
| Estados, histórico, privacidade, demo | 02/03/09/11, estados e escopos | store + R95/R100 | EXISTENTE E EQUIVALENTE; fortalecer rótulo se necessário |
| Catálogo | 532 canônicos em 02 (filtro, nomes, personalizados, mídias locais, sinônimos); núcleo maior | 5.632 registros canônicos, nomes e variantes | TRAINER SUPERIOR em cobertura; suplemento de metadados sem mídia, opt-in; manter IDs/532 |
| Séries e métodos | 02/04/05, séries individuais e métodos avançados, grupos, segmentos, cardio, unilateral | pirâmide por linha, métodos indiretos | PROFESSIONAL SUPERIOR em modelagem; validar cardinalidade, valores ausentes, guardas |
| Biblioteca independente | 04, id único, dias, renomear, duplicar, arquivar, aplicar atomicamente | R95/100 | PARCIALMENTE IMPLEMENTADA: histórico só resumo, repetição acidental entre cliques; adicionar versões reais, confirmação, reordenação e múltiplos alunos |
| Personal | 03/04/05/09, interface principal | modo Personal | EXISTENTE E EQUIVALENTE |
| Aluno | 09/05, mesmo motor, contexto, rascunho durável, pausa, retomada, isolamento | interface foco e retorno protegido | PARCIALMENTE IMPLEMENTADA: aprimorar ação de retorno/encerramento parcial sem substituir motor |
| Agenda/aderência | 02/05, vínculo atômico, agenda, status, recorrência | agenda/performance | PROFESSIONAL SUPERIOR; revisar agenda ligada a sessão parcial e idempotência |
| Ciência do treino | 12, PSE, recuperação, ACWR, monotonia, strain, periodização; oráculos existentes | trainingScience, progressão | PROFESSIONAL SUPERIOR; não duplicar; investigar evolução individual e unidade ausente |
| PDFs | 06/08/10/12 nativos: ficha, evolução, aderência, muscular, performance | 4 PDFs | PROFESSIONAL SUPERIOR; CSV ausente na camada profissional; integrar exportação segura e histórico |
| EDX | não localizado módulo EDX manual | edxImporter valida e confirma aluno | AUSENTE NO PROFESSIONAL; adaptar esquema efetivamente aceito, ID, conflito e rollback |
| Backup | 02: SHA-256, histórico 3, journal, restauração e rollback transacional | AES-GCM, PBKDF2 + histórico | TRAINER SUPERIOR em criptografia de arquivo; reutilizar primitive, manter journal existente |
| Configurações | 06 e núcleo legado, preferências/pwa | tematização e layout | EXISTENTE E EQUIVALENTE; integrar EDX/backup sem duplicar |
| Diagnóstico | 07/09 124 sondas, três modos, 309 históricos | controles negativos + stress 250 | PROFESSIONAL SUPERIOR em abrangência, acrescentar controles específicos e stress 50/100/250 |
| PWA, SW, offline | build Python, IndexedDB, SW seguro | PWA + Capacitor | PROFESSIONAL SUPERIOR para web; não portar nativo |
| APK, assinatura, SAF, wear | não aplicável | Android nativo | NÃO APLICÁVEL / INCOMPATÍVEL |
| Imagens/animações GymVisual | privadas não incorporadas | checkpoint privado | BLOQUEADA para redistribuição; não importar nenhuma mídia protegida |
| Desempenho | R230 2 FAIL históricos (LOAD-09 e QA-G10), 4 MANUAL | 12.080 testes e 2 WARN | comparar sem sacrificar dados; não mascarar falhas |
