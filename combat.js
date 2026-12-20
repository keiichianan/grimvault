"use strict";
function createCombat({roll,log,maxHP,maxMP,useSupply,castRevival,win,rescue,escapeBattle}) {
  const {foes}=Dungeon;
  const {heroes,stats,power,skillsFor,shadowArts}=Adventurers;
  const thief=heroes.findIndex(h=>h.job==="盗賊");
  const isHidden=(b,i)=>i===thief&&b?.hidden===true;
  const aliveHeroes=s=>s.heroes.flatMap((h,i)=>h.hp>0?[i]:[]);
  const living=b=>b.enemies.flatMap((e,i)=>e.hp>0?[i]:[]);
  const planner=s=>s.battle?.phase==="plan"?s.heroes.findIndex((h,i)=>h.hp>0&&!s.battle.plans[i]):-1;
  const hasActed=(b,side,i)=>b.phase==="resolve"&&b.order.slice(0,b.cursor).some(t=>t.side===side&&t.i===i);
  const blocked=message=>({kind:"blocked",message});
  function skillOf(s,i,id) {
    const skills=skillsFor(s,i);
    return Object.hasOwn(skills,id)?skills[id]:null;
  }
  const initiativeSpread=25, powerSpread=20;
  const scaled=(base,percent)=>Math.max(1,Math.round(base*percent/100));
  const range=(base,spread)=>[scaled(base,100-spread),scaled(base,100+spread)];
  const vary=(base,spread)=>scaled(base,100-spread+roll(2*spread+1));
  const floorLimits=[0,4,5,6,6,7,8,8,8,8,8,1],maxEnemies=8;
  const isBossRush=depth=>(Dungeon.floors[depth]?.templateFloor||depth)===11;
  const limitFor=depth=>isBossRush(depth)?1:(floorLimits[depth]||8);
  const depthScale=(depth,rate)=>depth<=11?1:1+(depth-11)*rate;
  const bossMaxHits=(depth,type)=>type===Dungeon.floors[11]?.boss?5:depth<=2?1:depth<=4?2:3;
  const rollBossHits=(depth,type)=>1+roll(bossMaxHits(depth,type));
  const hpScale=[0,1,.59,.43,.35,.31,.28,.26,.24],attackScale=[0,1,.68,.55,.48,.44,.41,.38,.36];
  const isBoss=e=>Dungeon.bossTypes.has(e.type);
  // The strength of a monster is fixed when it joins. Reinforcements never resize an existing combatant.
  const scaleOf=(e,table)=>isBoss(e)?1:table[e.size];
  const maxEnemyHP=(b,i)=>Math.round(foes[b.enemies[i].type].hp*scaleOf(b.enemies[i],hpScale)*depthScale(b.depth||1,0.28));
  function rewards(b) {
    const ds=depthScale(b.depth||1,0.25);
    return b.enemies.reduce((total,e)=>{
      const scale=scaleOf(e,hpScale)*ds;
      total.xp+=Math.round(foes[e.type].xp*scale);
      total.gold+=Math.round(foes[e.type].gold*scale);
      return total;
    },{xp:0,gold:0});
  }
  function formation(pool,lead,depth) {
    if(Dungeon.bossTypes.has(lead)||limitFor(depth)<=1)return [lead];
    const count=2+Math.floor((limitFor(depth)-1)*(roll(100)/100)**1.5);
    const others=pool.filter(type=>type!==lead);
    const types=[lead,others[roll(others.length)]];
    while(types.length<count)types.push(pool[roll(pool.length)]);
    return types;
  }
  const formationWeights=[50,30,15,5];
  function chooseFocus(s) {
    const alive=aliveHeroes(s),total=alive.reduce((sum,i)=>sum+formationWeights[i],0);
    let ticket=roll(total);
    for(const i of alive){
      if(ticket<formationWeights[i])return i;
      ticket-=formationWeights[i];
    }
  }
  function refreshFocus(s) {
    for(const e of s.battle.enemies){
      if(e.hp>0&&s.heroes[e.focus].hp===0)e.focus=chooseFocus(s);
    }
  }
  function addEnemy(s,b,type,size,joined=0) {
    const e={type,size,joined,hp:0,focus:chooseFocus(s),offset:b.enemies.filter(other=>other.type===type).length,
      weakened:false,slowed:false,slowNext:false};
    if(isBoss(e))e.hits=rollBossHits(s.floor,e.type);
    b.enemies.push(e);e.hp=maxEnemyHP(b,b.enemies.length-1);
    return e;
  }
  function create(s,types,tile,back) {
    const b={depth:s.floor,tile,back,round:1,phase:"plan",plans:heroes.map(()=>null),guards:[],hidden:false,order:[],cursor:0,enemies:[]};
    for(const type of types)addEnemy(s,b,type,types.length);
    return b;
  }
  function migrate(s,old) {
    const b=create(s,[old.type],old.tile,old.back),e=b.enemies[0];
    b.round=old.round;b.guards=[...old.guards];
    e.hp=Math.ceil(old.hp*maxEnemyHP(b,0)/Dungeon.previousHP[old.type]);
    e.focus=old.focus;e.weakened=Boolean(old.weakened);
    // Commands before this slot already executed and consumed their resources.
    for(let i=0;i<old.actor;i++)if(s.heroes[i].hp>0)b.plans[i]={kind:"spent"};
    return b;
  }
  function upgrade(s) {
    const b=s.battle;
    if(!Array.isArray(b?.enemies)||b.enemies.length<1||b.enemies.length>4)return false;
    const count=b.enemies.length,updated={...b,enemies:[]};
    for(const old of b.enemies){
      const oldMax=Math.round(Dungeon.previousHP[old?.type]*hpScale[count]);
      if(!oldMax||!Number.isSafeInteger(old.hp)||old.hp<0||old.hp>oldMax)return false;
      const e={...old,size:count,joined:0};
      if(isBoss(e))e.hits=rollBossHits(s.floor,e.type);
      updated.enemies.push(e);
      e.hp=Math.ceil(old.hp*maxEnemyHP(updated,updated.enemies.length-1)/oldMax);
    }
    s.battle=updated;
    if(!valid(s))return false;
    if(updated.phase==="resolve")remember(s);
    refreshFocus(s);
    return true;
  }
  const groupTypes=b=>[...new Set(b.enemies.map(e=>e.type))];
  const groupCode=(b,type)=>String.fromCharCode(65+groupTypes(b).indexOf(type));
  function code(b,i) {
    const type=b.enemies[i].type;
    return groupCode(b,type)+b.enemies.slice(0,i+1).filter(e=>e.type===type).length;
  }
  const enemyName=(b,i)=>foes[b.enemies[i].type].name+(b.enemies.length>1?" "+code(b,i):"");
  const agility=(b,i)=>Math.max(1,Math.round(foes[b.enemies[i].type].agility*depthScale(b.depth||1,0.08))-(b.enemies[i].slowed?6:0));
  const waiting=(b,i)=>b.enemies[i].joined===b.round;
  function intent(s,i) {
    const b=s.battle,e=b.enemies[i],moves=foes[e.type].moves;
    if(e.type===Dungeon.floors[s.floor].boss&&b.round%3===0&&(b.enemies.length<maxEnemies||b.enemies.some(foe=>foe.joined===b.round))){
      return {summon:true,move:{name:"仲間を呼ぶ",hits:0},targets:[],label:"増援",danger:true};
    }
    const pattern=moves[(b.round-1+e.offset)%moves.length],alive=aliveHeroes(s);
    const move=isBoss(e)?{...pattern,hits:e.hits}:pattern;
    let targets=alive,label="全員";
    if(move.target==="one"){
      targets=[alive.includes(e.focus)?e.focus:alive[0]];
      label=heroes[targets[0]].name;
    }else if(move.target==="front"||move.target==="back"){
      const front=move.target==="front",row=alive.filter(j=>(j<2)===front);
      if(row.length){targets=row;label=front?"前衛":"後衛"}
    }
    return {move,targets,label,danger:move.power>=1.4||move.hits>1};
  }
  function targetOptions(s,scope) {
    const b=s.battle;
    if(scope==="one")return living(b);
    if(scope==="group")return [...new Set(living(b).map(i=>b.enemies[i].type))];
    if(scope==="ally")return aliveHeroes(s);
    if(scope==="fallen")return s.heroes.flatMap((h,i)=>h.hp===0?[i]:[]);
    return [];
  }
  function itemAvailable(s,item) {
    const reserved=s.battle?.phase==="plan"?s.battle.plans.filter(p=>p?.kind==="item"&&p.item===item).length:0;
    return Supplies.count(s,item)-reserved;
  }
  function makeOrder(s) {
    const b=s.battle;
    const entry=(side,i,base)=>({side,i,speed:vary(base,initiativeSpread)});
    const order=aliveHeroes(s).filter(i=>b.plans[i]?.kind!=="spent").map(i=>entry("hero",i,stats(s,i).agility))
      .concat(living(b).map(i=>entry("enemy",i,agility(b,i))));
    // Break ties fairly after rolling an independent speed for each combatant.
    for(let j=order.length-1;j>0;j--){
      const k=roll(j+1);
      [order[j],order[k]]=[order[k],order[j]];
    }
    return order.sort((a,b)=>b.speed-a.speed);
  }
  function commandScope(s,i,p) {
    return p.kind==="skill"?skillOf(s,i,p.skill)?.scope:({attack:"one",item:"ally"})[p.kind];
  }
  function remember(s) {
    const b=s.battle;
    b.plans.forEach((p,i)=>{
      if(!p||p.auto||p.kind==="spent"||p.kind==="flee")return;
      const saved={...p};
      if(commandScope(s,i,p)==="one")saved.enemyType=b.enemies[p.target].type;
      s.lastPlans[i]=saved;
    });
  }
  function repeatCommand(s,i) {
    const b=s.battle,ids=living(b),previous=s.lastPlans[i];
    const fallback={kind:"attack",target:ids[0]};
    if(!previous||(previous.kind==="hide"&&!shadowArts(s,i)))return fallback;
    const p={...previous},a=p.kind==="skill"?skillOf(s,i,p.skill):null;
    if(p.kind==="skill"&&(!a||s.level<a.level||s.heroes[i].mp<a.cost))return fallback;
    if(p.kind==="item"&&itemAvailable(s,p.item)<1)return fallback;
    const scope=commandScope(s,i,p);
    if(scope==="one"){
      const same=ids.filter(j=>b.enemies[j].type===p.enemyType);
      p.target=same.includes(p.target)?p.target:(same[0]??ids[0]);
    }else if(scope==="group"){
      const groups=targetOptions(s,scope);if(!groups.includes(p.target))p.target=groups[0];
    }else if(scope==="fallen"){
      const fallen=targetOptions(s,scope);if(!fallen.length)return fallback;
      if(!fallen.includes(p.target))p.target=fallen[0];
    }else if(scope==="ally"||scope==="party"){
      const stat=p.kind==="item"?Supplies.items[p.item].stat:"hp",limit=stat==="hp"?maxHP:maxMP;
      const hurt=aliveHeroes(s).filter(j=>s.heroes[j][stat]<limit(s,j))
        .sort((a,b)=>s.heroes[a][stat]/limit(s,a)-s.heroes[b][stat]/limit(s,b));
      if(!hurt.length)return fallback;
      if(scope==="ally"&&!hurt.includes(p.target))p.target=hurt[0];
    }
    return p;
  }
  function autoRound(s) {
    if(!s.autoBattle||planner(s)<0)return blocked();
    let result;
    for(let i=planner(s);i>=0;i=planner(s)){
      result=queue(s,repeatCommand(s,i),true);
      if(result.kind==="blocked")return result;
    }
    return result;
  }
  function validTactics(plans) {
    return Array.isArray(plans)&&plans.length===heroes.length&&plans.every((p,i)=>{
      if(p===null)return true;
      if(!p||!["attack","guard","hide","item","skill"].includes(p.kind))return false;
      if(p.kind==="hide"&&i!==thief)return false;
      if(p.kind==="item"&&!Supplies.isMedicine(p.item))return false;
      const a=p.kind==="skill"?(heroes[i].skills[p.skill]??Adventurers.relicSkills[p.skill]):null;
      if(p.kind==="skill"&&!a?.scope)return false;
      const scope=a?.scope||({attack:"one",item:"ally"})[p.kind];
      if(scope==="one")return Number.isInteger(p.target)&&p.target>=0&&p.target<maxEnemies&&Number.isInteger(p.enemyType)&&Boolean(foes[p.enemyType]);
      if(scope==="group")return Number.isInteger(p.target)&&Boolean(foes[p.target]);
      if(scope==="ally"||scope==="fallen")return Number.isInteger(p.target)&&Boolean(heroes[p.target]);
      return true;
    });
  }
  function queue(s,command,automatic=false) {
    const i=planner(s);
    if(i<0)return blocked("現在はコマンドを入力できない。");
    const b=s.battle,p={kind:command.kind};
    if(p.kind==="guard"&&shadowArts(s,i))p.kind="hide";
    let scope;
    switch(p.kind){
      case "attack": scope="one";break;
      case "skill": {
        const a=skillOf(s,i,command.skill);
        if(!a||s.level<a.level)return blocked("この技はまだ習得していない。");
        if(s.heroes[i].mp<a.cost)return blocked("MPが足りない。");
        p.skill=command.skill;scope=a.scope;break;
      }
      case "item":
        if(!Supplies.isMedicine(command.item)||itemAvailable(s,command.item)<1)return blocked("使える道具が残っていない。");
        p.item=command.item;scope="ally";break;
      case "hide":
        if(!shadowArts(s,i))return blocked("隠れるをまだ習得していない。");
        break;
      case "guard": case "flee": break;
      default: return blocked("行動を選んでください。");
    }
    if(["one","group","ally","fallen"].includes(scope)){
      if(!targetOptions(s,scope).includes(command.target)){
        if(scope==="fallen")return blocked("死亡した仲間を選んでください。");
        if(scope==="ally")return blocked("生きている仲間を選んでください。");
        return blocked("対象を選んでください。");
      }
      p.target=command.target;
    }
    if(automatic)p.auto=true;
    b.plans[i]=p;
    if(planner(s)===-1){
      remember(s);b.order=makeOrder(s);b.phase="resolve";
      log(s,"第"+b.round+"巡　素早さに補正がかかり、行動順が決まった。","gold");
      return {kind:"ready"};
    }
    return {kind:"queued"};
  }
  function undo(s) {
    if(s.battle?.phase!=="plan")return blocked();
    const plans=s.battle.plans,i=plans.findLastIndex(p=>p&&p.kind!=="spent");
    if(i<0)return blocked();
    plans[i]=null;
    return {kind:"queued"};
  }
  function nextRound(s) {
    const b=s.battle;
    b.round++;b.phase="plan";b.plans=heroes.map(()=>null);b.order=[];b.cursor=0;
    for(const e of b.enemies){
      if(e.hp>0){e.focus=chooseFocus(s);if(isBoss(e))e.hits=rollBossHits(s.floor,e.type)}
      e.slowed=e.slowNext;e.slowNext=false;
    }
  }
  function enemyTargets(b,scope,target) {
    const alive=living(b);
    if(scope==="all")return alive;
    if(scope==="group")return alive.filter(i=>b.enemies[i].type===target);
    if(alive.includes(target))return [target];
    return [alive.find(i=>b.enemies[i].type===b.enemies[target].type)??alive[0]];
  }
  function affinity(type,element) {
    const e=foes[type];
    if(e.weak.includes(element))return 1.5;
    return e.resist.includes(element)?0.65:1;
  }
  function heroAction(s,i) {
    const b=s.battle,p=b.plans[i],name=heroes[i].name;
    b.guards=b.guards.filter(j=>j!==i);
    if(i===thief)b.hidden=false;
    if(p.kind==="hide"){
      b.hidden=true;
      return {kind:"hide",message:name+"は闇に隠れた。次に動くまで敵の攻撃は届かない。"};
    }
    if(p.kind==="flee")return escapeBattle(s,i);
    if(p.kind==="guard"){
      b.guards.push(i);
      return {kind:"guard",message:name+"は防御の構えを取った。"};
    }
    if(p.kind==="item"){
      const result=useSupply(s,p.item,p.target);
      return {kind:result.kind==="item"?"item":"wait",message:name+"の道具　"+result.message};
    }
    const a=p.kind==="skill"?skillOf(s,i,p.skill):null;
    const move=a?.name||"攻撃";
    if(a?.effect==="revive")return castRevival(s,p.target);
    if(a?.effect==="heal"){
      const targets=a.scope==="party"?aliveHeroes(s):[p.target].filter(j=>s.heroes[j].hp>0);
      if(!targets.length)return {kind:"wait",message:name+"は"+move+"を見送った。対象の仲間は死亡している。"};
      s.heroes[i].mp-=a.cost;
      let mult=1;
      const maxC=Adventurers.comboMaxHits(s,i),cRate=Adventurers.comboChanceFor(s,i);
      if(maxC>1&&roll(100)<cRate)mult+=1+roll(maxC-1);
      const rep=Equipment.accessory(s,i)?.repeat;
      if(rep&&roll(100)<rep)mult+=1;
      const changes=targets.map(j=>{
        const h=s.heroes[j],amount=Math.min(maxHP(s,j)-h.hp,vary(power(s,i,a)*mult,powerSpread));
        h.hp+=amount;
        return heroes[j].name+" +"+amount;
      });
      const boost=mult>1?"（回復効果 ×"+mult+"倍！）":"";
      return {kind:"heal",message:name+"の"+move+boost+"　"+changes.join("、")};
    }
    const scope=a?.scope||"one";
    const targets=enemyTargets(b,scope,p.target);
    if(!targets.length)return {kind:"wait",message:name+"は"+move+"を見送った。対象の群れはすでに倒れている。"};
    if(a)s.heroes[i].mp-=a.cost;
    const base=a?power(s,i,a):stats(s,i).strength,element=a?.element||"physical";
    function strike(j) {
      const e=b.enemies[j],ratio=affinity(e.type,element);
      const damage=Math.min(e.hp,vary(base*ratio,powerSpread));
      e.hp-=damage;
      if(e.hp===0){
        const ticket=b.order.slice(b.cursor).find(t=>t.side==="enemy"&&t.i===j);
        if(ticket)ticket.cancelled=true;
      }
      if(e.hp>0&&a?.effect==="weaken")e.weakened=true;
      if(e.hp>0&&a?.effect==="slow")e.slowNext=true;
      const mark=ratio>1?"弱点 ":ratio<1?"耐性 ":"";
      const effect=e.hp===0?"撃破":a?.effect==="weaken"?"攻撃低下":a?.effect==="slow"?"次巡減速":"";
      return code(b,j)+" "+mark+"−"+damage+(effect?"（"+effect+"）":"");
    }
    let message=name+"の"+move+"　"+targets.map(strike).join("、");
    const hitEnemies=[...targets];
    const maxCombo=Adventurers.comboMaxHits(s,i);
    let extraHits=0;
    const cRate=Adventurers.comboChanceFor(s,i);
    if(maxCombo>1&&roll(100)<cRate)extraHits+=1+roll(maxCombo-1);
    const repeat=Equipment.accessory(s,i)?.repeat;
    if(repeat&&roll(100)<repeat)extraHits+=1;
    for(let h=0;h<extraHits&&living(b).length;h++){
      const follow=enemyTargets(b,scope,p.target);
      if(!follow.length)break;
      message+=" ／ 連続攻撃"+(extraHits>1?"（"+(h+2)+"回目）":"")+"　"+follow.map(strike).join("、");
      for(const j of follow)if(!hitEnemies.includes(j))hitEnemies.push(j);
    }
    return {kind:"strike",message,hitEnemies};
  }
  function summon(s,i) {
    const b=s.battle,pool=Dungeon.floors[s.floor].roamingFoes,count=Math.min(1+roll(2),maxEnemies-b.enemies.length);
    const names=[];
    for(let j=0;j<count;j++){
      const type=pool[roll(pool.length)];
      addEnemy(s,b,type,3,b.round);
      names.push(enemyName(b,b.enemies.length-1));
    }
    return {kind:"summon",message:enemyName(b,i)+"が仲間を呼んだ！　"+names.join("、")+"が現れた。次の巡から行動する。"};
  }
  function enemyAction(s,i) {
    const b=s.battle,e=b.enemies[i],action=intent(s,i);
    if(action.summon)return summon(s,i);
    const {move}=action,base=foes[e.type].attack*scaleOf(e,attackScale)*depthScale(b.depth||1,0.14);
    const hits=new Map();
    let survivors=aliveHeroes(s).length,evacuate=false;
    for(let strike=0;strike<move.hits&&!evacuate;strike++){
      const targets=strike===0?action.targets:intent(s,i).targets;
      for(const j of targets){
        if(!hits.has(j))hits.set(j,[]);
        if(isHidden(b,j))continue;
        const h=s.heroes[j],before=h.hp,armor=Math.floor(stats(s,j).vitality/3);
        const protection=(b.guards.includes(j) ? .35 : 1)*(e.weakened ? .65 : 1);
        const damage=vary((base*move.power-armor)*protection,powerSpread);
        if(damage>=before&&survivors===1){
          h.hp=1;evacuate=true;
        }else h.hp=Math.max(0,before-damage);
        hits.get(j).push(before-h.hp);
        if(h.hp===0){
          survivors--;b.guards=b.guards.filter(k=>k!==j);
          const ticket=b.order.slice(b.cursor).find(t=>t.side==="hero"&&t.i===j);
          if(ticket)ticket.cancelled=true;
        }
      }
      if(targets.some(j=>s.heroes[j].hp===0))refreshFocus(s);
    }
    e.weakened=false;
    const changes=[...hits].map(([j,losses])=>isHidden(b,j)?heroes[j].name+"は隠れて回避（0ダメージ）":
      heroes[j].name+" −"+losses.join("・−")+(s.heroes[j].hp===0?"（死亡）":evacuate&&s.heroes[j].hp===1?"（瀕死）":""));
    const chain=move.hits>1?"（"+move.hits+"連撃）":"";
    return {kind:"enemy",message:enemyName(b,i)+"の"+move.name+chain+"　"+changes.join("、"),hitHeroes:[...hits.keys()].filter(j=>!isHidden(b,j)),evacuate};
  }
  function advance(s) {
    const b=s.battle;
    if(b?.phase!=="resolve")return blocked();
    while(b.cursor<b.order.length){
      const ticket=b.order[b.cursor++],i=ticket.i,enemy=ticket.side==="enemy";
      if(ticket.cancelled||(enemy?b.enemies[i]:s.heroes[i]).hp===0)continue;
      s.clock++;
      const result=enemy?enemyAction(s,i):heroAction(s,i);
      if(!s.battle)return result;
      const tone=enemy?"combat":["heal","guard","hide","item"].includes(result.kind)?"green":"plain";
      log(s,result.message,tone);
      if(!living(b).length)return win(s);
      if(result.evacuate)return rescue(s);
      while(b.order[b.cursor]?.cancelled)b.cursor++;
      if(b.cursor===b.order.length)nextRound(s);
      return result;
    }
    nextRound(s);
    return {kind:"round"};
  }
  function valid(s) {
    const b=s.battle;
    const integer=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
    if(!b||!["plan","resolve"].includes(b.phase)||!integer(b.round,1)||!Array.isArray(b.enemies)||b.enemies.length<1||b.enemies.length>maxEnemies)return false;
    if(!b.enemies.every((e,i)=>e&&integer(e.type)&&foes[e.type]&&integer(e.size,1)&&e.size<=maxEnemies&&integer(e.joined)&&e.joined<=b.round&&(!isBoss(e)||(integer(e.hits,1)&&e.hits<=bossMaxHits(s.floor,e.type)))&&integer(e.hp)&&e.hp<=maxEnemyHP(b,i)&&integer(e.offset)&&
      integer(e.focus)&&heroes[e.focus]&&["weakened","slowed","slowNext"].every(k=>typeof e[k]==="boolean"))||!living(b).length)return false;
    if(b.hidden!==undefined&&(typeof b.hidden!=="boolean"||(b.hidden&&(!shadowArts(s,thief)||s.heroes[thief].hp===0))))return false;
    if(!Array.isArray(b.guards)||!b.guards.every(i=>integer(i)&&heroes[i])||!Array.isArray(b.plans)||b.plans.length!==heroes.length)return false;
    if(!b.plans.every((p,i)=>{
      if(p===null)return true;
      if(!p||!["attack","skill","item","guard","hide","flee","spent"].includes(p.kind))return false;
      if(p.kind==="hide"&&!shadowArts(s,i))return false;
      const a=p.kind==="skill"?skillOf(s,i,p.skill):null;
      if(p.kind==="skill"&&(!a||s.level<a.level))return false;
      if(p.kind==="item"&&!Supplies.isMedicine(p.item))return false;
      const scope=a?.scope||({attack:"one",item:"ally"})[p.kind];
      if(scope==="one")return integer(p.target)&&Boolean(b.enemies[p.target]);
      if(scope==="group")return groupTypes(b).includes(p.target);
      if(scope==="ally"||scope==="fallen")return integer(p.target)&&Boolean(heroes[p.target]);
      return true;
    }))return false;
    if(!Array.isArray(b.order)||!integer(b.cursor))return false;
    if(b.phase==="plan")return b.cursor===0&&b.order.length===0&&planner(s)>=0;
    if(!b.order.length||b.cursor>=b.order.length||b.order.length>heroes.length+b.enemies.length)return false;
    const used=new Set();
    return b.order.every((t,j)=>{
      if(!t||!integer(t.i)||!integer(t.speed,1)||(j&&t.speed>b.order[j-1].speed))return false;
      const id=t.side+t.i;
      if(used.has(id))return false;
      used.add(id);
      return t.side==="enemy"?Boolean(b.enemies[t.i]):t.side==="hero"&&Boolean(b.plans[t.i])&&b.plans[t.i].kind!=="spent";
    });
  }
  return {formation,floorLimits,maxEnemies,bossMaxHits,formationWeights,refreshFocus,create,migrate,upgrade,waiting,validTactics,autoRound,valid,planner,hasActed,isHidden,queue,undo,advance,living,groupTypes,groupCode,code,enemyName,agility,
    intent,targetOptions,itemAvailable,maxEnemyHP,rewards,affinity,range,initiativeSpread,powerSpread};
}
