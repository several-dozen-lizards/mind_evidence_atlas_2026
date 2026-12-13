from pathlib import Path
import json
root=Path(__file__).parent
data={p.stem:json.loads(p.read_text()) for p in sorted((root/'data').glob('*.json'))}
systems={s['key'] for s in data['systems']}
criteria={c['id'] for c in data['criteria']}
assert len(systems)==len(data['systems']) and len(criteria)==len(data['criteria'])
for k,row in data['baseline'].items():
 assert k in criteria and len(row)==8 and set(row)<=systems
 for v in row.values(): assert set(v['refs'])<=data['sources'].keys()
for key,history in data['revisions'].items():
 s,c=key.split('.')
 assert s in systems and c in criteria and history==sorted(history,key=lambda x:x['date'])
 for v in history:
  assert v['score'] in ('0','1','2','3','?','U','NA') and v['confidence'] in 'ABCDU'
  assert set(v['refs'])<=data['sources'].keys()
page=(root/'src/page.html').read_text().replace('/*CSS*/',(root/'src/style.css').read_text()).replace('/*APP*/',(root/'src/app.js').read_text())
(root/'index.html').write_text(page.replace('/*DATA*/',json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')))
