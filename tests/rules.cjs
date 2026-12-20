const fs=require('fs'),vm=require('vm'),assert=require('assert').strict;
const path=require('node:path');
const file=name=>fs.readFileSync(path.resolve(__dirname,name),'utf8').replace(/^\uFEFF/,'');
const html=file('../index.html');
console.log('Crosscheck · offline QA · '+process.version);
console.log('Target SHA-256',require('node:crypto').createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'../index.html'))).digest('hex'));
const [logic,ui]=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
new vm.Script(ui);new vm.Script(logic);
const rules=vm.runInNewContext(logic+'\n;({blank,check,score,locks,reopenAt,validate,finish,example,analyzePools,samplePools})');
let n=0;
function test(title,f){f();console.log(++n,title)}
function filled(board){
 let g=board[board.length-1];g.picks=Array.from({length:10},(_,i)=>'Card-'+board.length+'-'+i);return board;
}
let board=[rules.blank()];
test('empty board',()=>assert.equal(rules.check(board,0).ready,false));
test('cannot record incomplete draft',()=>assert.throws(()=>rules.finish(board,'A')));
filled(board);
test('valid ten picks',()=>assert(rules.check(board,0).ready));
test('reject duplicate inside current game',()=>{board[0].picks[6]=' cArd-1-0 ';assert.equal(rules.check(board,0).bad.size,2);filled(board)});
test('ban versus pick',()=>{board[0].bans[9]='Card-1-2';assert(!rules.check(board,0).ready);board[0].bans[9]='BAN'});
test('ban versus ban',()=>{board[0].bans[1]=' ban ';assert(!rules.check(board,0).ready);board[0].bans[1]=''});
board=rules.finish(board,'A');filled(board);
test('prior ban does not lock pick',()=>{board[1].picks[5]='BaN';assert(rules.check(board,1).ready)});
test('prior A pick cannot be reused by B',()=>{board[1].picks[6]='Card-1-1';assert(!rules.check(board,1).ready);filled(board)});
test('prior B pick cannot be reused by A',()=>{board[1].picks[0]=' Card-1-8 ';assert(!rules.check(board,1).ready);filled(board)});
test('normalized names',()=>{const ex=rules.example();ex[1].picks[1]=' ＵｎｉＴ  01 ';assert(rules.check(ex,1).bad.has('picks1'))});
test('round trip',()=>assert.equal(JSON.stringify(rules.validate(JSON.parse(JSON.stringify(board)))),JSON.stringify(board)));
const s3=rules.finish(filled(rules.finish(board,'A')),'A');
test('3-0 ends match',()=>{assert.equal(s3.length,3);assert.equal(rules.score(s3).join('-'),'3-0');assert.throws(()=>rules.finish(s3,'B'))});
test('cannot append after win',()=>assert.throws(()=>rules.validate(s3.concat(rules.blank()))));
let s5=board;
for(const side of ['B','A','B','B'])s5=rules.finish(filled(s5),side);
test('2-3 ends match',()=>{assert.equal(s5.length,5);assert.equal(rules.score(s5).join('-'),'2-3');assert.equal(rules.locks(s5,4).size,40);rules.validate(s5)});
test('reopen from fifth back to second',()=>{const r=rules.reopenAt(s5,1);assert.equal(r.length,2);assert.equal(r[1].winner,null);assert.equal(rules.locks(r,1).size,10)});
test('tampered completed game blocked',()=>{const r=JSON.parse(JSON.stringify(s5));r[3].picks[3]=r[0].picks[7];assert.throws(()=>rules.validate(r))});
test('invalid input shapes blocked',()=>{for(const val of [[],[null],[{}],{winner:'A'}, [rules.blank(),rules.blank()]])assert.throws(()=>rules.validate(val))});
const registry={};
let blob, link, revoked, fileClicks=0;
class Element {
 constructor(){this.children=[];this.dataset={};this.style={};this.listeners={}}
 click(){if(this===registry.file)fileClicks++;else if(this.download)link={href:this.href,download:this.download};else if(this.onclick)this.onclick()}
 append(...x){this.children.push(...x)}
 replaceChildren(){this.children=[]}
 addEventListener(k,f){this.listeners[k]=f}
 setAttribute(k,v){this[k]=v}
 set id(v){this._id=v;registry[v]=this}
 get id(){return this._id}
}
for(const m of html.matchAll(/id="([^"]+)"/g))registry[m[1]]=new Element();
const ctx={Blob:require('node:buffer').Blob, URL:{
 createObjectURL:b=>{blob=b;return 'blob:offline-check'},
 revokeObjectURL:u=>{revoked=u}
},setTimeout:f=>f(),document:{getElementById:id=>registry[id],createElement:()=>new Element()},confirm:()=>true};
vm.runInNewContext(logic+'\n'+ui,ctx);
test('mock board example & undo',()=>{registry.example.onclick();assert.equal(registry.total.textContent,10);registry.undo.onclick();assert.equal(registry.total.textContent,0);assert.equal(registry.picks0.value,'')});
test('mock board input & undo',()=>{const input=registry.picks0;input.listeners.focus();input.value='Coffee';input.listeners.input();assert.equal(registry.count.textContent,'1 / 10 picks');registry.undo.onclick();assert.equal(input.value,'')});
test('mock winner & reopen & undo',()=>{for(let i=0;i<10;i++){const input=registry['picks'+i];input.listeners.focus();input.value='Test '+i;input.listeners.input()}assert(!registry.winA.disabled);registry.winA.onclick();assert.equal(registry.total.textContent,10);registry.games.children[0].onclick();registry.reopen.onclick();assert.equal(registry.total.textContent,0);registry.undo.onclick();assert.equal(registry.picks0.disabled,true)});


const e=rules.example(), pools=rules.samplePools(), original=JSON.stringify(e);
const inspect=(p=pools,g=e,k=1,next=true)=>rules.analyzePools(p,g,k,next);
test('before game 2 previous bans expire, previous picks locked',()=>{
 const a=inspect(pools,e,1,false);
 assert.equal(a.status,'ready');assert.equal(a.columns[0].used[0].name,'Unit 01');assert(a.columns[0].free.includes('unit 21'));assert.deepEqual([...a.critical],[]);
});
test('projection detects shared choice, all pools individually nonempty',()=>{
 const a=inspect();assert.equal(a.status,'short');assert.equal(a.gap,1);assert.equal(a.group.join(','),'Top,Jungle');assert.equal(a.available[0],'Unit 23');assert(a.columns.every(c=>c.free.length>0));
});
test('adding independent option gives exactly two essential names',()=>{
 const p=pools.slice();p[1]+='\nUnit 31';const a=inspect(p);
 assert.equal(a.status,'ready');assert.deepEqual([...a.critical].sort(),['Unit 23','Unit 31']);
});
test('missing pools',()=>assert.equal(inspect(['','','','','']).status,'missing'));
test('invalid draft paused',()=>{const g=rules.example();g[1].picks[3]=' Unit 01 ';assert.equal(inspect(pools,g).status,'conflict')});
test('duplicates and normalization',()=>{const p=pools.slice();p[1]+='\n ＵＮＩＴ  23 ';assert.equal(inspect(p).columns[1].size,2)});
test('ignore picks from later games',()=>assert.equal(inspect(pools,e,0,false).columns[0].used.length,0));
test('long name and long list warnings',()=>{for(const b of ['x'.repeat(49),Array.from({length:61},(_,i)=>String(i)).join('\n')])assert.equal(inspect([b,...pools.slice(1)]).status,'missing')});
test('analysis read-only',()=>{assert.equal(JSON.stringify(e),original);assert(!e[1].winner)});
test('projected lock metadata',()=>{const r=inspect().columns[1].used[0];assert.equal(r.game,2);assert.equal(r.side,'B')});
test('mock planner state and reset',()=>{registry.example.onclick();registry.samplePools.onclick();assert(/Five distinct/.test(registry.reserveSummary.children[0].textContent));registry.after.onclick();assert(/Short by 1/.test(registry.reserveSummary.children[0].textContent));assert.equal(registry.picks0.value,'Unit 21');assert(registry.winA.disabled);registry.clearPools.onclick();assert.equal(registry.role0.value,'');assert.equal(registry.picks5.value,'Unit 12')});
test('mock planner preserves manual pools on declined replace',()=>{registry.samplePools.onclick();ctx.confirm=()=>false;registry.clearPools.onclick();assert(registry.role0.value.includes('Unit 01'))});
let seed=8;function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
function possible(groups,excluded){
 function walk(i,used){
  if(i===groups.length)return true;
  for(const name of groups[i])if(name!==excluded&&!used.has(name)&&walk(i+1,new Set([...used,name])))return true;
  return false
 }
 return walk(0,new Set())
}
test('2000 independently enumerated cases including critical names',()=>{
 const names=Array.from({length:9},(_,i)=>String(i+1));
 for(let j=0;j<2000;j++){
  const g=Array.from({length:5},()=>{const a=names.filter(()=>random()<.25);return a.length?a:[String(1+Math.floor(9*random()))]});
  const s=inspect(g.map(a=>a.join('\n')),[rules.blank()],0,false);
  assert.equal(s.status==='ready',possible(g));
  if(possible(g))assert.deepEqual([...s.critical].sort(),names.filter(name=>!possible(g,name)))
 }
});

// Invoke the page's own file handlers. No external file chooser, account or network is involved.
async function scenario(title,fn){await fn();console.log(++n,title)}
async function save(){
 blob=link=revoked=undefined;registry.save.onclick();
 assert.equal(link.download,'crosscheck-series.json');
 assert.equal(link.href,'blob:offline-check');assert.equal(revoked,link.href);
 assert.equal(blob.type,'application/json');
 return blob.text()
}
async function load(source){
 const target=registry.file;
 target.files=source===null?[]:[typeof source==='string'?new ctx.Blob([source],{type:'application/json'}):source];
 target.value=source===null?'':'synthetic.json';
 await target.onchange({target});
 assert.equal(target.value,'');
}
async function run(){
 const pack=file('../fixtures/series-1-1.json'),expected=JSON.parse(pack);
 const label=()=>registry.reserveSummary.children[0].textContent;
 const notice=()=>registry.notice.textContent;
 ctx.confirm=()=>true;
 registry.example.onclick();registry.after.onclick();
 const initial=await save();
 await scenario('export includes games only, no projected analysis or pool notes',async()=>{
  assert.equal(JSON.stringify(JSON.parse(initial)),original);
  assert(!initial.includes('Unit 29'));assert(!initial.includes('reserveSummary'))
 });
 await scenario('import picker triggered once, cancellation leaves board unchanged',async()=>{
  registry.load.onclick();assert.equal(fileClicks,1);await load(null);assert.equal(await save(),initial)
 });
 await scenario('load 1-1 fixture: new game unlocked, 20 prior picks retained',async()=>{
  await load(pack);assert.match(notice(),/Series imported/);assert.equal(registry.score.textContent,'1–1');
  assert.equal(registry.total.textContent,20);assert.equal(registry.picks0.value,'');assert(!registry.picks0.disabled);
  assert.equal(registry.title.textContent,'Game 3 · Draft board');assert.equal(registry.winA.disabled,true);
  assert.deepEqual(JSON.parse(await save()),expected)
 });
 await scenario('one shared choice across two roles survives import',async()=>{
  assert.match(label(),/Short by 1/);assert.equal(registry.role1.value,pools[1]);
  registry.role1.value+='\nUnit 31';registry.role1.listeners.input();
  assert.match(label(),/no backup/);assert.equal(registry.score.textContent,'1–1');assert.deepEqual(JSON.parse(await save()),expected)
 });
 await scenario('undo import restores series only and keeps independent candidate notes',async()=>{
  registry.undo.onclick();assert.equal(await save(),initial);
  assert.match(registry.role1.value,/Unit 31/);assert.equal(registry.score.textContent,'1–0');
 });
 await scenario('manual pool changes never alter the exported game series',async()=>{
  registry.clearPools.onclick();assert.equal(await save(),initial);
  registry.samplePools.onclick();assert.equal(await save(),initial)
 });
 await scenario('five game series import, export and re-import',async()=>{
  const finished=JSON.stringify(s5);
  await load(finished);assert.equal(registry.score.textContent,'2–3');assert.equal(registry.total.textContent,40);
  assert.equal(registry.picks0.disabled,true);assert.match(registry.stage.textContent,/Team B wins/);
  const saved=await save();assert.deepEqual(JSON.parse(saved),JSON.parse(finished));
  registry.reset.onclick();await load(saved);assert.equal(await save(),saved)
 });
 await scenario('declining an earlier correction preserves all five games',async()=>{
  registry.games.children[1].onclick();const old=await save();ctx.confirm=()=>false;registry.reopen.onclick();
  assert.equal(await save(),old);assert.equal(registry.total.textContent,10);
  ctx.confirm=()=>true;registry.reopen.onclick();assert.equal(JSON.parse(await save()).length,2);
  registry.undo.onclick();assert.equal(await save(),old)
 });
 const corrupt=JSON.parse(pack);corrupt[1].picks[0]='Unit 02';
 for(const [desc,bad] of [
   ['invalid JSON','{'],
   ['completed game with a reused pick',JSON.stringify(corrupt)],
   ['invalid winner value',pack.replace('"winner": "A"','"winner": "Z"')],
   ['truncated series',JSON.stringify(expected.slice(0,2))],
   ['file read error',{size:10,text:async()=>{throw Error('simulated')}}],
   ['oversize file',pack.padEnd(100001,' ')]
 ]){
   await scenario(desc+' rejected without losing board',async()=>{
    const pre=await save(),notes=registry.role0.value;
    await load(bad);assert.match(notice(),/Invalid series file/);assert.equal(await save(),pre);
    assert.equal(registry.role0.value,notes)
   });
 }
 await scenario('exactly 100,000 bytes accepted, unknown properties not re-exported',async()=>{
  const input=JSON.parse(pack);input[1].note='not a game field';
  await load(JSON.stringify(input).padEnd(100000,' '));
  assert.match(notice(),/Series imported/);assert.deepEqual(JSON.parse(await save()),expected)
 });
 await scenario('conflicting live input restored as editable, projected results withheld',async()=>{
  const live=JSON.parse(pack);live[2].picks[0]='Unit 01';await load(JSON.stringify(live));
  assert.equal(registry.picks0.disabled,false);assert.equal(registry.winA.disabled,true);
  assert.equal(registry.picks0['aria-invalid'],'true');assert.match(label(),/Resolve draft conflicts/);
  registry.picks0.listeners.focus();registry.picks0.value='Unit 31';registry.picks0.listeners.input();
  assert.equal(registry.picks0['aria-invalid'],'false');assert.match(label(),/Short by 1/);assert(registry.winA.disabled)
 });
 const plan=groups=>inspect(groups,[rules.blank()],0,false);
 const chosen=result=>Array.from(result.lineup,r=>r.name);
 test('a forced swap skips the first candidate for Top',()=>{
   const s=plan(['C1\nC2','C1','C3','C4','C5']);
   assert.deepEqual(chosen(s),['C2','C1','C3','C4','C5']);
   assert.deepEqual([...s.lineup[0].excluded],['C1']);
 });
 test('a four-step reassignment is resolved across five slots',()=>{
   const s=plan(['C1\nC2','C2\nC3','C3\nC4','C4\nC5','C1']);
   assert.deepEqual(chosen(s),['C2','C3','C4','C5','C1']);
 });
 test('alternative assignments can move more than one role',()=>{
   const s=plan(['C1\nC2','C1\nC2','C3','C4','C5']);
   assert.deepEqual(chosen(s),['C1','C2','C3','C4','C5']);
   assert.deepEqual([...s.lineup[1].viable],['C1','C2']);
 });
 test('case, whitespace and compatibility duplicates cannot fill two roles',()=>{
   const s=plan(['Ｕｎｉｔ 1\nUnit 2','unit   1','C3','C4','C5']);
   assert.deepEqual(chosen(s),['Unit 2','unit 1','C3','C4','C5']);
 });
 test('short or incomplete pools have no assignment',()=>{
   for(const groups of [['C1','C1','C3','C4','C5'],['','C1','C3','C4','C5']])
     assert.equal(plan(groups).lineup,undefined);
 });
 test('60 options per role, deterministic source order',()=>{
   const many=Array.from({length:60},(_,i)=>'C'+i);
   const s=plan(Array(5).fill(many.join('\n')));
   assert.deepEqual(chosen(s),many.slice(0,5));
   for(const entry of s.lineup)assert.equal(entry.viable.length,60);
 });
 test('full enumeration matches first assignment and every feasible role choice for 2000 synthetic pools',()=>{
   const names=['C1','C2','C3','C4','C5','C6','C7'];
   for(let j=0;j<2000;j++){
     const groups=Array.from({length:5},()=>{
       const candidate=names.filter(()=>random()<.36);
       return candidate.length?candidate:[names[Math.floor(random()*names.length)]];
     });
     const viable=groups.map(()=>new Set());let first;
     function walk(path){
       if(path.length===groups.length){
         if(!first)first=path;
         path.forEach((key,i)=>viable[i].add(key));return;
       }
       for(const key of groups[path.length])if(!path.includes(key))walk([...path,key]);
     }
     walk([]);
     const s=plan(groups.map(g=>g.join('\n')));
     if(!first){assert.equal(s.status,'short');assert.equal(s.lineup,undefined);continue;}
     assert.deepEqual(chosen(s),first);
     s.lineup.forEach((r,i)=>{
       assert.deepEqual([...r.viable],groups[i].filter(k=>viable[i].has(k)));
       assert.deepEqual([...r.excluded],groups[i].filter(k=>!viable[i].has(k)));
     });
   }
 });
 await scenario('mock rendering and import show exact assignment, then remove stale assignments on conflict or shortage',async()=>{
   await load(pack);registry.samplePools.onclick();registry.before.onclick();
   const line=()=>registry.reserveSummary.children.find(e=>e['aria-label']==='One feasible lineup');
   assert.equal(line(),undefined);
   registry.role1.value+='\nUnit 31';registry.role1.listeners.input();
   const planNames=()=>line().children.map(item=>item.children[1].textContent);
   assert.deepEqual(planNames(),['Unit 23','Unit 31','Unit 24','Unit 26','Unit 28']);
   assert(registry.reserveSummary.children.some(e=>e.textContent.includes('Jungle cannot use Unit 23')));
   assert.deepEqual(JSON.parse(await save()),expected);
   registry.after.onclick();
   for(const name of ['Unit 01','Unit 31']){
     registry.picks0.listeners.focus();registry.picks0.value=name;registry.picks0.listeners.input();
     assert.equal(line(),undefined);registry.undo.onclick();
     assert.equal(planNames().length,5);
   }
   registry.clearPools.onclick();assert.equal(line(),undefined);
 });
 console.log('PASS '+n+' checks · 4000 candidate sets · mocked file and UI events only.');
}
run().catch(err=>{console.error(err);process.exitCode=1});

