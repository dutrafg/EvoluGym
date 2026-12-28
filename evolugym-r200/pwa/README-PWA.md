# EvoluGym Professional 2.0 (0.1-R216) — Pacote PWA Offline-First

## Conteúdo
- `index.html`: compilado da mesma fonte R200 do HTML portátil, acrescido exclusivamente de `<link rel="manifest">`, ícones (`192x192`, `512x512`, `SVG`) e registro controlado do Service Worker (diferença determinada pelo build reprodutível).
- `manifest.webmanifest`: manifesto completo com `id`, `start_url`, `scope`, `display: standalone` e ícones `any` + `maskable`.
- `sw.js`: Service Worker com prefixo exclusivo `evolugym-` (nunca apaga caches de outras aplicações) e atualização segura via `SKIP_WAITING` somente fora de treino ativo.
- `icons/`: ícones originais EvoluGym (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `icon.svg`).

## Teste local / HTTPS
```bash
python3 -m http.server 8080
# Abrir http://localhost:8080/index.html em navegador compatível com PWA
```
