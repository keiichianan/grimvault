"use strict";
const Adventurers = (() => {
  const attributes = {
    strength: {name:"筋力", detail:"通常攻撃と戦士の特技の威力"},
    agility: {name:"素早さ", detail:"行動順と盗賊の特技の威力"},
    intellect: {name:"知力", detail:"攻撃魔法と回復の威力"},
    vitality: {name:"体力", detail:"敵から受けるダメージを軽減"}
  };
  const elements = {physical:"物理", fire:"炎", ice:"冷気", lightning:"雷", light:"聖"};
  const scopes = {one:"敵単体", group:"敵1グループ", all:"敵全体", ally:"味方単体", party:"味方全体", fallen:"死亡した味方1人"};
  const effects = {
    weaken:"対象の次の攻撃を35%弱める。",
    slow:"次の巡、対象の素早さを6下げる。",
    heal:"生きている仲間のHPを回復する。探索中も使用できる。",
    revive:"死亡した仲間を最大HPの半分で蘇生する。野営中も使用できる。"
  };
  function skill(name,level,cost,scope,element,bonus,effect="") {
    return {name,level,cost,scope,element,bonus,effect};
  }
  const heroes = [
    {name:"ガルド", job:"戦士", icon:"sword", rank:"前衛", hp:42, mp:8,
      stats:{strength:10,agility:8,intellect:5,vitality:10}, growth:{strength:2,agility:1,intellect:1,vitality:2},
      talent:"strength", skills:{
        sweep:skill("薙ぎ払い",1,3,"group","physical",1),
        break:skill("砕甲斬",3,4,"one","physical",16,"weaken"),
        quake:skill("地鳴り",5,5,"all","physical",4),
        flameBlade:skill("火炎斬",7,6,"one","fire",30),
        iceSweep:skill("霜の薙ぎ払い",10,7,"group","ice",25),
        thunderArc:skill("雷鳴斬",13,8,"group","lightning",32),
        ironTide:skill("鉄壁崩し",15,9,"all","physical",20,"weaken"),
        silverEdge:skill("破魔の一閃",18,10,"one","light",73),
        heavenBlade:skill("天断の一太刀",20,14,"one","physical",112,"weaken")
      }},
    {name:"リネ", job:"盗賊", icon:"dagger", rank:"前衛", hp:32, mp:12,
      stats:{strength:9,agility:14,intellect:8,vitality:6}, growth:{strength:2,agility:2,intellect:1,vitality:1},
      talent:"agility", skills:{
        pin:skill("影縫い",1,3,"one","physical",0,"weaken"),
        snare:skill("足絡め",3,3,"group","physical",-4,"slow"),
        cinderNeedle:skill("火針",5,4,"one","fire",19),
        frostWire:skill("氷糸の罠",7,5,"group","ice",14,"slow"),
        nightDust:skill("煙刃",10,7,"all","physical",10,"weaken"),
        frozenFang:skill("凍牙",13,7,"one","ice",45,"slow"),
        blazeTrap:skill("火走りの罠",15,8,"group","fire",34),
        moonFang:skill("月下の刺突",18,10,"one","physical",78),
        thousandShadows:skill("千影乱舞",20,14,"all","physical",58,"slow")
      }},
    {name:"セレス", job:"魔術師", icon:"wand", rank:"後衛", hp:24, mp:26,
      stats:{strength:5,agility:11,intellect:13,vitality:3}, growth:{strength:2,agility:1,intellect:2,vitality:1},
      talent:"intellect", skills:{
        flame:skill("蒼炎",1,4,"one","fire",9),
        frost:skill("氷霧",3,5,"group","ice",1,"slow"),
        storm:skill("連鎖雷",5,7,"all","lightning",-1),
        thunderbolt:skill("落雷",7,8,"one","lightning",39),
        fireWall:skill("焦熱の壁",10,10,"group","fire",32),
        frostPrison:skill("氷獄",13,11,"one","ice",62,"slow"),
        aurora:skill("極光",15,14,"all","light",39),
        glacier:skill("氷河の崩落",18,14,"group","ice",65,"slow"),
        starfall:skill("星墜とし",20,21,"all","fire",92)
      }},
    {name:"オルフェ", job:"僧侶", icon:"cross", rank:"後衛", hp:30, mp:22,
      stats:{strength:7,agility:7,intellect:11,vitality:7}, growth:{strength:2,agility:1,intellect:2,vitality:2},
      talent:"intellect", skills:{
        mend:skill("癒やしの手",1,2,"ally","light",16,"heal"),
        ray:skill("聖光",3,3,"one","light",6),
        prayer:skill("癒やしの祈り",5,4,"party","light",7,"heal"),
        revive:skill("蘇生の祈り",7,10,"fallen","light",0,"revive"),
        heavenlyBell:skill("天鐘",10,8,"all","light",14,"weaken"),
        mendDeep:skill("命脈の祈り",13,8,"ally","light",84,"heal"),
        pilgrimChorus:skill("巡礼者の合唱",15,12,"party","light",58,"heal"),
        holyFlame:skill("浄火",18,10,"group","fire",41,"weaken"),
        dawnPrayer:skill("黎明の大祈祷",20,19,"party","light",106,"heal")
      }}
  ];
  const relicSkills={
    rootSong:{...skill("茨の輪",1,5,"group","ice",15,"slow"),attribute:"intellect"},
    starRain:{...skill("星雨",1,8,"all","lightning",22),attribute:"intellect"},
    firstLight:{...skill("暁光",1,10,"all","light",32),attribute:"intellect"},
    frostNova:{...skill("絶対零度",1,13,"all","ice",48,"slow"),attribute:"intellect"},
    thunderJudgment:{...skill("天雷裁き",1,15,"all","lightning",66),attribute:"intellect"},
    dawnNova:{...skill("暁星崩壊",1,18,"all","light",92,"weaken"),attribute:"intellect"},
    dragonBreath:{...skill("終末の黒炎",1,22,"all","fire",120,"weaken"),attribute:"intellect"}
  };
  function skillsFor(s,i) {
    const id=Equipment.accessory(s,i)?.technique,base=heroes[i].skills;
    return id?{...base,[id]:relicSkills[id]}:base;
  }
  const shadowLevel=12, comboChance=25, otherComboChance=15;
  const shadowArts=(s,i)=>heroes[i]?.job==="盗賊"&&s.level>=shadowLevel;
  function comboChanceFor(s,i) {
    if(comboMaxHits(s,i)<=1)return 0;
    return heroes[i]?.job==="盗賊"?comboChance:otherComboChance;
  }
  function comboMaxHits(s,i) {
    const job=heroes[i]?.job;
    if(job==="盗賊"){
      if(s.level>=999)return 12;
      if(s.level>=800)return 10;
      if(s.level>=600)return 9;
      if(s.level>=400)return 8;
      if(s.level>=200)return 7;
      if(s.level>=99)return 6;
      if(s.level>=80)return 5;
      if(s.level>=60)return 4;
      if(s.level>=40)return 3;
      if(s.level>=20)return 2;
      return 1;
    }
    if(s.level>=600)return 5;
    if(s.level>=300)return 4;
    if(s.level>=100)return 3;
    if(s.level>=30)return 2;
    return 1;
  }
  function stats(state,i) {
    const h=heroes[i];
    return Object.fromEntries(Object.keys(attributes).map(k=>[k,h.stats[k]+(state.level-1)*h.growth[k]+Equipment.bonus(state,i,k)]));
  }
  function power(state,i,ability) {
    const value=stats(state,i)[ability.attribute||heroes[i].talent];
    return ability.bonus+(ability.effect==="heal"?Math.floor(value/2):value);
  }
  const titles=[
    ["戦士","剣豪","聖騎士","剣聖","勇者","英雄王","覇剣の帝","天断の剣皇","永劫の戦神","創世の剣神"],
    ["盗賊","暗殺者","影の頭領","影聖","千影の主","幻影王","刹那の影帝","深淵の影皇","虚空の影神","終極の影神"],
    ["魔術師","大魔導士","賢者","大賢者","星辰の導師","魔導王","真理の魔帝","星穹の魔皇","星界の賢神","創世の魔導神"],
    ["僧侶","大司祭","聖者","大聖者","黎明の法王","聖王","天啓の聖帝","暁光の聖皇","神域の聖神","創世の聖神"]
  ];
  function title(s,i) {
    const list=titles[i];
    if(!list)return heroes[i]?.job||"";
    const tier=Math.min(list.length-1,Math.floor(s.level/100));
    return list[tier];
  }
  return {heroes,attributes,elements,scopes,effects,stats,power,relicSkills,skillsFor,shadowArts,shadowLevel,comboChance,otherComboChance,comboChanceFor,comboMaxHits,titles,title};
})();
