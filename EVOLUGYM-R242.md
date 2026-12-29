# EvoluGym Professional R242 — integração de mídia do próprio fork
Base main: 71a5ac5496ae6f85eb178726c7c23de2590f7202 (R241). Escopo congelado, única exceção: mídia solicitada pelo proprietário, declaradamente não comercial.

O inventário Git já contém 6.554 MP4 e 6.554 WebP pareados. Nenhuma mídia adicional baixada ou incorporada ao código. O staging da Vercel serve a pasta existente, no mesmo fork, com avisos de licença, sem transformação, CDN externa ou hotlink. O aviso em NOTICE.md e catalogue/media/NOTICE.md rege o uso; uso comercial requer licença própria. Não se concede licença a outros projetos.

A biblioteca, o seletor de fichas/programas, a ficha e a execução Personal/Aluno têm botão Ver animação. Correspondência por ID existente, não por semelhança de nome. Mídia personalizada continua independente. O HTML portátil não tenta acessar a origem hospedada. HTTPS/localhost usa solicitação explícita, cache limitado a 48 mídias de até 2 MiB cada; o navegador pode expulsar dados. A primeira carga requer rede; erro/quota não bloqueiam o treino. Nenhum backup de aluno é afetado. Crédito exibido junto à mídia. Vercel publica somente arquivos da PWA, ícones, avisos e mídia original.

Testes locais: 27 Node (7 novos, 20 existentes), 10 Python do gate, 22 verificações de sintaxe, cinco pontos de integração e build reproduzível. Testes com fixtures sintéticas; sem homologação física/visual das mídias. A regressão 309 e o teste físico de PWA/treino permanecem pendentes. Não extrapolar o resultado local para a homologação completa.
