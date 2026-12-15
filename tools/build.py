#!/usr/bin/env python3
"""Buduje aplikację ze źródeł w src/.

Wynik:
  dist/dziennik-silowy.html  — wersja do artefaktu w Claude (bez <head>, Claude dokłada szkielet)
  index.html, sw.js, manifest*.webmanifest, ikony (w katalogu głównym) — wersja instalowana, GitHub Pages

Użycie: python3 tools/build.py
"""
import datetime, json, os, shutil, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding="utf8").read()
wr = lambda p, s: open(os.path.join(ROOT, p), "w", encoding="utf8").write(s)

# numer wersji: kolejny numer commita + data budowania (widoczny w Więcej → O aplikacji)
try:
    n = int(subprocess.check_output(["git", "-C", ROOT, "rev-list", "--count", "HEAD"], text=True).strip()) + 1
except Exception:
    n = 0
import base64
MASCOT = "data:image/png;base64," + base64.b64encode(open(os.path.join(ROOT, "assets/logo-small.png"), "rb").read()).decode()
STORK = "data:image/png;base64," + base64.b64encode(open(os.path.join(ROOT, "assets/stork-small.png"), "rb").read()).decode()
VERSION = f"0.{n} ({datetime.date.today().strftime('%d.%m.%Y')})"
body = rd("src/template.html").replace("/*CSS*/", rd("src/style.css")).replace("/*ENGINE*/", rd("src/engine.js")).replace("/*STARTER*/", rd("src/starter.js")).replace("/*APP*/", rd("src/app.js").replace("/*VERSION*/", VERSION).replace("/*MASCOT*/", MASCOT).replace("/*STORK*/", STORK))

# 1. artefakt w Claude
os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)
wr("dist/dziennik-silowy.html", body)

# 2. wersja instalowana (PWA) w katalogu głównym repozytorium
wr("index.html", rd("src/pwa/head.html") + body + rd("src/pwa/tail.html"))
shutil.copy(os.path.join(ROOT, "src/pwa/sw.js"), os.path.join(ROOT, "sw.js"))
for f in ("icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"):
    shutil.copy(os.path.join(ROOT, "assets", f), os.path.join(ROOT, f))
# Android bierze kolor dolnego paska z manifestu, więc jeden manifest na kolor tła stylu (wspólne "id")
for fname, color in [("manifest.webmanifest", "#eef1f5"), ("manifest-dark.webmanifest", "#0e1116"),
                     ("manifest-pomost.webmanifest", "#0a0a0b"), ("manifest-brand.webmanifest", "#f4f5f7"),
                     ("manifest-brand-dark.webmanifest", "#0A0A0C")]:
    with open(os.path.join(ROOT, fname), "w", encoding="utf8") as fh:
        json.dump({
            "id": "./", "name": "Storklift", "short_name": "Storklift", "lang": "pl",
            "start_url": "./", "scope": "./", "display": "standalone",
            "background_color": color, "theme_color": color,
            "icons": [
                {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
                {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
                {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            ],
        }, fh, ensure_ascii=False, indent=1)
# 3. łącznik dla Claude: silnik obliczeń jako moduł dla funkcji na serwerze Supabase (server/storklift-mcp)
#    i strona logowania przy łączeniu (claude.html na GitHub Pages)
wr("server/storklift-mcp/engine.js", "// WYGENEROWANE z src/engine.js przez tools/build.py — nie edytuj ręcznie\n" + rd("src/engine.js") + "\nexport default Engine;\n")
# biblioteka ćwiczeń dla łącznika (narzędzia „biblioteka” i „utworz_plan”): same nazwy i partie, wyciągnięte z src/starter.js przez node
import subprocess, json as _json
_lib = subprocess.run(["node", "-e", "const fs=require('fs');const Starter=new Function(fs.readFileSync('src/starter.js','utf8')+';return Starter;')();const L=Starter.library();process.stdout.write(JSON.stringify({MUSCLES:Starter.MUSCLES,LIB:Object.values(L).map(x=>[x.id,x.name,x.family,x.muscle,x.comp?1:0,x.bw?1:0,x.sec])}))"], capture_output=True, text=True, check=True).stdout
_d = _json.loads(_lib)
wr("server/storklift-mcp/library.js", "// WYGENEROWANE z src/starter.js przez tools/build.py — nie edytuj ręcznie\n// [id, nazwa, rodzina, partia, bój startowy, masa ciała, mięśnie asystujące]\nexport default {\n  MUSCLES: " + _json.dumps(_d["MUSCLES"], ensure_ascii=False) + ",\n  LIB: [\n" + ",\n".join("    " + _json.dumps(r, ensure_ascii=False) for r in _d["LIB"]) + ",\n  ],\n};\n")
wr("claude.html", rd("src/pwa/claude.html"))
print("zbudowano: dist/dziennik-silowy.html", len(body), "B; index.html", os.path.getsize(os.path.join(ROOT, "index.html")), "B")
