# EvoluGym Professional 2.0 — 0.1-R200

Versão estabilizada e candidata homologada condicionalmente para atendimento presencial, offline-first.

- PWA estática pronta para teste: `evolugym-r200/pwa/` (sem servidor de API ou dependências externas obrigatórias). A raiz do repositório contém os mesmos arquivos de entrada da PWA.
- HTML portátil: `evolugym-r200/EvoluGym-R200.html`.
- Fonte correspondente e compilador determinístico: `evolugym-r200/source/`.
- O fork OpenGym histórico continua preservado nos demais diretórios. Licença AGPL v3 e créditos originais: `LICENSE` e `NOTICE.md` na raiz.

## Executar localmente

```sh
cd evolugym-r200/pwa
python3 -m http.server 8080
```

Abra `http://localhost:8080`. Para instalar em outro dispositivo, hospede este diretório estático por HTTPS. Para reconstruir a candidata, siga `evolugym-r200/source/README-BUILD.md`.

## Homologação R200

GO CONDICIONAL: 305 PASS, 0 FAIL, 4 MANUAL (309 casos canônicos classificados). O ambiente de navegador comprovou os fluxos essenciais. Testes físicos pendentes: temporizador com tela bloqueada, diálogo PDF Android, instalação e reabertura offline da PWA em aparelho real, teclado virtual/rotação. Não declarar homologação física concluída. Nenhum bug P0/P1 funcional reproduzível permanece aberto no ambiente de testes.

- SHA-256 HTML portátil: `ab3e1bce456fea13723a23d4c5e752e3a11996a53ad528688e6bd2f671e2d34f`
- SHA-256 PWA index: `47d13402980a633e23c50dcfe5a50eef811372bf6d46a46b8f7467b771ce71ec`
- Main anterior: `1160bc003c7f568482331a089dcba18e6a472036` (referência de recuperação `rollback-pre-r200-20261224`).
