"""Zip the verified standalone workspace alongside editable source, omitting machine-local files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
root = Path(__file__).resolve().parents[1]
app = root / 'dist-offline/index.html'
qa = json.loads((root / 'evidence/browser-results.json').read_text())
if qa['app'] != app.as_uri() or qa['errors'] or qa['net'] or not qa['results'] or not app.is_file():
    raise SystemExit('A passing offline browser run and production build are required.')
items = ['LICENSE', 'README.md', 'PRODUCT.md', 'DESIGN.md', 'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts']
for name in ['src', 'docs', 'tests', 'scripts']:
    items += [str(f.relative_to(root)) for f in sorted((root/name).rglob('*')) if f.is_file() and not any(s.startswith('.') or s=='__pycache__' for s in f.relative_to(root).parts)]
output = root/'CargoPulse.zip'
with ZipFile(output, 'w', ZIP_DEFLATED, compresslevel=7) as z:
    z.write(app, 'CargoPulse/index.html')
    z.write(root/'LICENSE', 'CargoPulse/LICENSE')
    for item in items:
        z.write(root/item, 'CargoPulse/source/'+item)
    for item in ['browser-results.json','workspace-1440.png']:
        z.write(root/'evidence'/item, 'CargoPulse/verification/'+item)
with ZipFile(output) as z:
    assert z.testzip() is None and 'CargoPulse/source/src/App.tsx' in z.namelist()
print(f'{output} ({output.stat().st_size:,} bytes)')
