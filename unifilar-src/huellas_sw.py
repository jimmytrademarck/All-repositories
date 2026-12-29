"""Pone en cada sw.js una versión de caché sacada del contenido de sus archivos (así el iPad recoge la versión nueva)."""
import hashlib, json, re, sys, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
def files_of(sw):
    s = open(sw, encoding='utf-8').read()
    return s, json.loads(re.search(r'const FILES = (\[.*?\]);', s).group(1))
def digest(sw):
    s, files = files_of(sw); base = os.path.dirname(sw); h = hashlib.sha256()
    for f in files:
        p = os.path.join(base, f[2:] if f.startswith('./') else f)
        if p.endswith('/'): p += 'index.html'
        h.update(f.encode()); h.update(open(p, 'rb').read())
    return h.hexdigest()[:10]
for sw in sys.argv[1:]:
    sw = os.path.abspath(sw if os.path.isabs(sw) or os.path.exists(sw) else os.path.join(ROOT, sw)); s, _ = files_of(sw)
    old = re.search(r'const CACHE = "([^"@]+)@([0-9a-f]+)";', s); new = digest(sw)
    if old.group(2) != new:
        s = s.replace(old.group(0), f'const CACHE = "{old.group(1)}@{new}";'); open(sw, 'w', encoding='utf-8').write(s)
    print(sw.replace(ROOT + '/', ''), old.group(2), '→', new)
