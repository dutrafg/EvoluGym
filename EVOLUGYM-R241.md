# EvoluGym Professional — R241 beta: publicação autorizada
Base R230: 8ce5da78a72a93b734a1ef7c85568fd2f77fdd49. Referência de recuperação: backup/main-r230-antes-r241.

O proprietário autorizou explicitamente a publicação em main após divulgação dos resultados e pendências da R241. Candidata sem alterações funcionais desde a auditoria: escopo congelado; compactação sem perdas, correção EDX e integração seletiva da R240. Não significa homologação integral.

- HTML portátil SHA256: 69bbf8db9f48ca6ec613be1754ccf50799d0f4880846041d6e1c25577165f79e.
- PWA index SHA256: 6810277c31de4ad18c260873007de60bf28446f6a0edcc6ef11c005007b776dd.
- Fonte entregue ao usuário SHA256: af6bb368c93f2efc352e0ca61f25427bb3d0df6c066667e1fde3047eded24a25.
- 55 verificações locais aprovadas (21 sintaxe, 20 Node, 14 Python); build reproduzida byte a byte.
- Diagnóstico Android enviado pelo usuário: 126 PASS, 0 FAIL, 0 WARN, 1 BLOCKED (Service Worker em content:), 7 MANUAL; 134 checks. Sem dados pessoais do diagnóstico no repositório.
- Limite histórico de bytes satisfeito: 6.360.608 bytes portátil; +2,62% vs R165; -18,27% vs R240. Latência Chromium e matriz completa de 309 casos da R241, instalação/offline/atualização HTTPS e verificações físicas pendentes. Resultados R240 não são resultados R241.
- Nenhuma mídia de exercícios adicionada ao PWA. Esquema/IDs e armazenamento offline preservados. Trainer, EvoluForce e EvoluFísico2 não alterados.

Build: `cd evolugym-r200 && python source/build_r241.py -o output/R241-CANDIDATA.html --pwa-output pwa/index.html`.
