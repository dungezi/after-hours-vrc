import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLE, PROJECTS } from '../dist/data.js';
import { NPC_ROUTES } from '../dist/npc-stories.js';
import { INFLUENCE_IDS, influenceMessages, influenceReady } from '../dist/influence-stories.js';
import { epilogueFor, validReading } from '../dist/journey.js';
import { CIRCLE_SCENES } from '../dist/circle-stories.js';
import { VERSION, startRun, freshLegacy, choose, currentEvent, validateSave, readMessage, availableMessages, finish, settle, perform } from '../dist/engine.js';
const payload=(r,legacy=freshLegacy())=>({version:VERSION,run:r,legacy});
function fresh(day=4){const r=startRun({seed:203});while(r.pending)choose(r,0);for(const p of PEOPLE)Object.assign(r.relationships[p.id],{met:true,introduced:true});r.day=day;return r;}
function seed(r,choice=0,a='ash',b='raina'){r.pending={type:'scene',id:'together',npc:a,other:b};choose(r,choice);return r;}
function read(r,episode,index,day,choice){r.day=day;r=validateSave(payload(r)).run;const m=availableMessages(r).find(m=>r.queue[m.index].influence===episode&&r.queue[m.index].index===index);assert.ok(m,'the actual inbox offers the eligible response');const ap=r.ap;readMessage(r,m.index);const event=currentEvent(r);choose(r,choice);assert.equal(r.ap,ap);return {r,event};}

test('a generic joint invitation cannot change NPC bonds before its story choice or skip the response chapters',()=>{
 const r=fresh(14);perform(r,'together','rei:lin');assert.deepEqual(r.npcLinks,{});assert.deepEqual(r.npcInfluences,[]);
 const e=currentEvent(r);choose(r,0);assert.deepEqual(r.npcLinks,{});assert.equal(r.pending,null);assert.equal(r.npcInfluences[0].source.label,e.choices[0].label);assert.equal(r.storyFlags['together:lin:rei'],undefined);assert.deepEqual(influenceMessages(r),[]);
});

test('bridge, privacy and pressure choices lead to different delayed scenes and preserve real source choices on reload',()=>{
 const titles=[];
 for(const root of [0,1,2]){
  let r=seed(fresh(),root);const source=structuredClone(r.npcInfluences[0].source);assert.deepEqual(influenceMessages(r),[]);r.day=5;assert.deepEqual(influenceMessages(r),[]);
  const first=read(r,0,0,6,0);r=first.r;titles.push(first.event.title);assert.ok(first.event.text.includes(source.label));assert.ok(first.event.text.includes(source.title));assert.ok(first.event.text.includes('雨音'));
  assert.equal(r.npcInfluences[0].days.length,1);assert.equal(influenceMessages(r).length,0);
  const second=read(r,0,1,8,0);r=second.r;assert.ok(second.event.text.includes(first.event.choices[0].label));assert.equal(r.npcInfluences[0].days.length,2);assert.deepEqual(influenceMessages(r),[]);assert.equal(r.relationships.ash.status,'friend');assert.equal(r.relationships.raina.status,'friend');assert.equal(r.npcBonds['ash:raina'],undefined);assert.deepEqual(validateSave(payload(r)).run.npcInfluences[0].source,source);
 }
 assert.equal(new Set(titles).size,3);
});

test('subsequent listening, stepping back or pressure choose different endings rather than only different numbers',()=>{
 const scenes=[];
 for(const choice of [0,1,2]){
  let r=seed(fresh());r=read(r,0,0,6,choice).r;const next=read(r,0,1,8,0);scenes.push(next.event.title);assert.ok(next.event.text.includes(next.r.storybook.at(-2).options[choice]));
  if(choice===2)assert.match(next.event.text,/拒绝|没有接受/);
 }
 assert.equal(new Set(scenes).size,3);
});

test('NPC sugar pressure appears in the actual response, can be repaired gradually and never toggles relationship status',()=>{
 let r=fresh();r.npcBonds['rei:yuki']={status:'sugar',stage:2,trust:60,tension:12,sinceDay:1,lastDay:1,initiator:null,open:false,outlook:'steady'};
 seed(r,2,'rei','yuki');assert.equal(r.npcBonds['rei:yuki'].trust,60);assert.equal(r.npcBonds['rei:yuki'].tension,12);
 r=read(r,0,0,6,0).r;assert.equal(r.npcBonds['rei:yuki'].trust,59);assert.equal(r.npcBonds['rei:yuki'].tension,14);assert.ok(r.logs[0].changes.some(c=>c.label==='零点与弥生·压力'&&c.delta===2));
 r=read(r,0,1,8,0).r;assert.equal(r.npcBonds['rei:yuki'].trust,60);assert.equal(r.npcBonds['rei:yuki'].tension,12);assert.equal(r.npcBonds['rei:yuki'].status,'sugar');
});

test('two pairs progress independently while a second episode for the same pair waits its turn',()=>{
 let r=seed(fresh());seed(r,1,'mika','yuki');r.pending={type:'scene',id:'circle-voice-0',npc:'ash',other:'raina'};choose(r,0);
 assert.equal(r.npcInfluences.length,3);r.day=6;assert.deepEqual(influenceMessages(r).map(q=>q.influence),[0,1]);
 r=read(r,0,0,6,0).r;r=read(r,1,0,6,1).r;r=read(r,0,1,8,0).r;assert.ok(!influenceMessages(r).some(q=>q.influence===2));
 r.day=10;assert.ok(influenceMessages(r).some(q=>q.influence===2));assert.equal(r.npcInfluences[1].days.length,1);
});

test('a repeated invitation cannot farm identical relationship chapters and unfinished episodes are not auto-resolved',()=>{
 let r=seed(fresh());seed(r,0);assert.equal(r.npcInfluences.length,1);r=read(r,0,0,6,0).r;r=read(r,0,1,8,0).r;seed(r,0);assert.equal(r.npcInfluences.length,1);assert.deepEqual(influenceMessages(r),[]);seed(r,2);assert.equal(r.npcInfluences.length,2);assert.equal(r.npcInfluences[1].mode,'pressure');
 r=seed(fresh());r.day=28;r=validateSave(payload(r)).run;finish(r);assert.deepEqual(r.npcInfluences[0].days,[]);assert.equal(r.npcLinks['ash:raina'],undefined);assert.equal(r.letters.filter(x=>INFLUENCE_IDS.includes(x.id)).length,1);assert.ok(!r.letters.some(x=>x.id===INFLUENCE_IDS[1]));assert.doesNotThrow(()=>validateSave(payload(r)));
});

test('unintroduced friends, no-contact decisions and active NPC departures suppress influence continuations',()=>{
 const r=seed(fresh());r.day=6;const q=influenceMessages(r)[0];assert.ok(q);r.relationships.ash.introduced=false;assert.equal(influenceReady(r,q),false);r.relationships.ash.introduced=true;
 r.departures['player:ash']={resolution:'ended',contact:'none'};assert.equal(influenceReady(r,q),false);delete r.departures['player:ash'];r.departures['pair:ash:raina']={resolution:'active'};assert.equal(influenceReady(r,q),false);
 r.departures['pair:ash:raina']={resolution:'ended',phase:'closed',contact:'none'};assert.equal(influenceReady(r,q),false);r.departures['pair:ash:raina'].contact='friends';assert.equal(influenceReady(r,q),true);
});

test('save imports reject fabricated source choices, reversed casts, skipped chapters and forged queue references',()=>{
 const r=seed(fresh());r.day=6;const original=payload(r);for(const corrupt of [p=>p.run.npcInfluences[0].source.label='没选过',p=>p.run.npcInfluences[0].source.book=999,p=>p.run.npcInfluences[0].cast.reverse(),p=>p.run.npcInfluences[0].days=[6],p=>p.run.queue=[{type:'scene',id:INFLUENCE_IDS[0],npc:'ash',other:'raina',index:0,influence:99,optional:true}]]){const p=structuredClone(original);corrupt(p);assert.throws(()=>validateSave(p));}
});

test('version twelve migration preserves old choices and bonds without inventing player influence episodes',()=>{
 const r=fresh(),book=structuredClone(r.storybook);delete r.npcInfluences;const p=validateSave({version:12,run:r,legacy:freshLegacy()});assert.equal(p.version,VERSION);assert.deepEqual(p.run.npcInfluences,[]);assert.deepEqual(p.run.storybook,book);assert.deepEqual(p.run.npcBonds,r.npcBonds);
});

test('a legitimately large epilogue survives settlement and import without truncating any chapter',()=>{
 const r=fresh(28);for(const p of PEOPLE){r.relationships[p.id].stage=2;r.lives[p.id].milestones=[{path:0,outcome:'complete',day:3}];}
 for(const s of CIRCLE_SCENES.filter(s=>s.index===2)){r.storySeen.push(s.id);r.storyFlags['choice:circle-'+s.line.key+'-0']=0;}
 for(const p of PROJECTS)r.projects[p.id]=p.goal;for(const route of NPC_ROUTES)r.npcBonds[[...route.cast].sort().join(':')]={status:'sugar',tension:8};
 const epilogue=epilogueFor(r);assert.ok(epilogue.length>30);assert.equal(new Set(epilogue.map(x=>x.title)).size,epilogue.length);const l=freshLegacy();l.books=[{name:r.name,ending:'尾声',day:28,stories:r.storybook,letters:[],review:[],keepsakes:[],epilogue}];assert.equal(validReading(payload(null,l)),true);const restored=validateSave(payload(null,l));assert.deepEqual(restored.legacy.books[0].epilogue,epilogue);
});
