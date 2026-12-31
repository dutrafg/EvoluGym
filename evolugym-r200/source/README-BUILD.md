# EvoluGym Professional 2.0 (0.1-R210) — Fonte Modular e Build Reprodutível

## Dependências
- Python 3.10+ (apenas biblioteca padrão: `argparse`, `hashlib`, `os`).
- Nenhuma dependência externa ou segredo necessário para compilação.

## Comando de Build (HTML Portátil + Alvo PWA)
```bash
python3 build_r210.py -o EvoluGym-Professional-R210-EXECUTAVEL.html --pwa-output ../pwa/index.html
```

## Estrutura
- `base_core_r165.html`: núcleo preservado com marcadores de injeção `/*__EG_R175_CSS__*/` e `/*__EG_R175_JS__*/`.
- `r180_modules/01_styles_r113_r117.css` até `09_modo_aluno_diag_r183_r184.js`: módulos CSS/JS em ordem determinística.
- `build_r210.py`: compilador determinístico para os alvos Portátil e PWA.

## Licenciamento
Preserva integralmente os avisos de licença AGPL-3.0 e créditos do OpenGym.

## Proveniência e restrições de mídia
Base oficial: EvoluGym R191, SHA-256 c8f6c82e6859181e3a49ce550a364be65e0007398510bb9bc0bb836c42682a7c. Fork openGym 1.4.7; main anterior 1160bc003c7f568482331a089dcba18e6a472036. LICENSE e NOTICE.md originais obtidos desse commit do repositório dutrafg/EvoluGym.
Distribuir código e fontes nos termos AGPL v3, mantendo avisos originais. Arquivos Gym visual não estão incluídos no pacote PWA/HTML (somente ícones vetoriais e bitmaps do aplicativo), não usar/hotlinkar mídia licenciada exclusivamente ao openGym; qualquer reutilização comercial exige autorização específica do titular. O recurso de mídia personalizada aceita apenas arquivos fornecidos pelo usuário, de sua autoria ou por ele licenciados.

Base da revisão 205: árvore Git da main R200 8c4e52c0d261547f85b7864fb0f5dbe8f3a1ed76. O núcleo R200 foi instrumentado para diagnóstico, mantendo a compilação determinística em Python. Os scripts de transformação e testes estão em qa/ no pacote de código-fonte.

Base oficial da R210: candidata R205, commit ab8739ba43de2b39510caee45588373cad52d233 da branch de estabilização, HTML SHA-256 dc3d73660ab149ae7b1b0df757a0231319302a7d3e3f5b6dad0da0d384b9979a. R200 permanece em produção. As fontes da R210 foram alteradas modularmente; a R205 é referência e não foi modificada.

## R215
Base oficial: main c3cec61b619df50c38bb51a5556fd44e6986437e (R210), compilação reproduzida byte a byte. Compilar com:
`python source/build_r215.py -o EvoluGym-R215-CANDIDATA.html --pwa-output pwa/index.html`
A revisão 0.1-R215 corrige os alvos e controles duplicados da busca de Configurações; preserva dados, fórmulas, exercícios e funcionalidade. Manifesto e SW coordenados para R215. Repositório mantém histórico do OpenGym e dos marcos anteriores.

## R216
Base oficial: R215 publicada, commit 3ed891421aef0e8e2e13f2312bf966130cfb24a1. Compilar na raiz do pacote:
```bash
python3 source/build_r216.py -o EvoluGym-R216-CANDIDATA.html --pwa-output pwa/index.html
```
O compilador incorpora jsPDF 3.0.4 localmente (MIT; licença em source/vendor/jspdf-LICENSE.txt); não requer npm, rede ou servidor para gerar a build. Os módulos 10 e 11 contêm gerador PDF binário e dados demonstrativos isolados, respectivamente. Manifesto/SW R216 coordenados. O HTML portátil funciona por arquivo; instalação PWA requer origem segura HTTPS/localhost.

### R230
`python source/build_r230.py -o output/R230-CANDIDATA.html --pwa-output pwa/index.html`
Fonte modular, nova camada R222–R228 no módulo 12. Sem dependências remotas.

## R230 — candidata, base oficial R216
Commit oficial R216: f25aa1e8459b7d997d48b313a03ae851516afc58.
SHA-256 do HTML base: ae20175becd06d3dfec295e6398ab26c83239dd725792da960cd7d8bb49908cf.
Compilar na raiz do pacote:
```bash
python3 source/build_r230.py -o output/R230-CANDIDATA.html --pwa-output pwa/index.html
```
A revisão 0.1-R230 consolida a estabilização AUD216, escopo real/demonstrativo, indicadores de carga, prontidão, periodização e PDF de performance. O módulo 12 concentra os cálculos e integrações de performance; documentação científica em CIENCIA-DO-TREINAMENTO.md. A versão PWA preserva o banco nativo e exige atualização segura após sessão ativa. Não depende de servidor de IA nem de API paga.

## 0.1-R240 — candidata beta de integração seletiva
Base main R230 8ce5da78a72a93b734a1ef7c85568fd2f77fdd49, Trainer R100 somente fonte de soluções. Comando: `python3 source/build_r240.py -o output/R240-CANDIDATA.html --pwa-output pwa/index.html`. Sem APK, sem rede de inferência, sem mídia proprietária. R231–R240 preservam o núcleo e o banco IndexedDB. Backup criptografado opcional AES-256-GCM; EDX manual compatível com cabeçalho efetivamente aceito pelo Trainer `evolugym-edx/1.0`. Catálogo suplementar opt-in, sem substituir os canônicos. Sem publicação.

## 0.1-R241 — congelamento e estabilização (candidata não publicada)
Build: `python3 source/build_r241.py -o output/R241-CANDIDATA.html --pwa-output pwa/index.html`.
Compactação sem perdas dos cinco literais JSON do núcleo (Python padrão, decoder JS síncrono, sem eval ou serviços remotos); o código e o catálogo canônico são preservados. EDX: branco não converte para zero e arredondamento não admite magnitude não finita. Cache e manifesto R241. A R240 original continua disponível como checkpoint separado.
Testes locais: `python -m unittest discover -s qa -p 'test*.py' -v` e `node --test qa/test-normalization.cjs qa/test_edx_r241.cjs`.
Para homologar: repetir testes de navegador, incluindo `python qa/run_regression_r241.py --previous qa/fixtures-r200 --workers 3`, provas complementares e matriz de 309 critérios sem afrouxar o gate. Executores herdados usam Chromium em /tmp/chromium; configurar para um executável Chromium válido. As provas R240 não são evidências da R241. Não publicar com testes bloqueados.

## R242 — mídia sob demanda
`python source/build_r242.py -o output/R242-CANDIDATA.html --pwa-output pwa/index.html`.
A build PWA publicada na raiz é servida pelo staging `node scripts/eg-r242-stage-pwa.cjs` na raiz do repositório, que exige os 6.554 pares originais já existentes no Git e preserva os avisos. O HTML independente permanece sem mídia embutida; o cache offline depende do navegador. Uso somente conforme os avisos de licença. Testes: `node --test qa/test_media_r242.cjs qa/test-normalization.cjs qa/test_edx_r241.cjs` em evolugym-r200.

## R243 — integração seletiva do Trainer R138
Compilar na raiz `evolugym-r200`:
`python source/build_r243.py -o output/R243-TESTE.html --pwa-output pwa/index.html`.
A revisão não altera nomes de bancos, esquema IndexedDB ou IDs. Modelos reutilizáveis
são guardados opcionalmente em settings.seriesProtocols (diário de preferências e backup integral).
O HTML portátil funciona sem servidor e não embute mídias de exercícios; o alvo PWA
preserva o suporte R242 na origem autorizada. Não executar scripts de build anteriores
sobre os módulos R243. Ver RELATORIO-R243.md e EVIDENCIAS-R243. Não publicar sem autorização.

## R244
Base recuperada: pacote EvoluGym Professional R243, mantido inalterado no arquivo original. O Trainer R138 continua congelado.
```bash
python source/build_r244.py -o EvoluGym-Professional-R244-TESTE.html --pwa-output pwa/index.html
```
Mudanças: registro misto tempo/repetições por série, mapas musculares locais (MuscleMap MIT, ver NOTICE.md), backup incremental autocontido com SHA-256 e AES-GCM opcional, emissão binária de ficha e evolução, diário e checkpoints. PWA e HTML portátil usam a mesma fonte; no HTML, armazenamento é separado por origem/arquivo. Teste com dados fictícios; exporte cópia antes de qualquer restauração.

## R245 — acabamento visual e recuperação segura
Build: `python source/build_r245.py -o output/R245-CANDIDATA.html --pwa-output pwa/index.html`.
Preserva os módulos, banco e IDs da R244, mantendo o acabamento do pacote polido.
As preferências visuais descartáveis toleram falha; rascunhos e restauração não.
O worker R245 usa cache novo e recarrega recursos no momento da instalação; a ativação
continua condicionada ao encerramento do atendimento. Não limpa o cache de mídia R242.
O alvo produtivo usa public/ e os arquivos PWA na raiz; não recria nem transfere mídias.
Testes: `node --test qa/test*.cjs`, `python -m unittest discover -s qa -p 'test*.py'`,
`python qa/trainer_r245_ui.py output/R245-CANDIDATA.html evidencia-ui`,
`python qa/storage_regression_r245.py output/R245-CANDIDATA.html evidencia-storage`,
`python qa/pwa_diagnostic_r245.py output/R245-CANDIDATA.html /caminho/pwa-anterior pwa evidencia-pwa 242`
(último argumento é a revisão de base; 244 por padrão). Ajuste EG_CHROMIUM conforme o navegador.
As evidências históricas não constituem aprovação da R245. Consulte EVOLUGYM-R245.md.
