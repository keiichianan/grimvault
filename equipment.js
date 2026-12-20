"use strict";
const Equipment = (() => {
  const slots={weapon:"武器",armor:"防具",accessory:"アクセサリー"};
  const martial=["戦士","盗賊"],casters=["魔術師","僧侶"];
  const kinds={
    sword:{name:"剣",slot:"weapon",jobs:["戦士"],price:80},dagger:{name:"短剣",slot:"weapon",jobs:martial,price:66},staff:{name:"杖",slot:"weapon",jobs:casters,price:74},
    heavy:{name:"鎧",slot:"armor",jobs:["戦士"],price:82},leather:{name:"革鎧",slot:"armor",jobs:martial,price:58},
    chest:{name:"胸当て",slot:"armor",jobs:martial,price:72},robe:{name:"ローブ",slot:"armor",jobs:casters,price:60},
    accessory:{name:"アクセサリー",slot:"accessory",jobs:["戦士","盗賊","魔術師","僧侶"],price:90}
  };
  const items={};
  function add(id,name,kind,depth,bonuses,special={}) {
    const type=kinds[kind],price=(type.price+(special.repeat||special.technique?22:0))*depth*(depth+1)/2;
    items[id]={id,name,kind,slot:type.slot,depth,price,bonuses,...special};
  }
  add("longsword","鋼の長剣","sword",0,{strength:2});
  add("dagger","影縫いの短剣","dagger",0,{agility:2});
  add("moonStaff","月影の杖","staff",0,{intellect:2});
  add("holyStaff","白樺の聖杖","staff",0,{intellect:2});
  add("breastplate","騎士の胸当て","chest",0,{vitality:3});
  add("leather","森渡りの革鎧","leather",0,{vitality:3});
  add("cloak","星詠みの外套","robe",0,{vitality:3});
  add("robe","巡礼者の法衣","robe",0,{vitality:3});

  const blades=["青銅の曲刀","潮鋼の剣","黒曜の剣","翠牙の双刃","銀星の細剣","陽炉の大剣","白霜の大剣","雷霆の長剣","刻輪の聖剣","虚無を断つ暁剣","黒竜の大剣"];
  const staves=["琥珀の杖","潮読みの杖","黒晶の杖","古樹の祭杖","星蝕の錫杖","始原の火杖","氷鐘の錫杖","紫電の魔杖","時砂の聖杖","終焉の星杖","竜王の星杖"];
  const armors=["鋲打ちの鎧","潮鋼の鎖帷子","黒曜の重鎧","古樹の鱗鎧","星銀の甲冑","陽炉の重鎧","氷鉄の重鎧","雷紋の甲冑","黄金刻の重鎧","暁王の聖甲冑","漆黒竜の聖鎧"];
  const daggers=["斥候の短剣","潮牙の短剣","黒硝子の短剣","翡翠の牙","銀月の短剣","陽炎の短剣","氷牙の短剣","迅雷の短剣","砂時計の刃","影絶ちの短剣","黒竜牙の短剣"];
  const leathers=["なめし革の鎧","水蛇の革鎧","影狼の革鎧","樹竜の革鎧","星獣の革鎧","火蜥蜴の革鎧","凍狼の革鎧","嵐獅子の革鎧","砂塵の革鎧","深淵の黒革鎧","黒竜鱗の革鎧"];
  const chests=["青銅の胸当て","珊瑚の胸当て","影鉄の胸当て","翠木の胸当て","星銀の胸当て","炉鋼の胸当て","白霜の胸当て","雷鋼の胸当て","時金の胸当て","虚空の胸当て","竜骨の胸当て"];
  const robes=["旅のローブ","潮紋のローブ","夜晶のローブ","深緑のローブ","星詠みのローブ","暁光のローブ","氷霧のローブ","雷雲のローブ","時詠みの法衣","暁星の聖衣","黒竜翼の聖衣"];
  const deepTierName=d=>d>=90?"創世":d>=70?"神域":d>=50?"星界":d>=30?"虚空":"深淵";
  for(const depth of Dungeon.depths){
    const suf=depth>blades.length?"+"+(depth-11):"";
    const t=deepTierName(depth);
    add("blade"+depth,blades[depth-1]||(t+"の大剣"+suf),"sword",depth,{strength:4*depth,agility:depth});
    add("knife"+depth,daggers[depth-1]||(t+"の短剣"+suf),"dagger",depth,{strength:2*depth,agility:3*depth});
    add("staff"+depth,staves[depth-1]||(t+"の星杖"+suf),"staff",depth,{intellect:4*depth,strength:depth});
    add("armor"+depth,armors[depth-1]||(t+"の聖鎧"+suf),"heavy",depth,{vitality:6*depth});
    add("leather"+depth,leathers[depth-1]||(t+"の革鎧"+suf),"leather",depth,{vitality:3*depth,agility:2*depth});
    add("chest"+depth,chests[depth-1]||(t+"の胸当て"+suf),"chest",depth,{vitality:5*depth,agility:depth});
    add("robe"+depth,robes[depth-1]||(t+"の聖衣"+suf),"robe",depth,{vitality:3*depth,intellect:2*depth});
    if(depth>11){
      add("deepHeart"+depth,t+"の心珠"+suf,"accessory",depth,{hp:20*depth,vitality:Math.round(2.5*depth),strength:Math.round(1.2*depth)});
      if(depth%5===0)add("deepBand"+depth,t+"の腕輪"+suf,"accessory",depth,{agility:Math.round(1.8*depth),intellect:Math.round(1.5*depth)},{repeat:Math.min(85,45+Math.floor(depth/3))});
    }
  }
  add("bead","旅守の首飾り","accessory",1,{hp:8});
  add("tidePearl","潮騒の真珠","accessory",2,{hp:14,intellect:2});
  add("obsidian","黒曜の護符","accessory",3,{hp:22,vitality:3});
  add("echoRing","残響の指輪","accessory",3,{agility:3},{repeat:18});
  add("amberHeart","古樹の琥珀","accessory",4,{hp:36,vitality:5});
  add("briarGem","翠晶の髪飾り","accessory",4,{intellect:5},{technique:"rootSong"});
  add("twinStars","双星の指輪","accessory",5,{agility:6},{repeat:28});
  add("orrery","天球の首飾り","accessory",5,{intellect:8,hp:12},{technique:"starRain"});
  add("lifeStone","不滅の心石","accessory",6,{hp:60,vitality:9});
  add("timeBand","時渡りの腕輪","accessory",6,{agility:9},{repeat:40});
  add("dawnCirclet","黎明の王環","accessory",6,{intellect:12,hp:24},{technique:"firstLight"});
  add("frostHeart","氷鐘の心珠","accessory",7,{hp:84,vitality:12});
  add("glacierRing","氷河の指輪","accessory",7,{intellect:15,hp:30},{technique:"frostNova"});
  add("stormBand","迅雷の腕輪","accessory",8,{agility:13},{repeat:50});
  add("voltCrown","紫電の冠","accessory",8,{intellect:18,hp:38},{technique:"thunderJudgment"});
  add("chronoSeal","永劫の砂時計","accessory",9,{hp:115,vitality:16});
  add("clockRing","刻戻りの指輪","accessory",9,{agility:16},{repeat:60});
  add("voidAegis","虚無の聖盾","accessory",10,{hp:150,vitality:22});
  add("dawnHalo","暁光の聖環","accessory",10,{intellect:24,hp:50},{technique:"dawnNova"});
  add("eternalBand","無限の腕輪","accessory",10,{agility:20,strength:10},{repeat:75});
  add("dragonHeart","黒竜の心臓","accessory",11,{hp:220,vitality:28,strength:14});
  add("abyssCrown","漆黒の竜冠","accessory",11,{intellect:30,hp:70},{technique:"dragonBreath"});

  const starters=[
    ["longsword","breastplate"],["dagger","leather"],["moonStaff","cloak"],["holyStaff","robe"]
  ];
  function starting() {
    return {equipment:starters.map(([weapon,armor])=>({weapon,armor,accessory:null})),stash:{bead:1},chests:[]};
  }
  const canWear=(i,id)=>Object.hasOwn(items,id)&&kinds[items[id].kind].jobs.includes(Adventurers.heroes[i]?.job);
  const stock=(depth,slot)=>Object.values(items).filter(item=>item.depth===depth&&item.slot===slot);
  const accessory=(s,i)=>items[s.equipment[i].accessory];
  function bonus(s,i,stat) {
    return Object.keys(slots).reduce((sum,slot)=>sum+(items[s.equipment[i][slot]]?.bonuses[stat]||0),0);
  }
  function valid(s,checkJobs=true) {
    if(!Array.isArray(s.equipment)||s.equipment.length!==starters.length||!s.equipment.every((worn,i)=>worn&&Object.keys(slots).every(k=>worn[k]===null||(items[worn[k]]?.slot===k&&(!checkJobs||canWear(i,worn[k]))))))return false;
    if(!s.stash||typeof s.stash!=="object"||Array.isArray(s.stash)||!Object.entries(s.stash).every(([id,n])=>Object.hasOwn(items,id)&&Number.isSafeInteger(n)&&n>0))return false;
    if(!Array.isArray(s.chests)||new Set(s.chests.map(chest=>chest?.id)).size!==s.chests.length)return false;
    return s.chests.every(c=>c&&Number.isSafeInteger(c.id)&&c.id>0&&c.id<=s.kills&&Dungeon.depths.includes(c.depth)&&
      (c.gear===null||items[c.gear]?.depth===c.depth)&&(c.supply===null||Object.hasOwn(Supplies.items,c.supply))&&
      (c.gear||c.supply)&&Number.isSafeInteger(c.count)&&c.count===(c.supply?(c.depth>=4?2:1):0));
  }
  function storeItem(s,id) {
    if(id)s.stash[id]=(s.stash[id]||0)+1;
  }
  function change(s,i,slot,source,maxHP) {
    const blocked=message=>({kind:"blocked",message});
    if(s.battle)return blocked("装備は探索中に変更できます。");
    if(!Number.isInteger(i)||!s.equipment[i]||!Object.hasOwn(slots,slot)||typeof source!=="string")return blocked("装備を選んでください。");
    const worn=s.equipment[i],old=worn[slot];
    let next=null,other;
    if(source.startsWith("bag:")){
      next=source.slice(4);
      if(!Object.hasOwn(s.stash,next)||s.stash[next]<=0||items[next]?.slot!==slot)return blocked("所持品にこの装備はありません。");
    }else if(/^party:[0-3]$/.test(source)){
      other=Number(source.slice(6));
      if(other===i||!s.equipment[other][slot])return blocked("交換できる装備がありません。");
      next=s.equipment[other][slot];
    }else if(source!=="empty")return blocked("装備を選んでください。");
    if(next&&!canWear(i,next))return blocked(Adventurers.heroes[i].job+"は「"+items[next].name+"」を装備できません。");
    if(next===old)return blocked("すでにこの装備です。");
    if(other!==undefined){
      const exchange=old&&canWear(other,old);
      s.equipment[other][slot]=exchange?old:null;
      if(!exchange)storeItem(s,old);
      s.heroes[other].hp=Math.min(s.heroes[other].hp,maxHP(s,other));
    }else{
      if(next&&--s.stash[next]===0)delete s.stash[next];
      storeItem(s,old);
    }
    worn[slot]=next;
    s.heroes[i].hp=Math.min(s.heroes[i].hp,maxHP(s,i));
    const name=Adventurers.heroes[i].name;
    return {kind:"gear",message:other!==undefined?name+"は"+Adventurers.heroes[other].name+"から「"+items[next].name+"」を受け取った。"+
      (old?(canWear(other,old)?"相手は「"+items[old].name+"」を装備した。":"「"+items[old].name+"」は所持品に戻した。"):""):
      next?name+"は「"+items[next].name+"」を装備した。":name+"は「"+items[old].name+"」を外した。"};
  }
  const dropChance=40;
  function drop(s,boss,roll) {
    if(!boss&&roll(100)>=dropChance)return null;
    const pick=values=>values[roll(values.length)];
    let gear=null;
    if(boss||roll(100)<80){
      gear=pick(Object.values(items).filter(item=>item.depth===s.floor)).id;
    }
    const supply=!gear||roll(100)<50?pick(Supplies.pools[s.floor]):null;
    const chest={id:s.kills,depth:s.floor,gear,supply,count:supply?(s.floor>=4?2:1):0};
    s.chests.push(chest);
    return chest;
  }
  function claim(s,id) {
    if(s.battle)return {kind:"blocked",message:"宝箱は戦闘後に開けられます。"};
    const index=s.chests.findIndex(c=>c.id===id);
    if(index===-1)return {kind:"blocked",message:"この宝箱はすでに開封されています。"};
    const [chest]=s.chests.splice(index,1),names=[];
    if(chest.gear){storeItem(s,chest.gear);names.push(items[chest.gear].name)}
    if(chest.supply){Supplies.add(s,chest.supply,chest.count);names.push(Supplies.items[chest.supply].name+" ×"+chest.count)}
    return {kind:"loot",chest,message:"地下"+chest.depth+"階の宝箱から"+names.join("、")+"を手に入れた。"};
  }
  return {slots,items,kinds,stock,canWear,storeItem,starting,valid,accessory,bonus,change,drop,claim,dropChance};
})();
