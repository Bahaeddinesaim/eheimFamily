"""Contrôle les exercices et exécute toutes les solutions de référence localement."""
import json, pathlib, subprocess, tempfile, collections, sys
root=pathlib.Path(__file__).resolve().parents[1]
data=json.loads((root/'dist/exercices/catalog.json').read_text())
assert len({x['id'] for x in data})==len(data)
assert collections.Counter(x['language'] for x in data)==dict.fromkeys(['python','c','cpp','javascript'],10)
def norm(s): return s.split()
count=0
with tempfile.TemporaryDirectory() as tmp:
    path=pathlib.Path(tmp)
    for x in data:
        lang=x['language']
        assert x['difficulty'] in ('Débutant','Intermédiaire','Avancé')
        assert len(x['tests'])>=3 and all(x[k] for k in ('title','category','statement','starterCode','solution','explanation'))
        if lang in ('c','cpp'):
            src=path/('code.'+lang); src.write_text(x['solution'])
            cmd=['gcc' if lang=='c' else 'g++','-std=c11' if lang=='c' else '-std=c++17',str(src),'-o',str(path/'program')]
            subprocess.run(cmd,check=True,timeout=20,capture_output=True)
            cmd=[str(path/'program')]
        elif lang=='python':
            cmd=[sys.executable,'-c',x['solution']]
        else:
            shim="const lines=require('fs').readFileSync(0,'utf8').split(/\\r?\\n/);const readline=()=>lines.shift()??'';\n"
            cmd=['node','-e',shim+x['solution']]
        for t in x['tests']:
            p=subprocess.run(cmd,input=t['stdin']+'\n',text=True,capture_output=True,timeout=5)
            assert p.returncode==0 and norm(p.stdout)==norm(t['expected']), (x['id'],t,p.stdout,p.stderr)
            count+=1
print(f'{len(data)} exercices, {count} tests de référence réussis.')
