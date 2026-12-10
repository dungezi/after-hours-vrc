import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLE } from '../dist/data.js';
import { COMMUNITY_LINES, expandedCircleBranch } from '../dist/community-expansion.js';
import { CIRCLE_SCENES,circleReady,communityMessages,circleScene } from '../dist/circle-stories.js';
import { beginDeparture,departurePending } from '../dist/separation-stories.js';
import { VERSION,startRun,freshLegacy,currentEvent,choose,perform,acknowledgeNotice,readMessage,availableMessages,validateSave,finish,settle } from '../dist/engine.js';
const payload=(run,legacy=freshLegacy())=>({version:VERSION,run,legacy});
function fresh(day=14){const r=startRun({seed:644});while(r.pending)choose(r,0);for(const p of PEOPLE)Object.assign(r.relationships[p.id],{met:true,introduced:true,trust:60});r.day=day;return r;}
function closePair(){
 const r=fresh(1);r.npcBonds['lin:mika']={status:'sugar',stage:2,trust:60,tension:20,sinceDay:1,lastDay:1,initiator:null,open:false,outlook:'steady'};
 const d=beginDeparture(r,'mika','lin','lin','life');r.pending=departurePending(d);
 for(let i=0;i<14&&d.phase!=='closed';i++){if(r.notice)acknowledgeNotice(r);if(r.pending){const end=currentEvent(r).choices.findIndex(c=>c.outcome==='departure-end');choose(r,end>=0?end:0);if(r.notice)acknowledgeNotice(r);}if(d.phase!=='closed')perform(r,'next');}
 assert.equal(d.phase,'closed');assert.equal(d.contact,'friends');assert.equal(d.aftermath.length,2);r.day=14;return r;
}
const pending=s=>({type:'scene',id:s.id,npc:s.npc,other:s.other});
const scene=(line,index)=>CIRCLE_SCENES.find(s=>s.line===line&&s.index===index);

test('five original new lines author 35 distinct scenes and 105 concrete choice results',()=>{
 assert.equal(COMMUNITY_LINES.length,5);const beats=COMMUNITY_LINES.flatMap(l=>[l.beats[0],...l.paths.flatMap(p=>[p.middle,p.end])]);assert.equal(beats.length,35);assert.equal(new Set(beats.map(b=>b.title)).size,35);assert.equal(new Set(beats.flatMap(b=>b.branches.map(x=>x[1]))).size,105);assert.ok(beats.every(b=>b.branches.length===3&&b.text.length>65));
 for(const l of COMMUNITY_LINES){assert.equal(l.paths.length,3);assert.ok(l.paths.every(p=>p.followups.length===3));}
});
test('every first decision and middle response follows the actual branch, survives reload and never repeats rewards',()=>{
 for(const l of COMMUNITY_LINES)for(const root of [0,1,2])for(const middle of [0,1,2]){
  let r=l.afterPair?closePair():fresh();let selected;
  for(const [index,choice] of [root,middle,2].entries()){
   r.day=14+index*3;const s=scene(l,index);assert.equal(circleReady(r,s),true);r.pending=pending(s);const e=currentEvent(r);if(index===1){assert.equal(e.title,l.paths[root].middle.title);selected=e.choices[choice].label;}if(index===2){assert.equal(e.title,l.paths[root].end.title);assert.ok(e.text.includes(selected));assert.ok(e.text.includes(l.paths[root].followups[middle]));}
   const ap=r.ap;choose(r,choice);assert.equal(r.ap,ap);assert.equal(circleReady(r,s),false);assert.equal(r.relationships[l.cast[0]].tension,0);assert.equal(r.storybook.at(-1).choice,choice);r=validateSave(payload(r)).run;
  }
  const s=scene(l,2);r.pending=pending(s);assert.throws(()=>choose(r,0));r.pending=null;
 }
});
test('all three first-choice routes really have different later titles, paragraphs and options',()=>{
 for(const l of COMMUNITY_LINES){const second=[],last=[];for(const root of [0,1,2]){const r=l.afterPair?closePair():fresh();r.storyFlags[`choice:circle-${l.key}-0`]=root;r.storyFlags[`choice:circle-${l.key}-1`]=1;second.push(expandedCircleBranch(r,scene(l,1)));last.push(expandedCircleBranch(r,scene(l,2)));}for(const chapters of [second,last]){assert.equal(new Set(chapters.map(x=>x.title)).size,3);assert.equal(new Set(chapters.map(x=>x.text)).size,3);assert.equal(new Set(chapters.map(x=>JSON.stringify(x.branches))).size,3);}}
});
test('new messages respect first meetings, no-contact, cross-night spacing and one circle chapter per night',()=>{
 const r=fresh(14),a=scene(COMMUNITY_LINES[0],0),b=scene(COMMUNITY_LINES[1],0);r.relationships.mika.introduced=false;assert.equal(circleReady(r,a),false);r.relationships.mika.introduced=true;r.departures['player:mika']={resolution:'ended',contact:'none'};assert.equal(circleReady(r,a),false);delete r.departures['player:mika'];
 r.pending=pending(a);choose(r,2);assert.equal(circleReady(r,b),false);assert.equal(communityMessages(r).length,0);r.day=15;assert.equal(circleReady(r,scene(COMMUNITY_LINES[0],1)),false);r.day=17;assert.equal(circleReady(r,scene(COMMUNITY_LINES[0],1)),true);
});
test('post-separation program cannot precede the complete pair aftermath and does not restore sugar',()=>{
 const l=COMMUNITY_LINES.find(l=>l.afterPair),s=scene(l,0),r=fresh(14);assert.equal(circleReady(r,s),false);r.npcBonds['lin:mika']={status:'sugar'};assert.equal(circleReady(r,s),false);
 const ended=closePair(),d=ended.departures['pair:lin:mika'];d.contact='space';assert.equal(circleReady(ended,s),false);d.contact='none';assert.equal(circleReady(ended,s),false);d.contact='friends';d.phase='aftermath1';assert.equal(circleReady(ended,s),false);d.phase='closed';assert.equal(circleReady(ended,s),true);
 ended.pending=pending(s);choose(ended,1);assert.equal(ended.npcBonds['lin:mika'].status,'salt');assert.equal(d.resolution,'ended');assert.doesNotThrow(()=>validateSave(payload(ended)));
});
test('optional new content opens without another action, and choosing to postpone is not treated as a conflict',()=>{
 let r=validateSave(payload(fresh(14))).run;const q=r.queue.findIndex(q=>q.id==='circle-unbirthday-0');assert.ok(q>=0);const ap=r.ap;readMessage(r,q);assert.equal(r.pending.fromInbox,true);choose(r,2);assert.equal(r.ap,ap);assert.equal(r.relationships.ash.tension,0);r.day=17;r.pending=pending(scene(COMMUNITY_LINES[0],1));assert.doesNotMatch(currentEvent(r).text,/那次没能谈妥/);choose(r,0);assert.doesNotThrow(()=>validateSave(payload(r)));
});
test('unread eligible chapters are sealed as unchosen letters, and later chapters are not invented',()=>{
 const l=freshLegacy(),r=validateSave(payload(fresh(28),l)).run;finish(r);settle(r,l);assert.ok(r.letters.some(x=>x.id==='circle-unbirthday-0'));assert.equal(r.letters.some(x=>x.id==='circle-unbirthday-1'),false);assert.equal(r.storySeen.includes('circle-unbirthday-0'),false);assert.doesNotThrow(()=>validateSave(payload(r,l)));
});
test('existing save format and old route records need no resets or invented expansion history',()=>{
 const r=fresh(14);r.pending={type:'scene',id:'circle-tracking-0',npc:'lin',other:'mika'};choose(r,1);const record=structuredClone(r.storybook.at(-1));const copy=validateSave(payload(r));assert.deepEqual(copy.run.storybook.at(-1),record);assert.equal(copy.run.storySeen.some(id=>COMMUNITY_LINES.some(l=>id.startsWith('circle-'+l.key+'-'))),false);assert.equal(copy.version,VERSION);
});
