"""Rebuild Arduino flash assets and the self-contained phone preview."""
import base64
import hashlib
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
web = root / "web"
types = {".js":"text/javascript", ".css":"text/css", ".html":"text/html; charset=utf-8",
         ".webmanifest":"application/manifest+json", ".svg":"image/svg+xml", ".png":"image/png"}
files = sorted(x for x in web.iterdir() if x.suffix in types)
version = hashlib.sha256(b"".join(p.read_bytes() for p in files if p.name!="sw.js")).hexdigest()[:14]
arrays, rows = [], []
for i, p in enumerate(files):
    data = p.read_bytes()
    if p.name=="sw.js":
        data=data.replace(b"riderheat-shell-v1",("riderheat-shell-"+version).encode())
    chunks = [",".join(str(v) for v in data[k:k+24]) for k in range(0,len(data),24)]
    arrays.append(f"static const unsigned char asset{i}[] PROGMEM={{\n"+",\n".join(chunks)+"\n};")
    url = "/" if p.name=="index.html" else "/"+p.name
    rows.append(f'  {{"{url}","{types[p.suffix]}",asset{i},sizeof(asset{i})}}')
header = "#pragma once\n" + "\n".join(arrays) + "\nstruct WebAsset {const char* path;const char* mime;const unsigned char* data;size_t size;};\n"
(root/"RiderHeat"/"WebAssets.h").write_text(header+"static const WebAsset WEB_ASSETS[]={\n"+",\n".join(rows)+"\n};\n",encoding="ascii")
images = {p.name:"data:"+types[p.suffix]+";base64,"+base64.b64encode(p.read_bytes()).decode() for p in files if p.suffix==".svg"}
html=(web/"index.html").read_text(encoding="utf8")
html=re.sub(r'<link rel="(?:manifest|apple-touch-icon)"[^>]*>',"",html)
html=html.replace('<link rel="stylesheet" href="style.css">',"<style>"+(web/"style.css").read_text(encoding="utf8")+"</style>")
for name, data in images.items():
    html=html.replace('src="'+name+'"','src="'+data+'"').replace('url("'+name+'")','url("'+data+'")')
js=(web/"app.js").read_text(encoding="utf8").replace('const demo = location.protocol', 'const demo = true || location.protocol',1)
html=html.replace('<script defer src="app.js"></script>',"<script>"+js+"</script>")
(root/"RiderHeat_Preview.html").write_text(html,encoding="utf8")
