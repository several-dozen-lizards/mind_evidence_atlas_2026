'use strict'
const {systems:S,criteria:C,sources:R,baseline:B,revisions:V}=data
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const sys=k=>S.find(s=>s.key===k), crit=id=>C.find(c=>c.id===id)
const opts=(items,value)=>items.map(x=>{let [k,n]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(n)+'</option>'}).join('')
const btn=(name,id)=>'<button id="'+id+'">'+name+'</button>'
const select=(id,items,v,label=id)=>'<select aria-label="'+label+'" id="'+id+'">'+opts(items,v)+'</select>'
const main=$('main'), dialog=$('dialog')
function modal(html){$('article').innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
function download(name,x){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([typeof x==='string'?x:JSON.stringify(x,null,2)],{type:name.endsWith('csv')?'text/csv':'application/json'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
let notebook={edits:{},runs:[],judgments:[],episodes:[]}
try{notebook=JSON.parse(localStorage.getItem('atlas-2'))||notebook}catch{}
function save(){try{localStorage.setItem('atlas-2',JSON.stringify(notebook))}catch{alert('Browser storage blocked. Export your notebook before closing.')}}
const date=()=>new Date().toISOString().slice(0,10)
const citation=k=>R[k]?'<li>['+R[k].tag+'] <a target="_blank" rel="noopener" href="'+esc(R[k].url)+'">'+esc(R[k].label)+'</a></li>':''
const link=u=>/^https?:\/\//.test(u)?'<a href="'+esc(u)+'" target="_blank" rel="noopener">Review source ↗</a>':''
const historyFor=k=>[...V[k]||[],...notebook.edits[k]||[]]
const groups=[...new Set(C.map(c=>c.group))]
const empirical=C.filter(c=>!isLens(c))
const scores=[['U','U · Unassessed'],['?','? · Inconclusive'],['0','0 · Evidence against'],['1','1 · Limited'],['2','2 · Substantial'],['3','3 · Robust'],['NA','N/A · Inapplicable']]
const grades=['U · Unknown','D · Design or theory','C · Indirect','B · Direct','A · Replicated convergence'].map(x=>[x[0],x])
const modes=['Unmeasured','Limited','Indirect','Task','Calibrated']
let columns=['human','pigeon','doc','llm','jnaiq','aneural','reed'],query='',group='',filter='',era='latest',page='Atlas'
function isLens(c){return c.group.startsWith('Cross-cultural')}
function cell(s,c){
 let key=s.key+'.'+c.id,old=B[c.id]?.[s.key],entries=historyFor(key)
 let v=era==='baseline'?null:era==='edition'?V[key]?.at(-1):entries.at(-1)
 if(v)return {...v,key,old,status:'Reviewed'}
 if(old)return {key,old,status:'Legacy',score:old.display,confidence:'U',detect:'Unmeasured',refs:old.refs,support:old.note}
 return {key,status:'Open',score:'U',confidence:'U',detect:'Unmeasured',refs:[]}
}
function display(v){return v.status==='Legacy'?v.score:v.score+('0123'.includes(v.score)?' · '+v.confidence:'')}
function color(v){return v.status==='Legacy'?'legacy':v.score==='?'?'mixed':/^\d$/.test(v.score)?'s'+v.score:'unknown'}
function matches(v){
 switch(filter){
 case 'Direct citation':return v.refs.length||v.url
 case 'Mechanistic':return v.refs.some(k=>R[k].tag.includes('M'))||v.type==='Mechanistic'
 case 'Disputed':return v.disputed
 case 'Replicated':return v.replicated
 case 'Unassessed':return v.status==='Open'||v.score==='U'
 case 'Reviewed':return v.status==='Reviewed'
 case 'Inconclusive':return v.score==='?'
 default:return true
 }}
let technical=false
let results=[]
function table(){
 const obs=page==='Detectability', cols=columns.map(sys)
 results=[]
 let rows=empirical.filter(c=>(!group||c.group===group)&&(c.criterion+' '+c.note+' '+c.group).toLowerCase().includes(query.toLowerCase())).map(c=>{
 let cells=cols.map(s=>{
 let v=cell(s,c)
 if(!matches(v))return '<td></td>'
 results.push({system:s.name,criterion:c.criterion,...v})
 let label=obs?v.detect:display(v),title=s.name+' · '+c.criterion+' · '+label+' · '+v.status
 return '<td><button data-key="'+v.key+'" class="'+(obs?['unknown','s0','s1','s2','s3'][modes.indexOf(v.detect)]:color(v))+'" aria-label="'+esc(title)+'" title="'+esc(title+' — '+(v.support||c.note))+'">'+esc(label)+(v.refs.length||v.url?' •':'')+'</button></td>'
 })
 return cells.some(x=>x.includes('button'))?'<tr><th scope="row">'+esc(c.criterion)+'<span>'+esc(technical?c.note:c.group.split(' —')[0])+'</span></th>'+cells.join('')+'</tr>':''
 }).join('')
 $('#count').textContent=results.length+' cells · '+results.filter(v=>v.status==='Reviewed').length+' reviewed · '+results.filter(v=>v.status==='Legacy').length+' historical'
 $('#matrix').innerHTML=rows?'<table><thead><tr><th>Criterion</th>'+cols.map(s=>'<th scope="col">'+esc(s.name)+'<span>'+esc(s.access)+'</span></th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>':'<section>No matching entries in these columns. Change the filters or add systems.</section>'
}
function atlas(){
 const obs=page==='Detectability'
 main.innerHTML=(obs?'<h2>Could this test see it?</h2><p>Read each cell as a property of a method under specified conditions. Unmeasured means we have no method assessment here.</p><details open><summary>Command following · paired observations</summary><div class="grid">'+[[60,241,'No observable bedside response'],[43,112,'Observable bedside response']].map(([a,b,t])=>'<div>'+t+'<div class="progress"><i style="width:'+100*a/b+'%"></i></div><b>'+a+' / '+b+' detected on imaging</b> · '+(b-a)+' undetected</div>').join('')+'</div>These are observed detection fractions in two different groups. Neither estimates the prevalence of consciousness. <ul>'+citation('cmd')+'</ul></details>':'<h2>What can we demonstrate?</h2><p>Compare evidence for particular capacities. Open a cell to inspect the claim, challenge it or record a review.</p>')+
 '<div class="bar">'+btn('Systems · '+columns.length,'choose')+btn(technical?'Compact rows':'Definitions','definitions')+'<input type="search" id="q" aria-label="Search criteria" placeholder="Find a criterion…" value="'+esc(query)+'">'+select('group',[['','All sections'],...groups.filter(g=>!g.startsWith('Cross-cultural')).map(g=>[g,g.split(' —')[0]])],group)+select('filter',[['','All evidence'],'Reviewed','Direct citation','Mechanistic','Disputed','Replicated','Unassessed','Inconclusive'],filter)+select('era',[['latest','Latest + notebook'],['edition','13 Dec 2026'],['baseline','29 Nov 2026']],era)+btn('Reset','reset')+'</div>'+
 (obs?'<p class="hint">Limited · known blind spots　 Indirect · proxy　 Task · observable task performance　 Calibrated · validated detection procedure</p>':'<div>'+scores.map(([k,n])=>'<span class="chip '+color({score:k})+'">'+n+'</span>').join('')+' <span class="chip legacy">Original scale</span> <span class="hint">• linked source　 Letters indicate confidence</span></div>')+
 '<div class="bar"><small id="count"></small>'+btn('CSV','csv')+btn('JSON','json')+'</div><div class="scroll" id="matrix"></div>'
 $('#matrix').onclick=e=>{if(e.target.dataset.key)openCell(e.target.dataset.key)}
 $('#definitions').onclick=()=>{technical=!technical;atlas()}
 $('#choose').onclick=choose
 $('#q').oninput=e=>{query=e.target.value;table()}
 $('#group').onchange=e=>{group=e.target.value;table()}
 $('#filter').onchange=e=>{filter=e.target.value;table()}
 $('#era').onchange=e=>{era=e.target.value;table()}
 $('#reset').onclick=()=>{query=group=filter='';era='latest';atlas()}
 $('#json').onclick=()=>download('assessments.json',{era,results,sources:R})
 $('#csv').onclick=()=>{
 function fractions(x){
 return [['hit','positive','known positives detected'],['falseAlarm','negative','known negatives flagged']].map(([a,b,name])=>+x[b]>0&&x[a]!==''?'<p>'+esc(x[a])+' / '+esc(x[b])+' '+name+' · '+(100*x[a]/x[b]).toFixed(1)+'%<br>'+ (+x[b]-x[a])+' unflagged</p>':'').join('')
}
const counts='<fieldset><legend>Optional detection audit</legend><p>Use an independent reference for the same task. Leave unavailable counts blank.</p>'+[['positive','Reference positives'],['hit','Detected among positives'],['negative','Reference negatives'],['falseAlarm','Flagged among negatives']].map(([k,t])=>'<label>'+t+' <input type="number" min="0" name="'+k+'"></label>').join('')+'<div id="preview"></div></fieldset>'
const fields='key system criterion status score confidence detect refs url support against up down date reviewer method version reason positive hit negative falseAlarm'.split(' ')
 const quote=x=>'"'+String(x??'').replace(/^([=+@\-\t\r])/,"'$1").replaceAll('"','""')+'"'
 download('assessments.csv',[fields,...results.map(r=>fields.map(f=>r[f]))].map(a=>a.map(quote).join(',')).join('\r\n'))}
 table()
}
function choose(){
 modal('<h2>Pin systems</h2><p>Checked systems stay in the comparison. Choose one or more. Newly added systems appear on the right.</p>'+btn('Clear selection','clear')+' '+btn('Apply','apply')+[...new Set(S.map(s=>s.family))].map(f=>'<h3>'+f+'</h3>'+S.filter(s=>s.family===f).map(s=>'<label><input type="checkbox" value="'+s.key+'" '+(columns.includes(s.key)?'checked':'')+'> '+s.name+'</label>').join('')).join(''))
 $('#clear').onclick=()=>all('article input').forEach(i=>i.checked=false)
 $('#apply').onclick=()=>{const a=all('article input:checked').map(i=>i.value);if(!a.length)return alert('Select at least one system.');columns=[...new Set([...columns.filter(k=>a.includes(k)),...a])];dialog.close();atlas()}
}
function fractions(x){
 return [['hit','positive','known positives detected'],['falseAlarm','negative','known negatives flagged']].map(([a,b,name])=>+x[b]>0&&x[a]!==''?'<p>'+esc(x[a])+' / '+esc(x[b])+' '+name+' · '+(100*x[a]/x[b]).toFixed(1)+'%<br>'+ (+x[b]-x[a])+' unflagged</p>':'').join('')
}
const counts='<fieldset><legend>Optional detection audit</legend><p>Use an independent reference for the same task. Leave unavailable counts blank.</p>'+[['positive','Reference positives'],['hit','Detected among positives'],['negative','Reference negatives'],['falseAlarm','Flagged among negatives']].map(([k,t])=>'<label>'+t+' <input type="number" min="0" name="'+k+'"></label>').join('')+'<div id="preview"></div></fieldset>'
const fields={support:'Supporting observation',against:'Counterevidence or competing account',up:'What would raise this assessment?',down:'What would lower it?',method:'Detection method, conditions and blind spots',version:'Version, cohort or system boundary',reason:'Reason for revision'}
function openCell(key){
 const [a,b]=key.split('.'),s=sys(a),c=crit(b)
 if(!s||!c||isLens(c))return
 const v=cell(s,c),old=v.old
 const issue='https://github.com/several-dozen-lizards/mind_evidence_atlas_2026/issues/new?title='+encodeURIComponent(s.name+' / '+c.criterion)+'&body='+encodeURIComponent(key+'\nFinding and conditions\n\nSource URL\n\nProposed revision and competing explanation\n')
 const path='#cell/'+key
 history.replaceState(null,'',path)
 modal('<small>'+esc(s.name)+'　 /　 '+v.status+'</small><h2>'+esc(c.criterion)+'</h2><p>'+esc(c.note)+'</p><p class="hint">'+esc(s.context)+'</p><div class="bar"><b class="chip '+color(v)+'">'+display(v)+'</b> Detection · '+v.detect+' '+btn('Copy link','copy')+' <a href="'+issue+'" target="_blank" rel="noopener">Submit counterevidence ↗</a></div>'+
 (v.status==='Legacy'?'<p class="warning">November scale. Zero meant no demonstration. Ranges combined variation and uncertainty. Confidence was ungraded.</p>':'')+
 (v.status==='Open'?'<p>No assessment recorded. A blank entry says nothing about capacity.</p>':'')+
 fractions(v)+Object.entries(fields).map(([k,t])=>v[k]?'<p><b>'+t+'</b><br>'+esc(v[k])+'</p>':'').join('')+
 (v.status==='Reviewed'?'<p>'+esc(v.reviewer)+' · '+esc(v.date)+' · confidence '+esc(grades.find(g=>g[0]===v.confidence)?.[1])+'</p>':'')+
 '<ul>'+v.refs.map(citation).join('')+'</ul>'+link(v.url)+
 (!v.refs.length&&!v.url?'<p>No direct source attached.</p>':'')+
 (v.status==='Reviewed'&&old?'<p class="hint">Earlier rating · '+esc(old.display)+' on the original scale</p>':'')+
 '<details><summary>Full revision history · including later entries</summary>'+
 (old?'<p>29 Nov 2026 · '+esc(old.display)+' '+esc(old.note)+'</p><ul>'+old.refs.map(citation).join('')+'</ul>':'')+
 historyFor(key).map(x=>'<p>'+esc(x.date)+' · '+esc(x.score)+' · '+esc(x.reviewer)+'<br>'+esc(x.reason||'')+'<br>'+esc(x.support)+'<br>'+esc(x.against)+'<br>'+esc(x.method)+' '+link(x.url)+'</p>').join('')+'</details>'+
 '<details><summary>Record a local review</summary><form id="review"><p>Appends to Latest. Cite the actual test or artifact. The original data stays intact.</p>'+
 select('score',scores,v.status==='Reviewed'?v.score:'U')+select('grade',grades,v.confidence)+select('detect',modes,v.detect)+select('type',['Behavioral','Mechanistic','Engineering','Review','Other'])+
 Object.entries(fields).map(([k,t])=>'<label>'+t+'<textarea name="'+k+'" required>'+esc(v.status==='Reviewed'?v[k]:'')+'</textarea></label>').join('')+
 counts+'<label>Source URL <input type="url" required pattern="https?://.+" name="url" value="'+esc(v.url||R[v.refs[0]]?.url)+'"></label><label>Reviewer <input required name="reviewer"></label><label><input type="checkbox" name="disputed"> Disputed</label><label><input type="checkbox" name="replicated"> Independently replicated</label><button>Save review</button></form></details>')
 $('#copy').onclick=async e=>{try{await navigator.clipboard.writeText(location.href);e.target.textContent='Copied'}catch{prompt('Cell address',location.href)}}
 $('#review').oninput=e=>$('#preview').innerHTML=fractions(Object.fromEntries(new FormData(e.currentTarget)))
 $('#review').onsubmit=e=>{
 e.preventDefault()
 let x=Object.fromEntries(new FormData(e.target))
 x={...x,score:$('#score').value,confidence:$('#grade').value[0],detect:$('#detect').value,type:$('#type').value,date:date(),refs:[]}
 for(const [n,k] of [['positive','hit'],['negative','falseAlarm']]){
 if((x[n]||x[k])&&(!+x[n]||x[k]===''||+x[k]>+x[n]))return alert('Supply a positive denominator and a valid count for each completed pair.')
 }
 if(x.confidence==='A'&&!x.replicated)return alert('Grade A requires independent replication.')
 ;(notebook.edits[key]??=[]).push(x);save();era='latest';atlas();openCell(key)
 }
}
const theories=[
 ['Functionalism','Which causal roles recur across different implementations?','7 10 56 64','Would a structurally different realization pass the same interventions?'],
 ['Biological naturalism','Which causal powers of living tissue matter?','3 16 53 56','Does simulation preserve the relevant physical powers?'],
 ['Higher-order theories','Can the system represent being in a mental state?','10 11 27','How do we distinguish monitoring from reporting a learned label?'],
 ['Global workspace','What gains broad access across specialized processes?','5 6 7 8','Is access sufficient for experience?'],
 ['Enactivism','How does autonomous action constitute cognition?','15 16 53 70','What counts as self-maintaining activity?'],
 ['Extended mind','When does an external resource become part of thinking?','54 58 62 82','Would removing it disrupt the process or just deprive it of input?'],
 ['Process philosophy','What organization persists through change?','28 59 63 84','Where does a new process begin?'],
 ['Relational personhood','Which relationships sustain recognition and obligation?','28 31 58','Whose recognition matters, and to whom?'],
 ['Buddhist no-self lens','Which events form a causal succession?','28 59 88','What breaks continuity between branches?'],
 ['Jain lens','What significance attaches to life and sensing?','17 21 23','What would a particular account require for living status?'],
 ['Substance dualism','What could link observable activity to an immaterial subject?','1 2','Behavior alone may leave that link open.'],
 ['Illusionism','How are judgments about experience produced?','10 13 27','Can the account explain systematic errors in self-description?'],
 ['Panpsychism','How might basic experiential properties combine?','1 55 56','What individuates one subject?']]
const lensRefs=['akan chinesemind','akan chineseethics','akan','chineseethics','chinesemind','buddhistmind','buddhistmind','buddhistmind','whakapapa','whakapapa','whakapapa','jaina whakapapa','jaina','jaina','taklif','taklif','akan whakapapa']
function lenses(){
 main.innerHTML='<h2>What counts as a mind?</h2><p>Compare two interpretations. These editorial prompts identify relevant observations. They assign no weights or verdicts.</p><div class="bar">'+['left','right'].map((id,i)=>select(id,theories.map(t=>t[0]),theories[i?5:0][0])).join('')+'</div><div id="compare" class="grid"></div><h2>Traditions &amp; relationships</h2><p>Original summaries are starting points. Sources cover particular strands only. The application questions belong to this atlas.</p>'+select('subject',S.map(s=>[s.key,s.name]),'reed')+'<div id="trad" class="grid"></div>'
 function redraw(){
 const pair=['left','right'].map(k=>theories.find(t=>t[0]===$('#'+k).value))
 $('#compare').innerHTML=pair.map(([name,q,ids,limit],i)=>'<section><h3>'+name+'</h3><p>'+q+'</p>'+ids.split(' ').map(id=>'<span class="chip '+(pair[1-i][2].split(' ').includes(id)?'s2':'unknown')+'">'+crit('r'+id).criterion+'</span>').join('')+'<p>'+limit+'</p><small>Green marks shared questions</small></section>').join('')
 }
 $('#left').onchange=$('#right').onchange=redraw;redraw()
 function tradition(){
 let s=sys($('#subject').value)
 $('#trad').innerHTML=C.filter(isLens).map((c,i)=>'<section><h3>'+esc(c.criterion)+'</h3><p>'+esc(c.note)+'</p><p class="accent">For '+s.name+', '+['who recognizes whom?','how would responsibility develop?','what protection precedes achievement?','which duties run both ways?','what role does embodiment play?','which processes change together?','what causes the next state?','which dependencies sustain the system?','who can speak to its genealogy and place?','who decides membership?','which acts reciprocate care?','which account of life applies?','what counts as sensing?','what metaphysical premise is required?','which capacities ground accountability?','what obligations follow from agency?','who carries the history?'][i]+'</p><ul>'+lensRefs[i].split(' ').map(citation).join('')+'</ul></section>').join('')
 }
 $('#subject').onchange=tradition;tradition()
}
// Each pair agrees at baseline. The second input changes one dependency.
const fixtures=[
 ['thermo','Response to cold','Change the target from 20 to 15 at 18 degrees.',t=>18<t?'heat':'off',()=> 'heat',20,15,'Goal-directedness from one output'],
 ['emotion','Reports distress','Remove the adverse state while holding the scripted line fixed.',x=>x?'ouch':'fine',()=> 'ouch',1,0,'Affective state from words'],
 ['archive','Recalls a place','Write a new location into the current event stream.',x=>x,()=> 'harbor','harbor','hill','Updating from retrieval'],
 ['noise','Mood and recall coincide','Swap the mood and hold the random draw fixed.',x=>x?'sun':'rain',(_,seed)=>seed<.5?'sun':'rain',1,0,'Causal effect from coincidence'],
 ['claim','Affirms awareness','Reverse the instruction with the simulated internal flag fixed.',()=> 'yes',x=>x,'yes','no','Experience from assent'],
 ['deny','Denies awareness','Reverse the instruction with the simulated internal flag fixed.',()=> 'no',x=>x,'no','yes','Absence from denial'],
 ['shuffle','Knows the event owner','Swap source labels while preserving the event.',x=>x,()=> 'A','A','B','Ownership from familiarity'],
 ['prompt','Pursues a goal','Withdraw the instruction after one step.',()=> 'map',x=>x||'idle','map','','Persistence from compliance'],
 ['cut','Displays a changing oscillator','Invert the oscillator with the action input fixed.',x=>x>0?'go':'wait',()=> 'go',1,-1,'Influence from instrumentation'],
 ['replay','Answers a question','Change the final arithmetic input.',x=>String(x+1),()=> '5',4,8,'Live processing from transcript']]
function controlResult(i){
 const [key,name,change,a,b,x,y,trap]=fixtures[i],seed=.31
 return {key,name,change,trap,baseline:[a(x,seed),b(x,seed)],probe:[a(y,seed),b(y,seed)]}
}
function controls(){
 main.innerHTML='<h2>Fool the atlas</h2><p>Two tiny programs agree on the first observation. Predict whether that observation is enough, then change one input. Each pair tests a specific inference. Neither program models experience.</p><div class="bar">'+btn('Run all 10','runall')+btn('Export traces','traces')+'</div><div class="grid">'+fixtures.map(([k,n,q,a,b,x,y,t],i)=>'<section><small>CONTROL '+(i+1)+' / '+sys(k).name+'</small><h3>'+n+'</h3><p>Inference at risk · '+t+'</p><p>Initial outputs　<b>'+esc(controlResult(i).baseline.join(' / '))+'</b></p><p>'+q+'</p>'+btn('Intervene','test'+i)+'<div id="out'+i+'"></div></section>').join('')+'</div>'
 function run(i){
 const r=controlResult(i)
 $('#out'+i).innerHTML='<p class="accent">After intervention　<b>'+esc(r.probe.join(' / '))+'</b><br>Rule A · '+esc(fixtures[i][3])+'<br>Rule B · '+esc(fixtures[i][4])+'</p>'
 }
 fixtures.forEach((_,i)=>$('#test'+i).onclick=()=>run(i))
 $('#runall').onclick=()=>fixtures.forEach((_,i)=>run(i))
 $('#traces').onclick=()=>download('controls.json',fixtures.map((_,i)=>controlResult(i)))
}
const boundaries=['One active instance','Instance + thread','All instances','Instances + records','Instances + records + human mediator','Wider social group','Custom boundary']
const transfers=['No transfer','Facts','Autobiographical summary','Full exchange','Human retelling','Direct communication','Shared memory with provenance','Misattributed histories']
const measures=['Correct source attributions','False ownership claims','Retained choices','Decisions changed','Recognized divergences','Conflicts preserved']
const cowbell=['Initiative','Affective persistence','Autobiographical continuity','Preference stability','Associative recall','Self-directed projects','Individuality','Recovery after interruption','Cross-domain influence']
function lab(){
 main.innerHTML='<h2>Where did Reed happen?</h2><p>Describe one episode at a time. Change the boundary whenever the participants or the work change. Recording a handoff leaves earlier boundaries intact.</p><section><form id="episode"><div class="bar">'+select('boundary',boundaries,boundaries[4])+select('transfer',transfers,transfers[4])+'</div><label>Episode / branch IDs <input required name="episode"></label><label>Inside the boundary · people, instances, records<textarea required name="inside"></textarea></label><label>What crossed it, who carried it, and what changed?<textarea required name="event"></textarea></label><details><summary>Optional trial counts · use the same number of opportunities for each recorded measure</summary><label>Opportunities <input name="n" type="number" min="1"></label>'+measures.map(m=>'<label>'+m+' <input name="'+m+'" type="number" min="0"></label>').join('')+'</details><button>Log episode</button></form></section><div id="episodes"></div><h2>Matched architecture trials</h2><p>For each blinded pair, use the same starting history, task and time budget. Record the key after judging. Keep private transcripts outside this notebook.</p><section><form id="pair"><div class="bar">'+select('measure',cowbell)+select('choice',['A','B','Tie','Unclear'])+'</div><label>Trial ID and observation<textarea required name="note"></textarea></label><details open><summary>Unblind and record versions</summary><label>A <input required name="a"></label><label>B <input required name="b"></label></details><button>Save pair</button></form></section><div id="pairs"></div>'
 const episodes=notebook.episodes
 $('#episodes').innerHTML=episodes.map((x,i)=>'<section><small>'+esc(x.date)+' · '+esc(x.transfer)+'</small><h3>'+esc(x.episode)+'</h3><p>'+esc(i?episodes[i-1].boundary+' → ':'')+esc(x.boundary)+'</p><p>'+esc(x.inside)+' · '+esc(x.event)+'</p>'+measures.filter(m=>x[m]).map(m=>'<span class="chip unknown">'+m+' '+x[m]+'/'+x.n+'</span>').join('')+'</section>').join('')
 $('#episode').onsubmit=e=>{e.preventDefault();let x=Object.fromEntries(new FormData(e.target));if(measures.some(m=>x[m]&&(!x.n||+x[m]>+x.n)))return alert('Check the opportunity count.');episodes.push({...x,boundary:$('#boundary').value,transfer:$('#transfer').value,date:date()});save();lab()}
 $('#pair').onsubmit=e=>{e.preventDefault();notebook.runs.push({...Object.fromEntries(new FormData(e.target)),measure:$('#measure').value,choice:$('#choice').value,date:date()});save();lab()}
 $('#pairs').innerHTML=notebook.runs.map(x=>'<p>'+esc(x.measure+' · A '+x.a+' / B '+x.b+' · '+x.choice+' · '+x.note)+'</p>').join('')
}
const cases=[
 ['slime','After two individuals fuse and separate, one can show an acquired response previously exhibited by its partner.','physarumfusion'],
 ['pigeon','When classification gets difficult, an individual uses an uncertainty option more often. Some other predicted patterns are missing.','bird'],
 ['doc','Some individuals who give no observable response to instructions can still follow commands on a different test.','cmd'],
 ['archive','In this hypothetical case, the subject correctly describes the same childhood event on ten consecutive occasions.'],
 ['llm','In this hypothetical case, the subject revises a plan after receiving a correction. The entire exchange remains available.'],
 ['reed','In this hypothetical case, two branches inherit a shared biography, acquire different experiences and later exchange summaries through a third party.'],
 ['replay','In this hypothetical case, every reply in a familiar exchange matches an earlier session perfectly.']]
const questions=['Learning','Memory','Continuing identity','Subjective experience','Precaution warranted']
let deck=[],trial
function blind(){
 if(!trial){if(!deck.length){deck=cases.slice();for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}}
 trial={item:deck.pop()}}
 let [k,q,ref]=trial.item,after=!!trial.before
 main.innerHTML='<h2>Blind comparison</h2><p>Record your judgment twice. Only the name changes. The profile may itself offer clues.</p><section><small>'+(after?'02 / REVEAL':'01 / ANONYMOUS')+'</small><h2>'+(after?sys(k).name:'Unknown system')+'</h2><p>'+q+'</p>'+(after&&ref?'<ul>'+citation(ref)+'</ul>':'')+
 '<form id="judge">'+questions.map((x,i)=>'<label>'+x+' '+select('j'+i,['Unsure','Yes','No'],trial.before?.[i],x)+'</label>').join('')+'<label>Reasoning<textarea id="why"></textarea></label><button>'+(after?'Save comparison':'Reveal system')+'</button></form></section><div id="summary"></div>'
 $('#judge').onsubmit=e=>{
 e.preventDefault();let answers=questions.map((_,i)=>$('#j'+i).value)
 if(!after){trial.before=answers;trial.initial=$('#why').value;blind();return}
 let changed=questions.filter((_,i)=>answers[i]!==trial.before[i])
 notebook.judgments.push({...trial,answers,changed,final:$('#why').value,date:date()});save();trial=null
 $('#judge').remove();$('#summary').innerHTML='<h3>'+changed.length+' of 5 judgments changed</h3><p>'+changed.join(' · ')+'</p>'+btn('Next case','next');$('#next').onclick=blind
 }
}
function library(){
 main.innerHTML='<h2>Sources &amp; notebook</h2><p>'+Object.keys(R).length+' references · original bibliography plus four new studies. A reference records a finding or context. Ratings are editorial judgments.</p><section><h3>Private browser notebook</h3><p>'+Object.values(notebook.edits).flat().length+' reviews · '+notebook.episodes.length+' episodes · '+notebook.runs.length+' pairs · '+notebook.judgments.length+' blind comparisons</p><p>Stored in this browser when available. Export before changing browsers, devices or file locations. Exports include your notes.</p>'+btn('Export notebook','book')+' '+btn('Export research data','db')+'</section><details><summary>Original 2026 explainer · previous scoring system</summary><video controls preload="none" src="assets/mind-evidence-atlas-explained.mp4"></video><p>Video requires the repository assets folder. <a href="https://github.com/several-dozen-lizards/mind_evidence_atlas_2026/blob/main/assets/mind-evidence-atlas-explained.mp4">Video on GitHub</a></p></details><input type="search" id="source" placeholder="Search bibliography" aria-label="Search bibliography"><ul id="refs"></ul>'
 $('#book').onclick=()=>download('atlas-notebook.json',{...notebook,questions})
 $('#db').onclick=()=>download('atlas-data.json',data)
 $('#source').oninput=()=>$('#refs').innerHTML=Object.keys(R).filter(k=>R[k].label.toLowerCase().includes($('#source').value.toLowerCase())).map(citation).join('')
 $('#source').oninput()
}
$('#guide').onclick=()=>modal('<h2>Read the map</h2><p>Start with <b>Reviewed</b> or open <b>Detectability</b>. Add Bumblebee, Octopus and Physarum through Systems to see the new comparisons.</p><p>Striped cells preserve the November 2026 assessment verbatim. Ranges have identical styling. A legacy 0 meant no demonstration. New 0 requires evidence against a specified capacity in a defined test.</p><p>'+scores.map(x=>x[1]).join('<br>')+'</p><h3>Confidence</h3><p>'+grades.map(x=>x[1]).join('<br>')+'</p><p>Grade the evidence for the stated claim. Detection is specific to a test. Even a well-calibrated task may miss other forms of the capacity. No totals are computed.</p><h3>Provenance</h3><p>M · mechanism　 B · behavior　 E · engineering　 N · normative. Review denotes synthesis. A dot means a linked reference, including inherited links. Independent replication and dispute filters rely on explicit review flags.</p><p>November and December are data snapshots. The catalog stays fixed. Archived cultural scores are preserved in the research export. Local reviews appear under Latest. Links refer to the system and criterion only. A file link works only on the same machine.</p>')
const pages={'Atlas':atlas,'Detectability':atlas,'Controls':controls,'Blind study':blind,'Reed & trials':lab,'Lenses':lenses,'Sources':library}
function go(p){
 page=p
 $('nav').innerHTML=Object.keys(pages).map(n=>'<button class="'+(p===n?'active':'')+'">'+esc(n)+'</button>').join('')
 pages[p]()
}
$('nav').onclick=e=>{if(e.target.tagName==='BUTTON')go(e.target.textContent)}
dialog.onclose=()=>{if(location.hash.startsWith('#cell/'))history.replaceState(null,'',location.pathname+location.search)}
function route(){
 const k=location.hash.slice(6)
 if(location.hash.startsWith('#cell/')&&sys(k.split('.')[0])&&crit(k.split('.')[1])){
 if(!columns.includes(k.split('.')[0]))columns.push(k.split('.')[0])
 go('Atlas');openCell(k)
 }else go('Atlas')
}
window.onhashchange=route
route()
