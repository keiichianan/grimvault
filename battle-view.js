"use strict";
const BattleView = (() => {
  const rules=Vault.combat;
  const {heroes,stats,attributes,power,elements,effects,scopes}=Adventurers;
  const iconFor={physical:"sword",fire:"flame",ice:"crystal",lightning:"wand",light:"cross"};
  const unitIcon=e=>'assets/enemy-'+Vault.foes[e.type].sprite+'.webp';
  const hpText=(b,i)=>b.enemies[i].hp+' / '+rules.maxEnemyHP(b,i);
  function comboText(s,i) {
    const max=Adventurers.comboMaxHits(s,i),rate=Adventurers.comboChanceFor(s,i);
    if(max<=1)return '';
    const label=heroes[i]?.job==="僧侶"?'連撃/回復倍増 ':'連続攻撃 ';
    return '　'+label+rate+'%（最大'+max+(heroes[i]?.job==="僧侶"?'倍':'回')+'）';
  }
  const groupName=(b,type)=>rules.groupCode(b,type)+'群　'+Vault.foes[type].name;
  function movesOf(s) {
    const b=s.battle;
    if(b.phase==="resolve")return b.order;
    const entries=s.heroes.flatMap((h,i)=>h.hp>0&&b.plans[i]?.kind!=="spent"?[{side:"hero",i,speed:stats(s,i).agility}]:[]);
    return entries.concat(rules.living(b).map(i=>({side:"enemy",i,speed:rules.agility(b,i)}))).sort((a,c)=>c.speed-a.speed);
  }
  function orderName(b,t,short=false) {
    if(t.side==="hero")return heroes[t.i].name;
    return short?rules.code(b,t.i):rules.enemyName(b,t.i);
  }
  function orderHtml(s) {
    const b=s.battle,resolving=b.phase==="resolve";
    const note=resolving?"この巡の行動順が決まりました。行動値が高い者から動きます。":
      "指示を決め終わると、敵味方それぞれの素早さに毎巡±"+rules.initiativeSpread+"%の補正がかかります。数値が近い相手とは順番が入れ替わります。";
    return '<p class="guide-p">'+note+'</p><ol class="order-list">'+movesOf(s).map((t,j)=>{
      const base=t.side==="hero"?stats(s,t.i).agility:rules.agility(b,t.i);
      const value=resolving?t.speed:rules.range(base,rules.initiativeSpread).join("～");
      return '<li class="'+t.side+(resolving&&(j<b.cursor||t.cancelled)?' done':'')+'"><span class="order-icon">'+icon(t.side==="enemy"?"skull":heroes[t.i].icon)+'</span><strong>'+orderName(b,t)+'</strong><span class="order-speed"><small>素早さ '+base+'</small>'+(resolving?'行動値 ':'予測 ')+'<b>'+value+'</b></span></li>';
    }).join("")+'</ol>';
  }
  function planLabel(s,i) {
    const p=s.battle.plans[i],b=s.battle;
    if(!p)return "";
    const a=p.kind==="skill"?Adventurers.skillsFor(s,i)[p.skill]:null;
    const name=a?.name||{attack:"攻撃",guard:"防御",hide:"隠れる",flee:"退却",item:Supplies.items[p.item]?.name,spent:"行動済み"}[p.kind];
    const scope=a?.scope||{attack:"one",item:"ally"}[p.kind];
    const target=scope==="one"?rules.code(b,p.target):scope==="group"?rules.groupCode(b,p.target)+"群":["ally","fallen"].includes(scope)?heroes[p.target].name:scope==="all"?"敵全体":scope==="party"?"味方全体":"";
    return name+(target?" → "+target:"");
  }
  const moveName=next=>next.move.name+(next.move.hits>1?" "+next.move.hits+"連撃":"");
  function field(s) {
    const b=s.battle,alive=rules.living(b);
    const groups=rules.groupTypes(b).filter(type=>alive.some(i=>b.enemies[i].type===type));
    const dense=alive.length>4||groups.length>2;
    function unit(i) {
      const e=b.enemies[i],def=Vault.foes[e.type],next=rules.intent(s,i),id=rules.code(b,i),hp=hpText(b,i);
      const acted=rules.hasActed(b,"enemy",i),waiting=rules.waiting(b,i);
      const move=moveName(next),label=waiting?"次巡から行動":acted?"行動済み":next.summon?move:move+" → "+next.label;
      return '<button class="foe-unit" data-action="foe" data-value="'+i+'" aria-label="'+rules.enemyName(b,i)+'、HP '+hp+'、'+label+'。詳細を開く">'+
        (dense?'<span class="unit-name">'+def.name+'</span>':'')+'<span class="sprite-wrap"><img class="foe-sprite'+(def.sprite===1?' wisp':'')+'" src="'+unitIcon(e)+'" alt=""></span>'+
        '<span class="unit-label"><b>'+id+'</b><span class="unit-hp">'+hp+'</span></span><span class="unit-meter"><i style="width:'+100*e.hp/rules.maxEnemyHP(b,i)+'%"></i></span>'+
        '<span class="unit-intent'+(next.danger&&!acted&&!waiting?' danger':'')+'">'+label+'</span></button>';
    }
    const header='<div class="field-head"><span class="round-mark">'+icon("sword")+' 第 '+b.round+' 巡</span><span class="field-count">敵 '+alive.length+'体</span>'+
      '<div class="field-tools"><button class="order-link auto-toggle" data-action="auto" aria-pressed="'+s.autoBattle+'" title="前回の指示でオート戦闘（O）">'+icon("forward")+(s.autoBattle?'オート停止':'オート開始')+'</button>'+
      '<button class="order-link" data-action="order">'+icon("list")+'行動順</button></div></div>';
    if(dense){
      const cols=alive.length<=6&&alive.length!==4?3:4;
      return header+'<div class="battle-lines dense" style="--foe-cols:'+cols+'">'+groups.flatMap(type=>alive.filter(i=>b.enemies[i].type===type)).map(unit).join("")+'</div>';
    }
    return header+'<div class="battle-lines">'+groups.map(type=>{
      const ids=alive.filter(i=>b.enemies[i].type===type),def=Vault.foes[type];
      return '<section class="foe-line" style="flex-grow:'+ids.length+'"><h2><b>'+rules.groupCode(b,type)+'群</b> '+def.name+'</h2><div class="foe-members">'+ids.map(unit).join("")+'</div></section>';
    }).join("")+'</div>';
  }
  function commandContext(s) {
    const b=s.battle,i=rules.planner(s);
    if(i>=0){
      const able=s.heroes.filter(h=>h.hp>0).length,planned=b.plans.filter(Boolean).length,undo=b.plans.some(p=>p&&p.kind!=="spent");
      return '<div class="battle-context"><img class="commander" src="assets/hero-'+i+'.webp" alt=""><div><strong>'+heroes[i].name+'の指示</strong><small>素早さ '+stats(s,i).agility+'　 MP '+s.heroes[i].mp+comboText(s,i)+'</small></div><div class="context-actions"><span>'+ (planned+1)+' / '+able+' 人</span><button class="order-link" data-action="undo" '+(undo?'':'disabled')+'>'+icon("left")+'ひとつ戻す</button></div></div>';
    }
    const order=b.order.map((t,j)=>'<li class="'+t.side+(j<b.cursor||t.cancelled?' done':j===b.cursor?' upcoming':'')+'">'+orderName(b,t,true)+' <b>'+t.speed+'</b></li>').join("");
    return '<div class="resolution"><div class="resolve-head"><strong>'+icon("sword")+'この巡の行動順</strong><button class="order-link" data-action="fast">'+icon("forward")+'早送り</button></div><ol class="turn-strip" aria-label="補正後の行動値順">'+order+'</ol></div>';
  }
  function affinities(type) {
    const e=Vault.foes[type];
    return '弱点 '+e.weak.map(k=>elements[k]).join("・")+'　耐性 '+e.resist.map(k=>elements[k]).join("・");
  }
  function foeDetail(s,i) {
    const b=s.battle,e=b.enemies[i],next=rules.intent(s,i),acted=rules.hasActed(b,"enemy",i);
    const waiting=rules.waiting(b,i),prediction=waiting?"次の巡から行動":moveName(next)+(acted?"（行動済み）":next.summon?"":" → "+next.label);
    return '<div class="foe-profile"><img src="'+unitIcon(e)+'" alt=""><div><small>'+rules.code(b,i)+'　'+rules.groupCode(b,e.type)+'群</small><h3>'+Vault.foes[e.type].name+'</h3><p>HP '+hpText(b,i)+'　素早さ '+rules.agility(b,i)+'</p></div></div>'+
      '<div class="stat-row"><span>'+(acted?'この巡の行動':'攻撃の予兆')+'</span><b>'+prediction+'</b></div>'+
      '<div class="stat-row"><span>属性相性</span><b>'+affinities(e.type)+'</b></div>'+
      (e.weakened||e.slowed||e.slowNext?'<p class="dialog-note">'+[e.weakened?'次の攻撃の威力が低下':'',e.slowed?'この巡は素早さ −6':'',e.slowNext?'次の巡は素早さ −6':''].filter(Boolean).join(" ／ ")+'</p>':'');
  }
  function statGrid(s,i) {
    const values=stats(s,i);
    return '<div class="attribute-grid">'+Object.entries(attributes).map(([k,a])=>'<div><span>'+a.name+'</span><b>'+values[k]+'</b><small>'+a.detail+'</small></div>').join("")+'</div>';
  }
  function skillList(s,i,selectable,band=0) {
    const h=heroes[i],start=1+5*band;
    const entries=Object.entries(Adventurers.skillsFor(s,i)).filter(([,a])=>
      selectable?a.level<=s.level:a.level>=start&&a.level<start+5);
    const rows=entries.map(([id,a],j)=>{
      const locked=s.level<a.level,low=s.heroes[i].mp<a.cost,revives=a.effect==="revive";
      const noTarget=selectable&&revives&&!s.heroes.some(h=>h.hp===0);
      const tag=selectable?'button':'div',status=locked?'未習得':selectable&&low?'MP不足':noTarget?'対象なし':'';
      const grant=Object.hasOwn(Adventurers.relicSkills,id);
      const potency=revives?"復活時HP 50%":(a.effect==="heal"?"回復 ":"威力 ")+rules.range(power(s,i,a),rules.powerSpread).join("～")+(["one","group","all"].includes(a.scope)?comboText(s,i):"");
      return '<'+tag+' class="ability'+(locked?' locked':'')+'" '+(selectable?'data-action="choose-skill" data-value="'+id+'" data-key="'+((j+1)%10)+'" '+(status?'disabled':''):'')+'>'+
        '<span class="ability-symbol '+a.element+'">'+icon(a.element==="physical"?h.icon:iconFor[a.element])+'</span><span class="ability-copy"><strong>'+a.name+'</strong>'+
        '<span class="ability-data">'+scopes[a.scope]+'　'+elements[a.element]+'　'+potency+'</span>'+
        (a.effect?'<small>'+effects[a.effect]+'</small>':'')+'</span><span class="ability-cost"><b>'+a.cost+' MP</b><small>'+(grant?'装備技':'習得 Lv.'+a.level)+'</small>'+(status?'<em>'+status+'</em>':'')+'</span></'+tag+'>';
    });
    const list='<div class="skill-list">'+rows.join("")+'</div>';
    if(selectable)return list;
    const tabs=[0,1,2,3].map(n=>'<button data-action="skill-band" data-value="'+n+'" aria-pressed="'+(n===band)+'">Lv.'+(5*n+1)+'–'+(5*n+5)+'</button>').join("");
    return '<div class="catalog-tabs" role="group" aria-label="習得レベル">'+tabs+'</div>'+list;
  }
  function targetHtml(s,command) {
    const b=s.battle,i=rules.planner(s),a=Adventurers.skillsFor(s,i)[command.skill];
    const scope=a?.scope||"one",label=a?.name||"攻撃";
    const rows=rules.targetOptions(s,scope).map((id,j)=>{
      let image,title,details,meta;
      if(scope==="ally"||scope==="fallen"){
        image='assets/hero-'+id+'.webp';title=heroes[id].name;
        details=Adventurers.title(s,id)+(s.heroes[id].hp===0?'　死亡':'');
        meta=scope==="fallen"?'蘇生後 HP '+Vault.revivalHP(s,id):'HP '+s.heroes[id].hp+' / '+Vault.maxHP(s,id);
      }else{
        const single=scope==="one",type=single?b.enemies[id].type:id,def=Vault.foes[type];
        const members=rules.living(b).filter(k=>b.enemies[k].type===type);
        image='assets/enemy-'+def.sprite+'.webp';title=single?rules.enemyName(b,id):groupName(b,type)+' ×'+members.length;
        const ratio=rules.affinity(type,a?.element||"physical"),base=a?power(s,i,a):stats(s,i).strength;
        const damage=rules.range(base*ratio,rules.powerSpread).join("～")+comboText(s,i);
        details=affinities(type);meta=(single?'HP '+hpText(b,id):members.map(k=>rules.code(b,k)).join('・'))+'　予測 '+damage;
      }
      return '<button class="target-choice" data-action="aim-at" data-value="'+id+'" data-key="'+(j+1)+'"><img src="'+image+'" alt=""><span><strong>'+title+'</strong><small>'+details+'</small><small>'+meta+'</small></span>'+icon("locate")+'</button>';
    });
    return '<div class="dialog-subhead"><strong>'+label+'</strong><span>'+scopes[scope]+'</span></div>'+rows.join("")+(a?'<div class="dialog-actions"><button class="standard-btn" data-action="skills">技を選び直す</button></div>':'');
  }
  return {field,commandContext,orderHtml,planLabel,statGrid,skillList,targetHtml,foeDetail};
})();
