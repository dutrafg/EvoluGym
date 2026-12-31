#!/usr/bin/env python3
"""
EvoluGym Professional 2.0 (0.1-R245) — Build Reprodutível e Autocontido
Compila tanto o HTML portátil autossuficiente quanto o alvo PWA (index.html com
manifest, ícones e registro seguro do Service Worker).
"""
import argparse
import hashlib
import os
from compact_json_r241 import compact_html

HERE = os.path.dirname(os.path.abspath(__file__))
BASE_TEMPLATE = os.path.join(HERE, "base_core_r165.html")
MOD_DIR = os.path.join(HERE, "r180_modules")

CSS_MODULE = "01_styles_r113_r117.css"
JS_MODULES = [
    "02_pro_store_r112_r138.js",
    "13_catalogo_ampliado_r233.js",
    "15_media_r242.js",
    "16_trainer_r138_r243.js",
    "17_body_geometry_r244.js",
    "18_trainer_completion_r244.js",
    "14_edx_csv_r238.js",
    "08_r151_r154_pdf_profile_r160.js",
    "03_modules_dashboard_alunos_r118_r120.js",
    "04_modules_prescricao_programas_r121_r127.js",
    "05_modules_treino_agenda_r128_r134.js",
    "06_modules_evolucao_catalogo_pdf_r135_r138.js",
    "10_pdf_nativo_r216.js",
    "11_demonstrativos_r216.js",
    "12_performance_r222_r228.js",
    "09_modo_aluno_diag_r183_r184.js",
    "07_shell_nav_diag_r114_r140.js",
]

PWA_HEAD_SNIPPET = """  <meta name="eg-media-hosted" content="true">
  <link rel="manifest" href="./manifest.webmanifest">
  <link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">
  <link rel="icon" type="image/svg+xml" href="./icons/icon.svg">
  <link rel="apple-touch-icon" href="./icons/icon-192.png">
  <meta name="theme-color" content="#16a34a">
</head>"""

PWA_SW_SNIPPET = """<script>
/* EvoluGym R245 — Registro controlado do Service Worker (somente HTTP/HTTPS, nunca recarrega durante treino ativo) */
(function () {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(function (reg) {
      // A atualização fica em espera; o botão nativo em Sobre e atualizações
      // solicita ativação após consultar os rascunhos Pro e legados.
      reg.update().catch(function () {});
    }).catch(function () {});
  });
})();
</script>
</body>"""


def compile_core_html() -> str:
    if not os.path.isfile(BASE_TEMPLATE):
        raise FileNotFoundError(f"Template base ausente: {BASE_TEMPLATE}")

    with open(BASE_TEMPLATE, "r", encoding="utf-8") as f:
        html = f.read()

    # Atualiza identificadores de revisão para 0.1-R245
    html = (
        html.replace("0.1-R165", "0.1-R245")
        .replace("0.1-R175", "0.1-R245")
        .replace("0.1-R180", "0.1-R245")
        .replace("0.1-R185", "0.1-R245")
        .replace("0.1-R190", "0.1-R245")
                .replace("0.1-R198", "0.1-R245")
                .replace("0.1-R199", "0.1-R245").replace("0.1-R200", "0.1-R245").replace("0.1-R201", "0.1-R245").replace("0.1-R205", "0.1-R245").replace("0.1-R216", "0.1-R245").replace("0.1-R230", "0.1-R245").replace("0.1-R240", "0.1-R245").replace("0.1-R241", "0.1-R245").replace("0.1-R242", "0.1-R245").replace("0.1-R243", "0.1-R245").replace("0.1-R244", "0.1-R245")
    )

    # R245: a ação nativa do núcleo não pode forçar reload/ativação durante atendimento.
    old_activate = "async function pEe(e=globalThis.navigator?.serviceWorker){"
    if html.count(old_activate) != 1:
        raise RuntimeError("Ponto de atualização do núcleo mudou; revise a guarda.")
    html = html.replace(old_activate, old_activate + "if(typeof window.egProUpdateBlocked!==\"function\"||await window.egProUpdateBlocked())return\"blocked\";", 1)
    old_action = 'r === `activated` || r === `checked` ? location.reload() : setUpdMsg(`A atualização ainda está em preparação.`);'
    if html.count(old_action) != 1:
        raise RuntimeError("Ação Sobre e atualizações não localizada.")
    html = html.replace(old_action, 'if(r === `blocked` || await window.egProUpdateBlocked()) setUpdMsg(`Conclua ou cancele o atendimento ativo antes de atualizar.`); else if(r === `activated`) location.reload(); else if(r === `checked`) setUpdMsg(`Nenhuma atualização em espera.`); else setUpdMsg(`A atualização ainda está em preparação.`);', 1)

    css_path = os.path.join(MOD_DIR, CSS_MODULE)
    with open(css_path, "r", encoding="utf-8") as f:
        css_code = f.read()

    js_parts = []
    for mod in JS_MODULES:
        p = os.path.join(MOD_DIR, mod)
        with open(p, "r", encoding="utf-8") as f:
            js_parts.append(
                f.read()
                .replace("0.1-R175", "0.1-R245")
                .replace("0.1-R180", "0.1-R245")
                .replace("0.1-R185", "0.1-R245")
                .replace("0.1-R190", "0.1-R245")
                .replace("0.1-R198", "0.1-R245")
                .replace("0.1-R199", "0.1-R245").replace("0.1-R200", "0.1-R245").replace("0.1-R201", "0.1-R245").replace("0.1-R205", "0.1-R245").replace("0.1-R216", "0.1-R245").replace("0.1-R230", "0.1-R245").replace("0.1-R240", "0.1-R245").replace("0.1-R241", "0.1-R245").replace("0.1-R242", "0.1-R245").replace("0.1-R243", "0.1-R245").replace("0.1-R244", "0.1-R245")
            )
    js_code = "\n".join(js_parts)

    if "/*__EG_R175_CSS__*/" not in html or "/*__EG_R175_JS__*/" not in html:
        raise RuntimeError("Marcadores de injeção ausentes no template base.")

    # Biblioteca PDF local, sem dependência de rede; licença MIT em source/vendor.
    with open(os.path.join(HERE,"vendor","jspdf.umd.min.js"), encoding="utf-8") as f:
        vendor=f.read().replace("</script","<\\/script")
    html=html.replace("</head>","<script>"+vendor+"</script>\n</head>",1)
    html = compact_html(html)
    html = html.replace("/*__EG_R175_CSS__*/", css_code, 1)
    html = html.replace("/*__EG_R175_JS__*/", js_code, 1)
    return html


def build(output_path: str, pwa_output_path: str = None):
    portable_html = compile_core_html()
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(portable_html)

    sha_portable = hashlib.sha256(portable_html.encode("utf-8")).hexdigest()
    print(f"Build R245 Portátil concluído: {output_path}")
    print(f"  Tamanho: {len(portable_html.encode('utf-8')):,} bytes")
    print(f"  SHA-256: {sha_portable}")

    sha_pwa = None
    if pwa_output_path:
        if "</head>" not in portable_html or "</body>" not in portable_html:
            raise RuntimeError("Tags </head> ou </body> ausentes para injeção PWA.")
        pwa_html = portable_html.replace("</head>", PWA_HEAD_SNIPPET, 1)
        idx = pwa_html.rfind("</body>")
        pwa_html = pwa_html[:idx] + PWA_SW_SNIPPET + pwa_html[idx + len("</body>"):]
        os.makedirs(os.path.dirname(os.path.abspath(pwa_output_path)), exist_ok=True)
        with open(pwa_output_path, "w", encoding="utf-8") as f:
            f.write(pwa_html)
        sha_pwa = hashlib.sha256(pwa_html.encode("utf-8")).hexdigest()
        print(f"Build R245 PWA concluído: {pwa_output_path}")
        print(f"  Tamanho: {len(pwa_html.encode('utf-8')):,} bytes")
        print(f"  SHA-256: {sha_pwa}")
        print(f"  Delta Portátil->PWA: +{len(pwa_html.encode('utf-8')) - len(portable_html.encode('utf-8'))} bytes (manifest + ícones + registro SW seguro)")

    return sha_portable, sha_pwa


def main():
    parser = argparse.ArgumentParser(description="Compila o EvoluGym Professional 2.0 (0.1-R245).")
    parser.add_argument(
        "-o", "--output",
        default=os.path.join(HERE, "EvoluGym-Professional-R245-EXECUTAVEL.html"),
        help="Caminho do HTML portátil de saída",
    )
    parser.add_argument(
        "--pwa-output",
        default=None,
        help="Caminho opcional do index.html para o pacote PWA",
    )
    args = parser.parse_args()
    build(args.output, args.pwa_output)


if __name__ == "__main__":
    main()
