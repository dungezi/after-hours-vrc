import { PEOPLE } from './data.js';
import { departureContactReason } from './separation-stories.js';

export const INFLUENCE_IDS=['influence-response','influence-followup'];
const key=(a,b)=>[a,b].sort().join(':');
const names=cast=>cast.map(id=>PEOPLE.find(p=>p.id===id).name);
const clamp=n=>Math.max(0,Math.min(100,n));
const known=(r,id)=>r.relationships[id]?.introduced&&!departureContactReason(r,id);
const voice={raina:'雨音把话打了两遍才发送：“我想慢一点，但不是没有自己的想法。”',ash:'阿澈这次没有先替大家找台阶：“我也想有一次，只决定自己要不要去。”',mika:'小满把邀请从日历上拿下来：“我想被记住，也想知道你是真的愿意。”',rei:'零点合上工程窗口：“先别忙着解决，让我把问题讲完。”',lin:'凛关掉背景音乐：“这段话不用有人负责圆场。”',yuki:'弥生把改到一半的草稿放在旁边：“这回不是把哪里修好就可以了。”'};
const corners={
  'ash:lin':'阿澈贴了一份“完全不需要主持”的活动说明。凛看完第一行就笑了：连自由活动都写了流程，果然很像他。',
  'ash:mika':'小满拍到阿澈迎新人时把左右手比反了。两人看着那张照片，一个想留作花絮，一个先想确认新人有没有介意。',
  'ash:raina':'阿澈发来一张迷宫入口的照片，雨音在门边画了个小问号。原来他们都想去，却都以为对方只是在客气。',
  'ash:rei':'零点给传送门旁那块说明牌修好了错字。阿澈谢完才发现，两人已经聊了十分钟，却还没交换过各自最喜欢的地图。',
  'ash:yuki':'弥生做了一只歪着走的小纸鸟，阿澈想拿它当迎新路标。她犹豫了一会儿：喜欢被用上，也想让它有时只是一只玩具。',
  'lin:mika':'小满发来一张舞台没开灯的空镜，凛回了三首完全不同的配乐。她们第一次为没有演出的十秒钟争论该用什么声音。',
  'lin:raina':'凛把舞池音乐关低，雨音打字问能不能只学一个动作。两人都没开教程，电子猫的尾巴却先踩到了节拍。',
  'lin:rei':'凛发给零点一首没有鼓点的歌，零点认真标出了灯该在哪一秒变暗。她回了一句：“也可以这次什么都不做，只听。”',
  'lin:yuki':'凛试戴弥生做的发光耳机，结果右耳比左耳亮一拍。她想把这个小失误留下，弥生却已经打开了修改面板。',
  'mika:raina':'小满收藏了雨音发来的云。那天云后面终于多出一句邀请，却没有写几点；两人第一次发现自己理解的“等会儿”差了整整一小时。',
  'mika:rei':'零点上线时，小满那边已经接近睡觉。她留下两张照片问他更喜欢哪张，他在自己的下午回了一段关于光的碎碎念。',
  'mika:yuki':'小满想拍纸鸟起飞，弥生一直等它转弯更自然一点。最后飞过镜头的只有翅膀尖，两人都先笑了，接着才想起照片还没拍成。',
  'raina:rei':'雨音说想看世界里的日出，零点看了一眼现实窗外：他那边太阳正高。两人开始聊同一句“早安”会落在怎样不同的一天。',
  'raina:yuki':'弥生做了一把没有碰撞的小伞，雨音拿着它照样被雨穿过。她们研究了一会儿，决定先给这个没用的东西取个很厉害的名字。',
  'rei:yuki':'零点想把那盏灯调得更暖，弥生偏要保留一点蓝。两个人各截了一张图，才发现各自显示器上的颜色根本不是一回事。',
};

// 记录发生过的具体选项；邀请动作本身不改变 NPC 之间的关系。
export function seedInfluences(run,event,p,c,index) {
  if(!/^(together$|group-|circle-|multi-)/.test(p.id))return '';
  const targets=new Map();
  if(event.npc&&event.other&&(c.otherRel||c.pairEffects))targets.set(key(event.npc,event.other),[event.npc,event.other]);
  for(const x of c.bondChanges||[])targets.set(key(...x.cast),x.cast);
  let added=false;
  for(const [pair,cast] of targets) {
    if(!cast.every(id=>known(run,id)))continue;
    // 重复同一个选择不刷故事；改变建议会留下另一条按顺序接续的后续。
    if(run.npcInfluences.some(x=>key(...x.cast)===pair&&x.source.id===p.id&&x.source.choice===index))continue;
    const negative=c.npcLinkDelta<0||c.pairEffects?.tension>0||c.rel?.tension>0||c.rel?.trust<0||c.otherRel?.tension>0||c.otherRel?.trust<0||c.bondChanges?.some(x=>key(...x.cast)===pair&&x.effects.tension>0);
    const mode=c.influenceMode||(negative?'pressure':'bridge');
    if(run.npcInfluences.length>=160)continue;
    run.npcInfluences.push({cast:[...cast].sort(),source:{id:p.id,day:run.day,title:event.title,label:c.label,choice:index,book:run.storybook.length},mode,days:[],choices:[],status:run.npcBonds[pair]?.status||'friend'});
    added=true;
  }
  return added?' 这句话会怎样留在他们之间，还要等之后的相处。两人后续的消息将出现在「朋友 → 近况」，不会在此刻替他们确认或结束关系。':'';
}
export function influenceMatches(r,q) {
  const x=r.npcInfluences?.[q.influence];
  return Number.isInteger(q.influence)&&!!x&&INFLUENCE_IDS.includes(q.id)&&q.npc===x.cast[0]&&q.other===x.cast[1]&&q.index===INFLUENCE_IDS.indexOf(q.id);
}
export function influenceReady(r,q) {
  if(!influenceMatches(r,q))return false;
  const x=r.npcInfluences[q.influence],pair=key(...x.cast),d=r.departures['pair:'+pair];
  const previous=r.npcInfluences.findIndex(y=>key(...y.cast)===pair&&y.days.length<2);
  const last=Math.max(0,...r.npcInfluences.filter(y=>key(...y.cast)===pair).flatMap(y=>y.days));
  return previous===q.influence&&x.days.length===q.index&&r.day>=Math.max(x.days.at(-1)||x.source.day,last)+2&&x.cast.every(id=>known(r,id))&&d?.resolution!=='active'&&(!d||d.resolution!=='ended'||d.phase==='closed'&&d.contact==='friends');
}
export function influenceMessages(r) {
  return r.npcInfluences.flatMap((x,influence)=>{const index=x.days.length,q={type:'scene',id:INFLUENCE_IDS[index],npc:x.cast[0],other:x.cast[1],index,influence,optional:true};return index<2&&influenceReady(r,q)?[q]:[];});
}
export function influenceScene(r,q) {
  if(!influenceMatches(r,q))return null;
  const x=r.npcInfluences[q.influence],[a,b]=names(x.cast),[aid,bid]=x.cast,pressure=x.mode==='pressure',space=x.mode==='space';
  const source=`第 ${x.source.day} 夜的「${x.source.title}」里，你选择了「${x.source.label}」。`;
  const now=r.npcBonds[key(...x.cast)]?.status||'friend';
  const changed=now!==x.status?'\n\n这期间两人的关系已经改变。旧建议不再照原计划执行，今晚只谈现在各自愿意保留的联系。':'';
  const phase=now==='sugar'?'已有的砂糖称呼没有替他们解决这件事。':now==='salt'?'他们已经放下砂糖称呼，这次谈话不代表复合。':'共同做一件小事，也可以一直只是朋友。';
  if(q.index===0) {
    const text=pressure?`${a}没有照着你当时的安排去邀请${b}。${b}也听到了那个建议，却不愿只作为被说服的人出现。两人后来的一次闲聊比平时短，话题绕回那晚，谁都没有先接下去。`:space?`你没替两人排好下一次见面。${a}试着自己发出一条短邀请，${b}却没有立刻答应：不是不想见，是还不知道这次能不能只做自己。空出来的时间没有自动变成疏远，也还没变成默契。`:`${a}试着接续那晚的话题，${b}真的来了，却提出了不同的玩法。你原本想促成的小计划，需要他们自己重新商量；顺利开口不等于已经有了共同答案。`;
    return {npc:aid,other:bid,title:pressure?'那句话后来绕了回来':space?'没有替他们填满的空白':'邀请之后，还有一半没说完',subtitle:`关系的回声 · ${a} × ${b} · 1 / 2`,text:source+'\n\n'+corners[key(...x.cast)]+'\n\n'+text+'\n\n'+voice[bid]+changed+'\n\n'+phase,choices:[
      {label:pressure?'承认自己替人作了主，先听两人各自说':'问各自愿意做哪一小部分，允许答案不同',text:`${a}讲完了自己愿意尝试的部分，${b}没有被要求马上答应。两人暂时只保留一个能随时撤回的小邀请，是否继续要看之后。`,influencePath:0},
      {label:'把这次谈话还给他们，不代传也不追问结果',text:`你不再替两人归纳答案。${b}说会自己回复${a}，也可能只是解释为什么这次不去。你们约好等他们愿意时再听。`,influencePath:1},
      {label:pressure?'说自己也是好意，希望他们各退一步':'替他们答应下一次，觉得多见面总会熟起来',text:`${b}没有接受代替自己作出的承诺。${a}也收回了那份不完整的邀请。他们决定先把谁能替谁说话这件事讲明白。`,influencePath:2},
    ].map(c=>({...c,effects:{},rel:{},outcome:'influence-read'}))};
  }
  const path=x.choices[0],last=r.storybook.findLast(e=>e.id===INFLUENCE_IDS[0]&&e.cast.includes(aid)&&e.cast.includes(bid));
  const echo=last?`后来你选择了「${last.options[path]}」。`:'上次的谈话已经留给彼此两晚。';
  const text=path===0?(pressure?`${a}与${b}后来把那次尴尬重新讲了一遍。道歉让谈话能继续，却没有让${b}立刻愿意赴约。两人决定先从普通聊天开始，之前的安排暂时作废。`:`${a}讲了一个不必完成的点子，${b}改掉其中一半。最后留下的是两人都能接受的小尝试，和最初的计划已经很不一样。`):path===1?`${a}和${b}分别联系了你。他们没有形成同一个答案：一个愿意改天再约，一个这周想先独处。两人已经直接说清，没有请你再替谁游说。`:`${b}明确拒绝了被代定的安排，${a}也表示不想靠不断退让继续。这不是你选一句话就能挽回的分歧。两人准备减少一点共同安排，把接下来怎么联系留给自己。`;
  return {npc:aid,other:bid,title:path===0?(pressure?'道歉没有附带赴约条件':'被两个人改过的计划'):path===1?'他们给出了不同的答案':'这一次，没有接受你的安排',subtitle:`关系的回声 · ${a} × ${b} · 2 / 2`,text:source+'\n\n'+echo+'\n\n'+text+changed+'\n\n'+phase,choices:[
    {label:path===2?'承认自己的责任，尊重减少共同安排的决定':'按他们实际答应的范围回应，不补写更多承诺',text:path===2?'你没有要求他们用和好证明自己已经道歉。两人接受你停止代定安排，之前的压力仍需要时间消化。':'你记住了哪些部分被答应，哪些没有。两人之间多了一点能把话说清的信任，没有因此自动更换关系称呼。',influencePath:0},
    {label:'接受这次各自安排，把注意力放回自己的生活',text:'没有新的撮合，也没有要求谁交一份关系进度。各自的决定被保留下来，今晚到这里就足够了。',influencePath:1},
    {label:'再劝一次，希望他们为了大家尽快和好',text:`${a}和${b}都没有答应。他们以后会先直接沟通，暂时少把共同安排交给你。你仍是朋友，却不能替他们决定靠近或远离。`,influencePath:2},
  ].map(c=>({...c,effects:{},rel:{},outcome:'influence-read'}))};
}
export function resolveInfluence(r,p,c) {
  const x=r.npcInfluences[p.influence],pair=key(...x.cast),path=c.influencePath;
  // 变化来自当事人在后续故事中的回应；压力分支的道歉只能缓解，不能直接刷回信任。
  const repair=x.mode==='pressure'||x.choices[0]===2;
  const effect=p.index===0&&x.mode==='pressure'?(path===2?{link:-2,trust:-3,tension:5}:{link:-1,trust:-1,tension:2}):path===2?{link:-2,trust:-2,tension:4}:path===1?{link:0,trust:0,tension:-1}:repair?{link:1,trust:1,tension:-2}:{link:2,trust:2,tension:-2};
  const changes=[],[a,b]=names(x.cast),bond=r.npcBonds[pair];
  const before=r.npcLinks[pair]||0;r.npcLinks[pair]=clamp(before+effect.link);
  if(before!==r.npcLinks[pair])changes.push({label:a+'与'+b+'·熟悉度',delta:r.npcLinks[pair]-before});
  if(bond?.status==='sugar')for(const k of ['trust','tension']){const before=bond[k];bond[k]=clamp(before+effect[k]);if(before!==bond[k])changes.push({label:a+'与'+b+'·'+(k==='trust'?'信任':'压力'),delta:bond[k]-before});}
  x.days.push(r.day);x.choices.push(path);
  if(p.index===0&&path===0)r.storyFlags['together:'+pair]=true;
  return changes;
}
export function validInfluences(r) {
  if(!Array.isArray(r.npcInfluences)||r.npcInfluences.length>160)return false;
  const seen=new Set();
  return r.npcInfluences.every(x=>{
    if(!x||!Array.isArray(x.cast)||x.cast.length!==2||x.cast[0]>=x.cast[1]||!x.cast.every(id=>r.relationships[id]?.introduced)||!['bridge','space','pressure'].includes(x.mode)||!['friend','sugar','salt'].includes(x.status)||!Array.isArray(x.days)||x.days.length>2||!Array.isArray(x.choices)||x.choices.length!==x.days.length||x.choices.some(c=>!Number.isInteger(c)||c<0||c>2))return false;
    const s=x.source,e=r.storybook[s?.book],unique=key(...x.cast)+'/'+s?.id+'/'+s?.choice;
    if(seen.has(unique)||!Number.isInteger(s?.book)||!Number.isInteger(s?.choice)||!e||e.partial||! /^(together$|group-|circle-|multi-)/.test(s.id)||e.id!==s.id||e.day!==s.day||e.title!==s.title||e.choice!==s.choice||e.options[e.choice]!==s.label||!x.cast.every(id=>e.cast.includes(id)))return false;
    seen.add(unique);
    return x.days.every((day,i)=>Number.isInteger(day)&&day>=(i?x.days[i-1]:s.day)+2&&day<=r.day&&r.storybook.some(e=>e.id===INFLUENCE_IDS[i]&&e.day===day&&e.choice===x.choices[i]&&x.cast.every(id=>e.cast.includes(id))));
  });
}
