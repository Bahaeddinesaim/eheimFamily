"""Assemble le site statique, valide les données et actualise le référencement.

SITE_URL est l'origine HTTPS de production, sans chemin (non secrète).
Aucune dépendance externe. Les archives et documents internes ne sont pas publiés.
"""
from pathlib import Path
import os,json,re,shutil,subprocess,sys,html
from urllib.parse import urlsplit
root=Path(__file__).resolve().parents[1];dist=root/'dist'
origin=os.environ.get('SITE_URL','https://atelier-entretien-it.bahaeddine4info.chatgpt.site').rstrip('/')
u=urlsplit(origin)
if u.scheme!='https' or not u.netloc or u.path or u.query or u.fragment or u.username or u.password:
 raise ValueError('SITE_URL doit être une origine HTTPS, sans chemin ni identifiants.')
clubs=json.loads((root/'public/data/clubs.json').read_text())
assert isinstance(clubs,list) and clubs,'Annuaire vide'
seen=set()
for c in clubs:
 assert c['id'] not in seen and re.fullmatch(r'[a-z0-9-]+',c['id']);seen.add(c['id'])
 for k in ('name','description','category','handle','logo','instagram'):assert isinstance(c[k],str) and c[k].strip(),(c['id'],k)
 assert re.fullmatch(r'/public/clubs/[a-z0-9-]+\.(webp|png|jpg|svg)',c['logo']),c['id']
 for k in ('instagram','website'):
  if c.get(k):
   v=urlsplit(c[k]);assert v.scheme=='https' and v.hostname and not v.username and not v.password,(c['id'],k)
(dist/'data').mkdir(exist_ok=True)
shutil.copyfile(root/'public/data/clubs.json',dist/'data/clubs.json')
if (root/'public/clubs').exists():shutil.copytree(root/'public/clubs',dist/'public/clubs',dirs_exist_ok=True)
subprocess.run([sys.executable,str(root/'scripts/build-data.py'),'--complete'],check=True)
for filename in ('README.md','DEPLOIEMENT.md','eheim-family-source.zip','entretien-it-source.zip'):
 (dist/filename).unlink(missing_ok=True)
paths={'index.html':'/','clubs/index.html':'/clubs/','entretiens/index.html':'/entretiens/','guide/index.html':'/guide/','exercices/index.html':'/exercices/','404.html':'/404.html'}
for filename,path in paths.items():
 p=dist/filename;s=p.read_text()
 values={'og:url':origin+path,'og:image':origin+'/assets/og-eheim.jpg'}
 for prop,val in values.items():
  tag=f'<meta property="{prop}" content="{html.escape(val,quote=True)}">'
  pattern=r'<meta\s+property="'+re.escape(prop)+r'"\s+content="[^"]*"\s*/?>'
  if re.search(pattern,s):s=re.sub(pattern,lambda _:tag,s)
  else:s=s.replace('</head>',tag+'</head>')
 tag=f'<link rel="canonical" href="{html.escape(origin+path,quote=True)}">'
 if re.search(r'<link\s+rel="canonical"[^>]*>',s):s=re.sub(r'<link\s+rel="canonical"[^>]*>',lambda _:tag,s)
 else:s=s.replace('</head>',tag+'</head>')
 p.write_text(s)
(dist/'robots.txt').write_text(f'User-agent: *\nAllow: /\nDisallow: /404.html\nSitemap: {origin}/sitemap.xml\n')
locations=''.join(f'<url><loc>{html.escape(origin+p)}</loc></url>' for p in ('/','/clubs/','/entretiens/','/guide/','/exercices/'))
(dist/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+locations+'</urlset>\n')
print(f'Site prêt : {len(clubs)} clubs ; origine SEO {origin}')
