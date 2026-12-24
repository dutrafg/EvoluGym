# Evidências R215
Build final: HTML 4968845c309e9b694a309ea8526742b8e3ca6e3c6834b50883c4660fecd2ee6b; PWA 696b8fdbe57537131c37cb37a3eb8189aa322a8b2a170a2b9bbb6a8a1e36411a.
- output/r213-settings: sete larguras, input e limpar >=44px; filtro, limpar, layout e console.
- output/r215-layout: 360 layouts, sem small e sem page errors; conferir demais critérios no JSON.
- output/r215-pwa-cross-tab: atualização real R210→R215, guardas em duas abas, snapshot, cache e reabertura offline.
- output/r215-diagnostics: rápido 22 PASS; completo 112 PASS e 7 MANUAL; auditoria 116 PASS e 7 MANUAL. 
- qa/evidence-r200: nova execução da suíte canônica, recibos e hashes. Rodando.

Fechamento: 305 PASS / 4 MANUAL / 0 FAIL / 0 SKIPPED; 115 subprocessos, 111 rc0 e 4 controles negativos rc2. 16 unitários e 14 verificações sintáticas. 60 reloads de trabalho com 611 kg, 35 rascunhos, seis retestes. PDFs e imagens atuais revisados. P95 isolado 60 ms, primeira execução paralela 106 ms preservada.

## R216 — testes
Reexecutados três diagnósticos na PWA candidata, 23/122/126 verificações respectivamente (0 FAIL; 7 MANUAL nos modos completo/auditoria). Suite demo integrada: arquivos PDF e asserções da UI, geração/remoção offline, backup/restauração e comparação de snapshots reais sintéticos. PWA HTTP/SW: reabertura offline, estado dos alunos, filtro, dashboard, seleção, modo aluno, cancelamento existente sem permitir nova sessão, compartilhamento fallback offline e perfil sem overflow. Regressões reaproveitadas: PDF, cadastros, filtros, agenda desktop/mobile, backup integral, execução unilateral, estatística muscular, datas, catálogo, programa e Modo Aluno. Testes físicos manuais não foram simulados. A matriz histórica de 309 casos da R215 foi preservada; não é reapresentada como reexecutada integralmente na R216.
