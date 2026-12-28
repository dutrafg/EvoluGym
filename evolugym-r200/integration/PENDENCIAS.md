# R240 — pendências e parecer
**NO-GO para homologação integral/publicação** pelo gate de 309 casos. **GO CONDICIONAL apenas para inspeção beta local isolada**, sem substituir produção ou usar prontuários reais como teste.
- LOAD-09: 7.782.922 bytes, +25,56% contra R165 (6.198.483 bytes); meta histórica +10% não alcançada. p95 61ms (<100ms) e p50 42,5ms. Contra a base R230 7.160.000 bytes cresceu 8,70%; a ampliação textual não foi removida para aprovar artificialmente. R230 também falhava nesse caso.
- QA-G10: fechamento depende de 304 casos automaticamente aprovados; LOAD-09 falhou, portanto o fechamento falha honestamente. 303 PASS, 2 FAIL, 4 MANUAL; sem ausência de evidências no manifesto.
- Android físico: instalação PWA, suspensão/bloqueio da tela, compartilhamento/impressão e gestos/teclado/acessibilidade reais pendentes. Emulação Chromium não é homologação do aparelho. WebKit/Safari físico não executado.
- Mídias: não reutilizadas; licença de fork não implica licença das animações. Não distribuídas. Revisar terminologia dos novos exercícios antes de uso profissional amplo; não inventar descrição técnica.
- EDX: validado com fixture sintética conforme esquema Trainer, não com futuros arquivos reais dos outros apps. Exportações CSV verificadas por bytes, não por Excel/LibreOffice locais. Backup cifrado exige preservar senha e cópia; usar somente em contexto seguro do navegador.
- A fixture de 30 dias é um backup isolado, não altera os três exemplos padrão preservados da R230. Importar em ambiente de teste vazio, não sobre dados reais.
- Nenhuma revisão depois da R240, main e Vercel não alteradas, nenhum APK.
