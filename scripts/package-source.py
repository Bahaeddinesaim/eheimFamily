"""Archive les sources pour sauvegarde locale, sans métadonnées d'hébergement ni récursion.

À lancer après scripts/build-site.py, depuis n'importe quel répertoire.
L'archive privée se trouve hors de dist, dans .private-backups/.
"""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
out = root / '.private-backups' / 'eheim-family-source.zip'
out.parent.mkdir(parents=True, exist_ok=True)
exclude_suffixes = {'.zip', '.tar', '.gz', '.pyc'}
exclude_parts = {'.git', '.openai', '__pycache__', 'node_modules', '.venv', '.vercel', '.netlify'}

with ZipFile(out, 'w', ZIP_DEFLATED) as archive:
    for name in ('README.md', 'DEPLOIEMENT.md', 'vercel.json', 'netlify.toml', '.gitignore'):
        path = root / name
        if path.is_file():
            archive.write(path, name)
    for folder in ('dist', 'public', 'scripts'):
        for path in sorted((root / folder).rglob('*')):
            if not path.is_file() or path == out:
                continue
            if any(part in exclude_parts for part in path.relative_to(root).parts):
                continue
            if path.suffix.lower() in exclude_suffixes or path.name.startswith('.env'):
                continue
            archive.write(path, path.relative_to(root))

with ZipFile(out) as archive:
    bad_entry = archive.testzip()
    if bad_entry:
        raise RuntimeError(f'Archive invalide : {bad_entry}')
print(out)
