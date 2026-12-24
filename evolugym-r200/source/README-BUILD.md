# EvoluGym Professional 2.0 (0.1-R200) — Fonte Modular e Build Reprodutível

## Dependências
- Python 3.10+ (apenas biblioteca padrão: `argparse`, `hashlib`, `os`).
- Nenhuma dependência externa ou segredo necessário para compilação.

## Comando de Build (HTML Portátil + Alvo PWA)
```bash
python3 build_r200.py -o EvoluGym-Professional-R200-EXECUTAVEL.html --pwa-output ../pwa/index.html
```

## Estrutura
- `base_core_r165.html`: núcleo preservado com marcadores de injeção `/*__EG_R175_CSS__*/` e `/*__EG_R175_JS__*/`.
- `r180_modules/01_styles_r113_r117.css` até `09_modo_aluno_diag_r183_r184.js`: módulos CSS/JS em ordem determinística.
- `build_r200.py`: compilador determinístico para os alvos Portátil e PWA.

## Licenciamento
Preserva integralmente os avisos de licença AGPL-3.0 e créditos do OpenGym.

## Proveniência e restrições de mídia
Base oficial: EvoluGym R191, SHA-256 c8f6c82e6859181e3a49ce550a364be65e0007398510bb9bc0bb836c42682a7c. Fork openGym 1.4.7; main anterior 1160bc003c7f568482331a089dcba18e6a472036. LICENSE e NOTICE.md originais obtidos desse commit do repositório dutrafg/EvoluGym.
Distribuir código e fontes nos termos AGPL v3, mantendo avisos originais. Arquivos Gym visual não estão incluídos no pacote PWA/HTML (somente ícones vetoriais e bitmaps do aplicativo), não usar/hotlinkar mídia licenciada exclusivamente ao openGym; qualquer reutilização comercial exige autorização específica do titular. O recurso de mídia personalizada aceita apenas arquivos fornecidos pelo usuário, de sua autoria ou por ele licenciados.
