'use strict';
// Exercise the page's own event handlers without a browser or any network calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8').replace(/^\uFEFF/, '');
const html = read('index.html');
const sample = read('fixtures/series-1-1.json');
const ui = {};
let exported;
class Element {
  constructor() { this.children = []; this.dataset = {}; this.style = {}; this.events = {}; }
  set id(v) { this.key = v; ui[v] = this; }
  get id() { return this.key; }
  append(...items) { this.children.push(...items); }
  replaceChildren() { this.children = []; }
  setAttribute(k,v) { this[k] = v; }
  addEventListener(k,v) { this.events[k] = v; }
  focus() {}
  dispatchEvent(event){this.events[event.type]();}
  click() { if (!this.disabled) this.onclick?.(); }
}
for (const [,id] of html.matchAll(/id="([^"]+)"/g)) ui[id] = new Element();
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.equal(scripts.length, 4);
ui.toursteps.children=Array.from({length:4},()=>new Element());
vm.runInNewContext(scripts.join('\n'), {
  Event, window:{scrollTo(){}},document: {body:{className:"guided"},getElementById: id => ui[id], createElement: () => new Element()},
  URL: {createObjectURL: blob => { exported = blob; return 'blob:sample'; }, revokeObjectURL() {}},
  Blob, setTimeout: fn => fn(), confirm: () => true
});
const load = text => ui.file.onchange({target: {files: [new Blob([text])]}});
async function save() { exported = null; ui.save.click(); return JSON.parse(await exported.text()); }
const heading = () => ui.reserveSummary.children[0].textContent;
const lineup = () => ui.reserveSummary.children.find(el => el['aria-label'] === 'One feasible lineup')
  ?.children.map(item => item.children[1].textContent);
function typePick(field) {
  field.events.focus();
  for (const char of 'Unit 31') { field.value += char; field.events.input(); }
}
async function run() {
  console.log('Crosscheck | ' + process.version + ' | simulated DOM and file handlers');
  for (let cycle = 0; cycle < 3; cycle++) {
    ui.advance.click();
    assert.match(heading(), /Short by 1/);
    ui.advance.click();
    assert.deepEqual(lineup(),['Unit 23','Unit 31','Unit 24','Unit 26','Unit 28']);
    ui.advance.click();
    assert.equal(ui.picks5.value,'Unit 31');
    assert.match(heading(), /Short by 1/);
    ui.advance.click();
    assert.deepEqual(await save(),JSON.parse(sample));
  }
  console.log('PASS three walkthrough cycles including Undo');
  const data=JSON.parse(read('fixtures/game-five.json'));
  assert.deepEqual(data.cases.map(c=>c.total),[16,32]);
  assert.deepEqual(data.cases.map(c=>Object.values(c.remaining).filter(n=>n===0).length),[2,0]);
  let tests=0;
  for(const [i,drill] of data.cases.entries()) {
    ui.labLaunch.click();
    if(i) ui.addCover.click();
    const names=Object.keys(drill.remaining);
    for(const [j,name] of names.entries()){
      ui.matrix.children[j].click();
      assert.equal(ui.matrix.children[j].children[0].textContent,name);
      const result=ui.outcome.textContent;
      const ready=drill.remaining[name]>0;
      assert.ok(result.includes(ready?'All five roles covered':'Short by 1'));
      const previous=new Set(data.series.flatMap(g=>g.picks).filter(Boolean));
      assert.equal(previous.size,40);
      previous.add(name);
      function count(rows,used) {
        if(!rows.length) return 1;
        return rows[0].filter(n=>!used.has(n)).reduce((total,n)=>total+count(rows.slice(1),new Set([...used,n])),0);
      }
      assert.equal(count(drill.pools,previous),drill.remaining[name]);
      tests++;
    }
    ui.matrix.children[0].click();
    ui.planner.click();
    assert.equal(ui.picks5.value,'Unit 42');
    assert.equal(ui.total.textContent,40);
    assert.equal(ui.score.textContent,'2–2');
    assert.equal(!!lineup(),Boolean(i));
    assert.equal(ui.picks5['aria-invalid'],'false');
    assert.equal((await save())[4].picks[5],'Unit 42');
    ui.guide.click();
  }
  assert.equal(tests,17);
  console.log('PASS Game 5 | 17 independent counts and planner verdicts | both transfers');
  ui.free.click();
  ui.before.click();
  await load(sample);
  const original = JSON.parse(sample);
  assert.equal(ui.total.textContent, 20);
  for (let i=0;i<5;i++) ui["role"+i].value="";
  ui.samplePools.click();
  assert.match(heading(), /Short by 1/);
  ui.role1.value += '\nUnit 31';
  ui.role1.events.input();
  ui.after.click();
  const ready = ['Unit 23','Unit 31','Unit 24','Unit 26','Unit 28'];
  assert.deepEqual(lineup(), ready);
  console.log('PASS Game 3 | 20 prior picks | five distinct roles after Jungle edit');
  typePick(ui.picks5);
  const partial = await save();
  const expected = JSON.parse(sample);
  expected[2].picks[5] = 'Unit 31';
  assert.deepEqual(partial, expected);
  assert.match(heading(), /Short by 1/);
  assert.equal(lineup(), undefined);
  assert.equal(ui.picks5['aria-invalid'], 'false');
  console.log('PASS Team B pick 01 | legal pick | shortage | export contains exactly one edit');
  typePick(ui.picks0);
  assert.match(heading(), /Resolve draft conflicts/);
  assert.equal(ui.picks0['aria-invalid'], 'true');
  assert.equal(ui.picks5['aria-invalid'], 'true');
  assert.equal(ui.winA.disabled && ui.winB.disabled, true);
  console.log('PASS duplicate across teams | both fields flagged | projection paused');
  ui.undo.click();
  assert.deepEqual(await save(), partial);
  assert.equal(ui.count.textContent, '1 / 10 picks');
  assert.equal(ui.picks5['aria-invalid'], 'false');
  assert.match(heading(), /Short by 1/);
  console.log('PASS Undo 1 | removes all seven typed characters in Team A only | shortage restored');
  ui.undo.click();
  assert.deepEqual(await save(), original);
  assert.equal(ui.count.textContent, '0 / 10 picks');
  assert.equal(ui.score.textContent, '1–1');
  assert.equal(ui.after['aria-pressed'], 'true');
  assert.deepEqual(lineup(), ready);
  console.log('PASS Undo 2 | original series, score and lineup restored | pool and view retained');
  await load(JSON.stringify(partial));
  assert.deepEqual(await save(), partial);
  assert.match(heading(), /Short by 1/);
  ui.undo.click();
  assert.deepEqual(await save(), original);
  assert.deepEqual(lineup(), ready);
  console.log('PASS re-import partial export | shortage returns | Undo restores original series');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
