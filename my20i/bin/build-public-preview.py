"""Package the public site for /musik-pruebas/web/ with My20i portal links."""

import re
import shutil
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PORTAL = "/musik-pruebas/"
WEB = PORTAL + "web/"


def public_links(text):
    return re.sub(r'(["\x27])(?:\.\./)?(club\.html(?:[?#][^"\x27]*)?|escuela\.html)\1',
                  lambda match: match[1] + public_destination(match[2]) + match[1], text)


def public_destination(value):
    if value.endswith("#nosotros"):
        return WEB + "nosotros.html"
    if value == "escuela.html":
        return PORTAL + "?area=campus"
    return PORTAL + "?area=club"


def homepage():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = html.replace('<meta name="robots" content="index,follow,max-image-preview:large">',
                        '<meta name="robots" content="noindex">\n'
                        '  <meta name="musik-portal-link" content="../">\n'
                        '  <meta name="musik-banners-api" content="../escuela-api.php">')
    html = re.sub(r'<link rel="canonical"[^>]*>\s*', '', html)
    html = re.sub(r'<script src="[^"]*(?:supabase-js|auth-config\.js|auth\.js|payments\.js|brand-admin\.js)[^"]*"></script>\s*', '', html)
    html = re.sub(r'<dialog id="member-modal"[\s\S]*?</dialog>', '', html, count=1)
    html = re.sub(r'<section class="membership section" id="membresias">[\s\S]*?</section>',
                  f'<section class="membership section" id="membresias"><div class="membership-intro">'
                  '<span class="kicker">CLUB MUSIK</span><h2>Entrá al Club.</h2>'
                  '<p>Consultá los planes disponibles. MUSIK habilita el acceso después de confirmar el pago.</p>'
                  f'<a class="btn primary" href="{PORTAL}?area=club">Ingresá al Club →</a></div>'
                  '<div class="plans" id="my20i-public-plans"></div></section>', html, count=1)
    html = re.sub(r'<div class="event-list">[\s\S]*?</div>\s*</section>',
                  f'<a class="btn primary" href="{PORTAL}?area=club">Consultar agenda y reservas →</a></section>', html, count=1)
    return public_links(html)


def about_page():
    source = (ROOT / "club.js").read_text(encoding="utf-8")
    body = source.split("aboutSection.innerHTML = `", 1)[1].split("`;\nclubHero", 1)[0]
    behavior = source.split("const artistButtons =", 1)[1].split("/* Foto oficial", 1)[0]
    behavior = "const aboutSection = document.querySelector('#nosotros');\nconst artistButtons =" + behavior
    nav = (ROOT / "index.html").read_text(encoding="utf-8").split('<header class="topbar', 1)[1].split('</header>', 1)[0]
    nav = '<header class="topbar' + nav + "</header>"
    nav = public_links(nav.replace('href="#inicio"', 'href="index.html"').replace('href="#descargas"', 'href="index.html#descargas"'))
    return f"""<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Nosotros · MUSIK</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&family=Michroma&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="club.css?v=artists-social-5"><link rel="stylesheet" href="theme.css"><link rel="stylesheet" href="public-header.css"><link rel="stylesheet" href="public-tools.css">
</head><body class="club-page">{nav}<main><section class="club-about section" id="nosotros">{body}</section></main>
<script>{behavior}</script><script src="theme.js?v=11"></script><script src="site-extras.js"></script></body></html>
"""


def build(dest):
    dest.mkdir(parents=True, exist_ok=False)
    shutil.copytree(ROOT / "assets", dest / "assets")
    shutil.copytree(ROOT / "programas", dest / "programas")
    for item in (dest / "programas").iterdir():
        if item.suffix == ".html" or item.name == "programa.js":
            item.write_text(public_links(item.read_text(encoding="utf-8")), encoding="utf-8")
    for name in ("styles.css", "club.css", "theme.css", "theme.js", "public-header.css", "public-tools.css",
                 "public-layout.css", "public-language.js", "public-en.json", "public-hardware.css", "light-lilac.css",
                 "nav-state.css", "home-controls-depth.css", "home-persona.css", "home-persona-spacing.css",
                 "site-extras.js", "app.js", "home-slider.css", "shop.html", "shop.css", "shop-filter.css", "shop.js"):
        source = ROOT / name
        if name in ("theme.js", "shop.html"):
            (dest / name).write_text(public_links(source.read_text(encoding="utf-8")), encoding="utf-8")
        else:
            shutil.copyfile(source, dest / name)
    (dest / "index.html").write_text(homepage(), encoding="utf-8")
    (dest / "nosotros.html").write_text(about_page(), encoding="utf-8")
    (dest / "escuela.html").write_text(f'<meta http-equiv="refresh" content="0; url={PORTAL}?area=campus">'
                                      f'<a href="{PORTAL}?area=campus">Campus alumnos</a>', encoding="utf-8")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
