"""Valide la banque puis produit le catalogue léger de chargement par section.

Les JSON canoniques restent dans dist/data. Aucune réponse n'est dupliquée dans
un bundle JavaScript : le navigateur ne charge que les sections demandées.
"""
import json,pathlib,sys,collections
root=pathlib.Path(__file__).resolve().parents[1]
order='rh c cpp csharp java python javascript typescript php sql bash html css react angular vue nodejs laravel django rest-api power-bi excel pandas machine-learning data-engineering postgresql redis git docker kubernetes linux ci-cd aws-azure reseaux cybersecurite'.split()
sections=[json.loads(p.read_text()) for p in (root/'dist/data').glob('*.json') if p.name!='clubs.json']
sections.sort(key=lambda s:order.index(s['id']) if s['id'] in order else 999)
if '--complete' in sys.argv:
 assert set(order).issubset({s['id'] for s in sections}), 'Sections manquantes'
ids=set();catalog=[]
for s in sections:
 assert isinstance(s['questions'],list) and len(s['questions'])>=1,(s['id'],'Section vide')
 if '--complete' in sys.argv and s['id'] in order:
  assert len(s['questions'])>=100,(s['id'],len(s['questions']))
 assert isinstance(s['id'],str) and s['id'] and all(c.isalnum() or c=='-' for c in s['id'])
 questions=set()
 for q in s['questions']:
  assert q['id'] not in ids,q['id'];ids.add(q['id'])
  assert q['question'].strip() and len(q['answer'].strip())>20,q
  assert isinstance(q.get('code',''),str),q
  assert q['level'] in ['Débutant','Intermédiaire','Avancé'],q
  key=q['question'].casefold().strip()
  assert key not in questions,(s['id'],key);questions.add(key)
 catalog.append({key:s[key] for key in ('id','title','category')}|{'count':len(s['questions']),'ids':[q['id'] for q in s['questions']]})
out=root/'dist/entretiens';out.mkdir(exist_ok=True)
(out/'catalog.json').write_text(json.dumps({'version':1,'total':len(ids),'sections':catalog},ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(sections)} sections / {len(ids)} questions ; catalogue léger généré')
