"use strict";
const Vault = (() => {
  const SIZE = 13;
  const directions = [
    { dx:0, dy:-1, en:"N", name:"北" },
    { dx:1, dy:0, en:"E", name:"東" },
    { dx:0, dy:1, en:"S", name:"南" },
    { dx:-1, dy:0, en:"W", name:"西" }
  ];
  const {heroes}=Adventurers;
  const {key,floors,foes,depths,deepest}=Dungeon;
  const memory=(s,n=s.floor)=>(s.maps[n]||(s.maps[n]=blankMap()));
  const isOpen=(s,x,y)=>floors[s.floor].cells.has(key(x,y));
  const positionKey=point=>key(point.x,point.y);
  const gateKey=n=>positionKey(floors[n].places.gate);
  const floorCleared=(s,n)=>memory(s,n).cleared.includes(gateKey(n));
  const blankMap=()=>({seen:[],walked:[],cleared:[],opened:[],sigil:false});
  const atKey = s => key(s.x,s.y);
  const roll = n => Math.floor(Math.random()*n);
  const encounterDistance = () => 3 + roll(7);
  const cap = (v,max) => Math.min(max,Math.max(0,v));
  const maxHP = (s,i) => heroes[i].hp + (s.level-1)*5 + Equipment.bonus(s,i,"hp");
  const maxMP = (s,i) => heroes[i].mp + (s.level-1)*2;
  const priest = heroes.findIndex(h=>h.skills.revive);
  const prayer = heroes[priest].skills.revive;
  const donationRate = 25;
  const donation = s => s.level*donationRate;
  const revivalHP = (s,i) => Math.ceil(maxHP(s,i)/2);
  const endgameUnlocked = s => floorCleared(s,11);
  const maxLevel = s => (s&&endgameUnlocked(s))?999:99;
  const xpCapLevel = 99;
  const stepXP = s => {
    const lv = Math.min(s.level, xpCapLevel);
    return lv <= 20 ? 24 + (lv - 1) * 14 : 290 + (lv - 20) * 20;
  };
  const clockLabel = tick => {
    const minutes = (18*60+40+tick)%(24*60);
    return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
  };
  function log(s,message,tone="plain") {
    s.logs.push({time:clockLabel(s.clock),message,tone});
    if(s.logs.length>180) s.logs.shift();
  }
  const newRules=()=>({version:12,autoBattle:false,lastPlans:heroes.map(()=>null),market:{away:true,stock:[...Supplies.pools[1]]}});
  function newRun() {
    const s={
      ...newRules(),...Equipment.starting(),floor:1,x:3,y:10,dir:0,steps:0,clock:2,level:1,xp:0,gold:120,kills:0,
      completed:false,battle:null,stepsUntilEncounter:encounterDistance(),
      heroes:[{hp:42,mp:8},{hp:28,mp:12},{hp:24,mp:21},{hp:30,mp:22}],
      pack:{potion:3,ether:2,ration:3},
      maps:{
        1:{seen:["3,11","3,10","3,9","3,8","3,7","3,6","3,5","4,7","5,7","2,5","1,5"],
           walked:["3,11","3,10"],cleared:[],opened:[],sigil:false},
        ...Object.fromEntries(depths.slice(1,11).map(n=>[n,blankMap()]))
      },logs:[]
    };
    s.logs=[
      {time:clockLabel(0),message:"一行は地下第一層「忘却の回廊」に足を踏み入れた。",tone:"gold"},
      {time:clockLabel(1),message:"石壁の松明が、行く手を静かに照らしている。",tone:"plain"},
      {time:clockLabel(2),message:"古い地図によれば、東の祭壇に封印の鍵が眠っている。",tone:"green"}
    ];
    return s;
  }
  const finite = (n,min=0) => Number.isFinite(n) && n>=min && Number.isInteger(n);
  function validWorld(s) {
    if(!s || !finite(s.floor,1) || !floors[s.floor] || !isOpen(s,s.x,s.y))return false;
    if(!finite(s.dir)||s.dir>3||!finite(s.level,1)||s.level>maxLevel(s)||typeof s.completed!=="boolean")return false;
    if(s.stepsUntilEncounter!==undefined && !finite(s.stepsUntilEncounter,1))return false;
    if(s.gateOpen!==undefined && s.gateOpen!==null && (!finite(s.gateOpen,1)||!floors[s.gateOpen]))return false;
    if(!["steps","clock","xp","gold","kills"].every(k=>finite(s[k])))return false;
    if(!Supplies.valid(s.pack))return false;
    if(!Equipment.valid(s))return false;
    if(!Array.isArray(s.heroes)||s.heroes.length!==4 || !s.heroes.every((h,i)=>h && finite(h.hp)&&finite(h.mp)&&h.hp<=maxHP(s,i)&&h.mp<=maxMP(s,i))||!s.heroes.some(h=>h.hp>0))return false;
    if(!s.maps||typeof s.maps!=="object")return false;
    for(const n of depths){
      const map=s.maps[n];
      if(!map){if(n<=11)return false;continue;}
      if(typeof map.sigil!=="boolean" || !["seen","walked","cleared","opened"].every(k=>Array.isArray(map[k])&&map[k].every(tile=>floors[n].cells.has(tile))))return false;
    }
    if(typeof s.autoBattle!=="boolean"||!combat.validTactics(s.lastPlans))return false;
    const market=s.market;
    if(!market||typeof market.away!=="boolean"||!Array.isArray(market.stock)||new Set(market.stock).size!==market.stock.length||
      !market.stock.every(id=>canSell(s,id)))return false;
    if(!Array.isArray(s.logs)||!s.logs.every(l=>l && typeof l.message==="string" && typeof l.time==="string" && typeof l.tone==="string"))return false;
    return true;
  }
  function validPosition(s,b) {
    return b && floors[s.floor].cells.has(b.tile) && isOpen(s,b.back?.x,b.back?.y);
  }
  function valid(s) {
    return s?.version===12 && validWorld(s) && (s.battle===null || (validPosition(s,s.battle)&&combat.valid(s)));
  }
  function upgradeParty(old) {
    const s={...old,...Equipment.starting(),...newRules(),completed:false,
      maps:{...old.maps,...Object.fromEntries(depths.filter(n=>n>3).map(n=>[n,blankMap()]))}};
    if(!validWorld(s))return null;
    const b=old.battle;
    if(old.version===2&&b!==null){
      if(!validPosition(old,b)||!finite(b.type)||!foes[b.type]||!finite(b.hp,1)||b.hp>Dungeon.previousHP[b.type]||
        !finite(b.round,1)||!finite(b.actor)||!s.heroes[b.actor]?.hp||!finite(b.focus)||!s.heroes[b.focus]?.hp||
        !Array.isArray(b.guards)||!b.guards.every(i=>finite(i)&&heroes[i]))return null;
      s.battle=combat.migrate(s,b);
    }else if(b&&!combat.upgrade(s))return null;
    if(!valid(s))return null;
    if(old.completed&&floorCleared(s,3))log(s,"深淵の冠が光った。地下三階の黒曜の玉座から、さらに下の階へ進める。","gold");
    return s;
  }
  function updateSkillPlans(saved) {
    function unavailable(plan,i) {
      if(plan?.kind!=="skill")return false;
      const ability=heroes[i]?.skills[plan.skill]??Adventurers.relicSkills[plan.skill];
      return !ability?.scope||ability.level>saved.level;
    }
    const s={...saved},b=saved.battle;
    if(Array.isArray(s.lastPlans))s.lastPlans=s.lastPlans.map((p,i)=>unavailable(p,i)?null:p);
    if(Array.isArray(b?.plans)&&Array.isArray(b.enemies)){
      const target=b.enemies.findIndex(e=>e?.hp>0);
      // Keep the saved initiative and cursor, including turns whose MP was already spent.
      s.battle={...b,plans:b.plans.map((p,i)=>{
        if(!unavailable(p,i))return p;
        return p.auto?{kind:"attack",target,auto:true}:{kind:"attack",target};
      })};
    }
    return s;
  }
  function restore(saved) {
    if(valid(saved))return saved;
    if(saved?.version===12&&saved.battle&&Array.isArray(saved.battle.enemies)){
      const s={...saved,battle:{...saved.battle,enemies:saved.battle.enemies.map(e=>
        e&&Dungeon.bossTypes.has(e.type)&&foes[e.type]?{...e,hp:Math.min(e.hp,combat.maxEnemyHP(saved.battle,saved.battle.enemies.indexOf(e)))}:e)}};
      if(valid(s))return s;
    }
    if(saved?.version===11){
      const battle=saved.battle?{depth:saved.floor,...saved.battle}:null;
      const s={...saved,version:12,battle};
      return valid(s)?s:newRun();
    }
    if(saved?.version===9||saved?.version===10){
      const resetB11=saved.version===9;
      const maps=resetB11?{...saved.maps,11:blankMap()}:{...saved.maps};
      const s={...saved,version:12,completed:resetB11?false:saved.completed,maps,market:{...saved.market,stock:[...(saved.market?.stock||[])]}};
      if(resetB11&&s.floor===11){
        s.floor=10;Object.assign(s,floors[10].places.gate);
        s.dir=directions.findIndex(d=>isOpen(s,s.x+d.dx,s.y+d.dy));
        s.battle=null;visit(s);
        log(s,"地下十一階「終極の竜廊」の地図が一新されたため、地下十階の下り階段へ戻った。","gold");
      }else if(s.battle&&Array.isArray(s.battle.enemies)){
        s.battle={...s.battle,enemies:s.battle.enemies.map(e=>
          e&&Dungeon.bossTypes.has(e.type)&&foes[e.type]?{...e,hp:Math.min(e.hp,foes[e.type].hp)}:e)};
      }
      s.market.stock=[...new Set(s.market.stock.filter(id=>canSell(s,id)))];
      return valid(s)?s:newRun();
    }
    if(saved?.version===8){
      const maps={...saved.maps,...Object.fromEntries(depths.filter(n=>!saved.maps?.[n]).map(n=>[n,blankMap()]))};
      const battle=saved.battle?{...saved.battle,enemies:Array.isArray(saved.battle.enemies)?saved.battle.enemies.map(e=>
        e&&Dungeon.bossTypes.has(e.type)&&foes[e.type]?{...e,hp:Math.min(e.hp,foes[e.type].hp)}:e):saved.battle.enemies}:null;
      const s={...saved,version:12,completed:false,maps,battle};
      if(!valid(s))return newRun();
      if(saved.completed&&floorCleared(s,10))log(s,"暁の王冠の奥に、漆黒の階段が開いた。地下十階の玉座から地下十一階へ進める。","gold");
      return s;
    }
    if(saved?.version>=3&&saved.version<=6)saved=updateSkillPlans(saved);
    if(saved?.version===6||saved?.version===7){
      const maps={...saved.maps,...Object.fromEntries(depths.filter(n=>!saved.maps?.[n]).map(n=>[n,blankMap()]))};
      const battle=saved.battle?{...saved.battle,enemies:Array.isArray(saved.battle.enemies)?saved.battle.enemies.map(e=>
        e&&Dungeon.bossTypes.has(e.type)&&foes[e.type]?{...e,hp:Math.min(e.hp,foes[e.type].hp),hits:Math.min(Math.max(1,e.hits||1),combat.bossMaxHits(saved.floor,e.type))}:e):saved.battle.enemies}:null;
      const s={...saved,version:12,completed:false,maps,battle};
      if(!valid(s))return newRun();
      if(saved.completed&&floorCleared(s,6))log(s,"始原の火の奥に、さらなる深層への道が開かれた。地下六階の炉心から地下七階へ進める。","gold");
      return s;
    }
    if(saved?.version===4||saved?.version===5){
      if(!Equipment.valid(saved,saved.version===5))return newRun();
      const s={...saved,...newRules(),stash:{...saved.stash},equipment:saved.equipment.map(worn=>({...worn}))};
      const returned=[];
      s.equipment.forEach((worn,i)=>{
        for(const slot of Object.keys(Equipment.slots)){
          const id=worn[slot];
          if(id&&!Equipment.canWear(i,id)){
            Equipment.storeItem(s,id);worn[slot]=null;
            returned.push(Equipment.items[id].name);
          }
        }
      });
      if(!validWorld(s)||(s.battle&&(!validPosition(s,s.battle)||!combat.upgrade(s)))||!valid(s))return newRun();
      if(returned.length)log(s,"職業に合わない装備を所持品に戻した。「"+returned.join("」「")+"」","gold");
      return s;
    }
    if(saved?.version===3||saved?.version===2)return upgradeParty(saved)??newRun();
    if(saved?.version!==1)return newRun();
    const {seen,walked,cleared,opened,keyFound,relic,completed,...old}=saved;
    if(!Array.isArray(cleared)||typeof keyFound!=="boolean"||typeof relic!=="boolean")return newRun();
    const first={seen,walked,cleared:[...cleared],opened,sigil:keyFound};
    if(relic&&!first.cleared.includes(gateKey(1)))first.cleared.push(gateKey(1));
    const s={...old,version:2,floor:1,completed:false,maps:{1:first,2:blankMap(),3:blankMap()}};
    if(s.battle){
      const oldMax=[44,54,152][s.battle.type];
      if(!oldMax || !finite(s.battle.hp,1) || s.battle.hp>oldMax || !Array.isArray(s.heroes))return newRun();
      s.battle={...s.battle,hp:Math.ceil(s.battle.hp*Dungeon.previousHP[s.battle.type]/oldMax),focus:s.heroes.findIndex(h=>h?.hp>0)};
    }
    const upgraded=upgradeParty(s);
    if(!upgraded)return newRun();
    if(completed&&relic)log(upgraded,"蒼の封印石が輝いた。守護者の間から地下二階へ進める。","gold");
    return upgraded;
  }
  function reveal(s) {
    const seen=new Set(memory(s).seen);
    seen.add(atKey(s));
    for(const [i,d] of directions.entries()){
      const distance=i===s.dir?4:2;
      for(let n=1;n<=distance;n++){
        const x=s.x+d.dx*n,y=s.y+d.dy*n;
        if(!isOpen(s,x,y))break;
        seen.add(key(x,y));
      }
    }
    memory(s).seen=[...seen];
  }
  const ahead = (s,d=s.dir) => ({x:s.x+directions[d].dx,y:s.y+directions[d].dy});
  function rotate(s,delta) {
    if(s.battle)return {kind:"blocked"};
    s.dir=(s.dir+delta+4)%4;
    reveal(s);
    return {kind:delta<0?"rotate-left":"rotate-right"};
  }
  function startBattle(s,type,tile,back) {
    const floor=floors[s.floor],boss=type===floor.boss;
    const types=boss?[type]:combat.formation(floor.roamingFoes,type,s.floor);
    s.battle=combat.create(s,types,tile,back);
    s.stepsUntilEncounter=encounterDistance();
    const enemies=combat.groupTypes(s.battle).map(t=>foes[t].name+(types.length===1?"":" ×"+types.filter(id=>id===t).length));
    const message=enemies.join("、")+"が現れた！";
    log(s,message,"combat");
    return {kind:"encounter",message};
  }
  function finish(s) {
    s.completed=true;
    log(s,"漆黒の竜玉を地上へ持ち帰った。十一層の迷宮を踏破！","gold");
    return {kind:"ending"};
  }
  function nearGate(s,n=s.floor) {
    const g=floors[n].places.gate;
    return s.floor===n && Math.abs(s.x-g.x)+Math.abs(s.y-g.y)<=1;
  }
  function markAt(s,tile,n=s.floor) {
    const mark=floors[n].marks[tile];
    if(mark==="gate" && floorCleared(s,n) && n<deepest && s.gateOpen===n)return "down";
    return mark;
  }
  function nearby(s) {
    const pos=atKey(s),front=positionKey(ahead(s));
    const tile=floors[s.floor].marks[pos]?pos:front;
    return {tile,mark:markAt(s,tile)};
  }
  function nearTown(s) {
    return s.floor===1 && nearby(s).mark==="stairs";
  }
  function visit(s) {
    const m=memory(s),tile=atKey(s);
    if(!m.walked.includes(tile))m.walked.push(tile);
    if(!nearTown(s))s.market.away=true;
    reveal(s);
  }
  function arrive(s,n,place) {
    const before=shopDepth(s);
    s.floor=n;
    Object.assign(s,floors[n].places[place]);
    s.gateOpen=place==="gate"&&floorCleared(s,n)&&n<deepest?n:null;
    s.dir=directions.findIndex(d=>isOpen(s,s.x+d.dx,s.y+d.dy));
    visit(s);
    if(shopDepth(s)>before)restockMarket(s);
  }
  function travel(s,n,place) {
    arrive(s,n,place);
    const message="地下"+n+"階「"+floors[n].name+"」に着いた。";
    log(s,message,"green");
    return {kind:"floor",message};
  }
  function departInn(s,n) {
    if(s.battle||!nearTown(s)||!depths.slice(1).includes(n)||!memory(s,n).walked.length)return {kind:"blocked"};
    s.clock++;
    return travel(s,n,"stairs");
  }
  function move(s,delta) {
    if(s.battle)return {kind:"blocked"};
    const next=ahead(s,(s.dir+(delta<0?2:0))%4);
    if(!isOpen(s,next.x,next.y))return {kind:"blocked",message:"石壁が行く手を塞いでいる。"};
    const floor=floors[s.floor],m=memory(s),tile=positionKey(next),mark=markAt(s,tile);
    if(mark==="gate"&&!m.sigil)return {kind:"blocked",message:floor.item+"が必要だ。"+floor.shrine+"を探そう。"};
    const back={x:s.x,y:s.y},wasOnGate=atKey(s)===gateKey(s.floor);
    Object.assign(s,next);s.steps++;s.clock++;
    if(s.gateOpen===s.floor && (wasOnGate || !nearGate(s)))s.gateOpen=null;
    visit(s);
    if(mark==="gate")return startBattle(s,floor.boss,tile,back);
    if(!mark){
      s.stepsUntilEncounter=(s.stepsUntilEncounter ?? encounterDistance())-1;
      if(s.stepsUntilEncounter===0){
        const pool=floor.roamingFoes;
        return startBattle(s,pool[roll(pool.length)],tile,back);
      }
    }
    if(nearTown(s)&&mark==="stairs"){
      receiveDelivery(s);
      if(floorCleared(s,deepest)&&!s.completed)return finish(s);
    }
    const hints={
      shrine:m.sigil?"静かな光が残っている。":floor.shrine+"を見つけた。調べてみよう。",
      treasure:m.opened.includes(tile)?"空の宝箱が残っている。":"古びた宝箱を見つけた。調べてみよう。",
      stairs:s.floor===1?"地上への階段だ。この先に宿と教会がある。":"上の階へ戻る階段だ。",
      down:"地下"+(s.floor+1)+"階へ続く下り階段だ。"
    };
    const message=hints[mark];
    if(message)log(s,message,"green");
    return {kind:"walk",message};
  }
  function search(s) {
    if(s.battle)return {kind:"blocked"};
    s.clock++;
    const {tile,mark}=nearby(s),floor=floors[s.floor],m=memory(s);
    if(mark==="down")return travel(s,s.floor+1,"stairs");
    if(mark==="stairs"){
      if(s.floor>1)return travel(s,s.floor-1,"gate");
      if(floorCleared(s,deepest)&&!s.completed)return goHome(s);
      receiveDelivery(s);return {kind:"base"};
    }
    if(mark==="shrine"){
      if(m.sigil)return {kind:"inspect",message:floor.item+"はすでに手に入れた。"};
      m.sigil=true;
      log(s,floor.discovery);
      log(s,"「"+floor.item+"」を入手。"+floor.gate+"へ向かおう。","gold");
      return {kind:"found",message:floor.item+"を手に入れた！"};
    }
    if(mark==="treasure"){
      if(m.opened.includes(tile))return {kind:"inspect",message:"宝箱はすでに空だ。"};
      m.opened.push(tile);
      const gold=35+20*(s.floor-1);
      const [potion,ether]=Supplies.pools[s.floor],found=s.floor>1?[potion,"ration",ether]:[potion,"ration"];
      s.gold+=gold;found.forEach(id=>Supplies.add(s,id));
      const message=gold+" G・"+found.map(id=>Supplies.items[id].name).join("・")+"を入手！";
      log(s,"宝箱から"+message,"gold");
      return {kind:"found",message};
    }
    if(mark==="gate"){
      if(!m.sigil)return {kind:"inspect",message:floor.item+"が必要だ。"+floor.shrine+"を探そう。"};
      return startBattle(s,floor.boss,tile,{x:s.x,y:s.y});
    }
    if(mark==="furnace")return {kind:"inspect",message:"炉神の去った大炉には、小さな金色の火が灯っている。"};
    reveal(s);
    const exits=directions.filter(d=>isOpen(s,s.x+d.dx,s.y+d.dy)).map(d=>d.name);
    const message="周囲を調べた。"+exits.join("・")+"に通路が続いている。";
    log(s,message);
    return {kind:"inspect",message};
  }
  function scene(s) {
    const front=ahead(s),open=isOpen(s,front.x,front.y),pos=atKey(s),frontKey=positionKey(front);
    const show=(name,flip=false,zoom=1)=>({name,flip,zoom});
    if(s.battle)return show(s.battle.tile===gateKey(s.floor)?"gate":"corridor",false,1.04);
    const here=markAt(s,pos),facing=markAt(s,frontKey);
    const mark=facing || (!open||here==="down"||here==="furnace"?here:undefined);
    if(mark==="furnace")return show("gate");
    if(["shrine","gate","stairs","down"].includes(mark))return show(mark);
    if(mark==="treasure"&&!memory(s).opened.includes(facing?frontKey:pos))return show("treasure");
    if(!open)return show("wall",s.dir===3,1+(s.x%3)*.014);
    const left=ahead(s,(s.dir+3)%4),right=ahead(s,(s.dir+1)%4);
    const l=isOpen(s,left.x,left.y),r=isOpen(s,right.x,right.y);
    if(l&&r)return show("cross");
    if(l||r)return show("branch",l);
    const d=directions[s.dir];
    if(!isOpen(s,front.x+d.dx,front.y+d.dy))return show("end");
    return show("corridor",s.dir===3 || s.dir===2,1+((s.x+s.y+2)%3)*.032);
  }
  function levelUp(s) {
    const limit=maxLevel(s);
    while(s.level<limit && s.xp>=stepXP(s)) {
      s.xp-=stepXP(s);s.level++;
      s.heroes.forEach((h,i)=>{
        if(h.hp===0)return;
        h.hp=cap(h.hp+8,maxHP(s,i));h.mp=cap(h.mp+4,maxMP(s,i));
      });
      log(s,"探索隊がレベル"+s.level+"に上がった。最大HP・MPと能力値が上昇！","gold");
      if(s.level===Adventurers.shadowLevel)log(s,"リネは「隠れる」を習得した。","green");
      if([20,40,60,80,99,200,400,600,800,999].includes(s.level))log(s,"リネの連続攻撃が最大"+Adventurers.comboMaxHits(s,1)+"回（発動率"+Adventurers.comboChance+"%）になった。","green");
      if([30,100,300,600].includes(s.level))log(s,"ガルド・セレス・オルフェの連続攻撃（僧侶は回復倍増）が最大"+Adventurers.comboMaxHits(s,0)+"回になった。","green");
      if(s.level>=100&&s.level%100===0)log(s,"新たな称号を獲得！　"+heroes.map((h,i)=>h.name+"「"+Adventurers.title(s,i)+"」").join("・"),"gold");
      for(const h of heroes){
        const learned=Object.values(h.skills).find(a=>a.level===s.level);
        if(learned)log(s,h.name+"は「"+learned.name+"」を習得した。","green");
      }
    }
    if(s.level>=limit){s.level=limit;s.xp=0;}
  }
  function win(s) {
    const b=s.battle,m=memory(s),floor=floors[s.floor],reward=combat.rewards(b);
    const boss=b.enemies.some(e=>e.type===floor.boss) && b.tile===gateKey(s.floor);
    const wasCleared=floorCleared(s,s.floor),wasCleared11=floorCleared(s,11);
    if(boss && !m.cleared.includes(b.tile))m.cleared.push(b.tile);
    if(boss && s.floor<deepest)s.gateOpen=s.floor;
    s.kills+=b.enemies.length;s.gold+=reward.gold;s.xp+=reward.xp;
    const message="戦闘に勝利！　"+b.enemies.length+"体を討伐。+"+reward.gold+" G　+"+reward.xp+" EXP";
    log(s,message,"gold");
    if(boss){
      log(s,wasCleared?"「"+floor.gate+"」の守護者を再び撃破した。":"「"+floor.reward+"」を入手した。","green");
      if(s.floor===11&&!wasCleared11)log(s,"やりこみ要素が解放された！　レベル上限が999になり、地下12階〜地下100階への道が開かれた！","gold");
    }
    const chest=Equipment.drop(s,boss,roll);
    if(chest)log(s,"敵が地下"+s.floor+"階の宝箱を落とした！","gold");
    s.battle=null;levelUp(s);
    return {kind:boss?"relic":"win",message,chestId:chest?.id};
  }
  function goHome(s) {
    s.clock++;s.battle=null;arrive(s,1,"stairs");receiveDelivery(s);
    log(s,"一行は地上への階段に戻った。","green");
    if(floorCleared(s,deepest)&&!s.completed)return finish(s);
    return {kind:"base"};
  }
  function rescue(s) {
    s.autoBattle=false;
    s.gold-=Math.floor(s.gold*.1);
    const home=goHome(s);
    const last=s.heroes.findIndex(h=>h.hp>0);
    log(s,"救援隊が瀕死の"+heroes[last].name+"と倒れた仲間を地上へ運んだ。所持金の一割を救助費として支払った。","gold");
    return home.kind==="ending"?home:{kind:"defeat"};
  }
  function escapeBattle(s,i) {
    const b=s.battle;
    const bypassed=b.tile===gateKey(s.floor) && floorCleared(s,s.floor) && s.floor<deepest;
    s.autoBattle=false;
    Object.assign(s,b.back);s.battle=null;
    if(bypassed)s.gateOpen=s.floor;
    reveal(s);
    log(s,heroes[i].name+"の合図で、一行は戦闘から退却した。"+(bypassed?"奥の下り階段が使える。":""),"green");
    return {kind:"fled",message:bypassed?"戦闘から退却した。下り階段が使える。":"戦闘から退却した。"};
  }
  function rest(s,base=false) {
    if(s.battle)return {kind:"blocked",message:"戦闘中は休息できない。"};
    if(base && !nearTown(s))return {kind:"blocked"};
    if(!base && s.pack.ration<1)return {kind:"blocked",message:"携帯食が足りない。地上の宿で補給しよう。"};
    if(!base)s.pack.ration--;
    s.heroes.forEach((h,i)=>{
      if(h.hp===0)return;
      const hp=maxHP(s,i),mp=maxMP(s,i);
      h.hp=base?hp:cap(h.hp+Math.ceil(hp*.5),hp);
      h.mp=base?mp:cap(h.mp+Math.ceil(mp*.5),mp);
    });
    s.clock+=base?60:15;
    const message=base?"宿で休み、生きている仲間のHPとMPが全回復した。":"生きている仲間で携帯食を分け合い、HPとMPを回復した。";
    log(s,message,"green");
    return {kind:"rest",message};
  }
  function useSupply(s,item,i) {
    if(!Supplies.isMedicine(item)||!heroes[i]||Supplies.count(s,item)<1)return {kind:"blocked",message:"この道具は使えない。"};
    const medicine=Supplies.items[item],h=s.heroes[i],stat=medicine.stat,max=stat==="hp"?maxHP(s,i):maxMP(s,i);
    if(h.hp===0)return {kind:"blocked",message:"死亡した仲間には道具を使えない。"};
    if(h[stat]>=max)return {kind:"blocked",message:"すでに全回復している。"};
    const amount=Math.min(max-h[stat],medicine.amount);
    s.pack[item]--;h[stat]+=amount;
    const message=medicine.name+"で"+heroes[i].name+"の"+stat.toUpperCase()+"が"+amount+"回復した。";
    return {kind:"item",message};
  }
  function useItem(s,item,i) {
    if(s.battle)return combat.queue(s,{kind:"item",item,target:i});
    const result=useSupply(s,item,i);
    if(result.kind==="item"){s.clock++;log(s,result.message,"green")}
    return result;
  }
  const products={...Supplies.items,...Equipment.items};
  const prices=Object.fromEntries(Object.values(products).map(item=>[item.id,item.price]));
  const deliveryChance=50;
  const baseSupplies=Supplies.pools[1];
  const shopDepth=s=>Math.max(s.floor,...Object.keys(s.maps).map(Number).filter(n=>s.maps[n]?.walked?.length))-1;
  const canSell=(s,id)=>{
    const item=products[id];
    if(!item?.price)return false;
    return baseSupplies.includes(id)||(item.depth>0&&item.depth<=shopDepth(s));
  };
  const shopStock=s=>[...baseSupplies,...s.market.stock.filter(id=>!baseSupplies.includes(id)&&canSell(s,id))];
  function restockMarket(s) {
    const limit=shopDepth(s),have=new Set(shopStock(s));
    for(const item of Object.values(products)){
      if(item.price>0&&item.depth>0&&item.depth<=limit&&!have.has(item.id)&&roll(100)<deliveryChance)have.add(item.id);
    }
    s.market.stock=[...have];
  }
  function receiveDelivery(s) {
    if(!s.market.away||s.battle||!nearTown(s))return;
    if(shopDepth(s)>0&&s.market.stock.length<=baseSupplies.length)restockMarket(s);
    else s.market.stock=shopStock(s);
    s.market.away=false;
  }
  function buy(s,id) {
    if(s.battle||!nearTown(s))return {kind:"blocked"};
    receiveDelivery(s);
    const gear=Object.hasOwn(Equipment.items,id),item=products[id];
    if(!canSell(s,id)||!shopStock(s).includes(id))return {kind:"blocked",message:"この品は今回入荷していません。"};
    if(s.gold<item.price)return {kind:"blocked",message:"所持金が足りない。"};
    s.gold-=item.price;
    if(gear)Equipment.storeItem(s,id);else Supplies.add(s,id);
    const message=item.name+"を"+item.price+" Gで購入した。";
    log(s,message);return {kind:"item",message};
  }
  function sellPrice(id) {
    const item=products[id];
    if(!item)return 0;
    if(item.price>0)return Math.max(1,Math.floor(item.price/2));
    const base=Equipment.kinds[item.kind]?.price||0;
    return base?Math.max(1,Math.floor(base/4)):0;
  }
  function sell(s,id) {
    if(s.battle||!nearTown(s))return {kind:"blocked"};
    const gear=Object.hasOwn(Equipment.items,id),item=products[id],value=sellPrice(id);
    if(!item||value<=0)return {kind:"blocked",message:"この品は売却できません。"};
    if(gear){
      if(!s.stash[id]||s.stash[id]<1)return {kind:"blocked",message:"売却できる装備がありません。"};
      if(--s.stash[id]===0)delete s.stash[id];
    }else{
      if(Supplies.count(s,id)<1)return {kind:"blocked",message:"売却できる道具がありません。"};
      s.pack[id]--;
    }
    s.gold+=value;
    const message=item.name+"を"+value.toLocaleString("ja-JP")+" Gで売却した。";
    log(s,message,"gold");return {kind:"item",message};
  }
  function prayerUnavailable(s) {
    if(s.level<prayer.level)return "習得はLv."+prayer.level+"。";
    if(s.heroes[priest].hp===0)return heroes[priest].name+"は死亡している。";
    if(s.heroes[priest].mp<prayer.cost)return "MPが足りない。";
    if(!s.heroes.some(h=>h.hp===0))return "死亡した仲間はいない。";
    return "";
  }
  function restoreLife(s,i) {
    const hp=revivalHP(s,i);
    s.heroes[i].hp=hp;
    return heroes[i].name+"がHP "+hp+"で生き返った。";
  }
  function castRevival(s,i) {
    const why=prayerUnavailable(s);
    if(why||s.heroes[i]?.hp!==0)return {kind:s.battle?"wait":"blocked",message:why||"死亡した仲間を選んでください。"};
    s.heroes[priest].mp-=prayer.cost;
    return {kind:"heal",message:heroes[priest].name+"の"+prayer.name+"。"+restoreLife(s,i)};
  }
  function prayInCamp(s,i) {
    if(s.battle)return {kind:"blocked"};
    const result=castRevival(s,i);
    if(result.kind==="heal"){s.clock++;log(s,result.message,"green")}
    return result;
  }
  function castFieldHeal(s,caster,skillId,target=-1) {
    if(s.battle)return {kind:"blocked",message:"戦闘中は戦闘コマンドから使用してください。"};
    const h=heroes[caster];
    if(!h)return {kind:"blocked"};
    const skills=Adventurers.skillsFor(s,caster);
    const a=Object.hasOwn(skills,skillId)?skills[skillId]:null;
    if(!a||a.effect!=="heal"||s.level<a.level)return {kind:"blocked",message:"この回復魔法はまだ習得していない。"};
    if(s.heroes[caster].hp===0)return {kind:"blocked",message:h.name+"は死亡している。"};
    if(s.heroes[caster].mp<a.cost)return {kind:"blocked",message:"MPが足りない。"};
    const base=Adventurers.power(s,caster,a);
    const healAmount=()=>Math.max(1,Math.round(base*(100-combat.powerSpread+roll(2*combat.powerSpread+1))/100));
    let targets;
    if(a.scope==="party"){
      if(!s.heroes.some((m,j)=>m.hp>0&&m.hp<maxHP(s,j)))return {kind:"blocked",message:"生きている仲間のHPは満タンです。"};
      targets=s.heroes.flatMap((m,j)=>m.hp>0?[j]:[]);
    }else{
      const m=s.heroes[target];
      if(!m||m.hp===0)return {kind:"blocked",message:"死亡した仲間には使えない。"};
      if(m.hp>=maxHP(s,target))return {kind:"blocked",message:heroes[target].name+"のHPは満タンです。"};
      targets=[target];
    }
    s.heroes[caster].mp-=a.cost;
    let mult=1;
    const maxC=Adventurers.comboMaxHits(s,caster),cRate=Adventurers.comboChanceFor(s,caster);
    if(maxC>1&&roll(100)<cRate)mult+=1+roll(maxC-1);
    const rep=Equipment.accessory(s,caster)?.repeat;
    if(rep&&roll(100)<rep)mult+=1;
    const changes=targets.map(j=>{
      const m=s.heroes[j],amount=Math.min(maxHP(s,j)-m.hp,healAmount()*mult);
      m.hp+=amount;
      return heroes[j].name+" +"+amount;
    });
    const boost=mult>1?"（回復効果 ×"+mult+"倍！）":"";
    const message=h.name+"の"+a.name+boost+"　"+changes.join("、");
    s.clock++;log(s,message,"green");
    return {kind:"heal",message};
  }
  function churchRevive(s,i) {
    if(s.battle||!nearTown(s))return {kind:"blocked",message:"地上の教会に戻ってください。"};
    if(s.heroes[i]?.hp!==0)return {kind:"blocked",message:"死亡した仲間を選んでください。"};
    const fee=donation(s);
    if(s.gold<fee)return {kind:"blocked",message:"お布施にはあと"+(fee-s.gold)+" G必要です。"};
    s.gold-=fee;s.clock++;
    const message="教会に"+fee+" Gを納めた。"+restoreLife(s,i);
    log(s,message,"green");
    return {kind:"heal",message};
  }
  function coords(n,place) {
    const p=floors[n].places[place];
    return "B"+n+"F　X"+String(p.x).padStart(2,"0")+" / Y"+String(p.y).padStart(2,"0");
  }
  function quest(s) {
    const n=depths.find(depth=>!floorCleared(s,depth));
    if(!n)return {stage:deepest,title:s.completed?"十一層の迷宮を踏破":"漆黒の竜玉を持ち帰る",
      text:s.completed?"漆黒の竜玉を地上へ届けた":"帰還石か地上への階段で街へ戻る",coords:s.completed?"探索目標達成":coords(1,"stairs")+"　地上への階段"};
    const f=floors[n];
    if(s.floor<n){
      const next=s.floor+1;
      return {stage:n-1,title:f.goal,text:"下り階段から地下"+next+"階へ進む",coords:coords(s.floor,"gate")+"　下り階段"};
    }
    const ready=memory(s,n).sigil;
    return {stage:n-1,title:f.goal,text:ready?f.gate+"で"+foes[f.boss].name+"に挑む":f.shrine+"で"+f.item+"を探す",
      coords:coords(n,ready?"gate":"shrine")+"　"+(ready?f.gate:f.shrine)};
  }
  function equip(s,i,slot,source) {
    const result=Equipment.change(s,i,slot,source,maxHP);
    if(result.kind==="gear")log(s,result.message,"green");
    return result;
  }
  function openChest(s,id) {
    const result=Equipment.claim(s,id);
    if(result.kind==="loot")log(s,result.message,"gold");
    return result;
  }
  const combat=createCombat({roll,log,maxHP,maxMP,useSupply,castRevival,win,rescue,escapeBattle});
  return {SIZE,key,floors,foes,depths,deepest,equip,openChest,directions,heroes,atKey,isOpen,ahead,memory,markAt,nearby,floorCleared,combat,maxHP,maxMP,maxLevel,endgameUnlocked,xpCapLevel,stepXP,
    newRun,restore,valid,rotate,move,search,scene,goHome,departInn,rest,useItem,buy,sell,sellPrice,prices,baseSupplies,shopDepth,shopStock,deliveryChance,receiveDelivery,quest,
    nearTown,priest,prayer,prayerUnavailable,prayInCamp,castFieldHeal,donationRate,donation,revivalHP,churchRevive};
})();
