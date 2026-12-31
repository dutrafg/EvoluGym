# EvoluGym Professional 0.1-R245 — acabamento e correções de integridade

Base: main R242 `9186bdf1d7369aa5c5a0326552585d2cc3911311` e pacote R244 Polido fornecido pelo usuário. A integração inclui os motores e a interface R243/R244, mantendo o banco EvoluGymProV2 v5 e os identificadores. Não modifica o Trainer nem os arquivos de mídia do repositório.

## Correções
- As gravações de rascunhos e perfil durante restauração são estritas, não best effort. Verificação de igualdade do snapshot antes da confirmação. Qualquer falha propaga ao rollback; diário persistente é mantido se o rollback não puder finalizar.
- Exportação recusa rascunhos corrompidos, dados faltando e divergência do diário de fichas; não emite cópia integral incompleta. Checkpoint corrompido bloqueia exclusivamente o arquivo incremental e permanece no histórico; a cópia integral separada continua disponível.
- Cache PWA distinto `evolugym-r245-v1`; requisições de instalação sem resposta HTTP antiga. Mantida a guarda para não ativar durante atendimento. Nenhuma mudança no cache de filmes e imagens já existentes.
- Código modular, temas e mapas musculares do pacote polido preservados. Testes históricos recuperados do Git; referência de tamanho R241 passa a apontar para o template R165 versionado.
- Licenças e avisos permanecem como na main; o operador é responsável por respeitar as condições de uso das mídias de terceiros.

## Verificações executadas (Chromium isolado, dados fictícios)
- Node: 27/27; Python: 14/14 (inclui contratos do gate e testes do codec, não equivale à matriz de 309 jornadas).
- UI R245: 25/25, quatro larguras, prescrição, sessão mista, quatro PDFs, restauração integral e incremental criptografada e rejeição de senha e arquivo adulterado.
- PWA R244 -> R245 e R242 -> R245: 7/7 etapas em cada (incluem diagnóstico, worker em espera, bloqueio com atendimento, preservação de sessão, abertura offline).
- Regressões de armazenamento: 5/5 (falha de quota durante restore, JSON local corrompido, perda de chave local, checkpoint corrompido e recuperação de rascunho após reinício).
- Diagnóstico rápido 27 PASS; completo 122 PASS e 8 MANUAL; auditoria 126 PASS e 8 MANUAL. 0 FAIL/WARN/BLOCKED nos três modos.
- Nenhum erro de página nas jornadas. Builds reproduzidos byte a byte.
- SHA-256 portátil: `b711fc426e9e407e89bdc14afdf361f3794d1f02ac06326904357189ec76aabe`.
- SHA-256 PWA: `83a3348e31dbfb70d992cc2bca17cfe36595e631fce5c779fa3ea79fc0237e94`.

## Limites e próximos passos
Não houve homologação física Android/iOS, matriz histórica completa de 309 casos ou auditoria manual de todas as paletas. A R245 é candidata de homologação no aparelho, com publicação autorizada pelo usuário. Não é autorização para alterações em outros projetos. Os 8 testes MANUAL permanecem pendentes.
