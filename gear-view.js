"use strict";
const GearView = (() => {
  const {items,slots}=Equipment;
  const symbols={weapon:"sword",armor:"shield",accessory:"crystal"};
  const labels={strength:"筋力",agility:"素早さ",intellect:"知力",vitality:"体力",hp:"最大HP"};
  function effects(item) {
    if(!item)return "";
    const text=Object.entries(item.bonuses).map(([stat,n])=>labels[stat]+" +"+n);
    if(item.repeat)text.push("通常攻撃・特技が"+item.repeat+"%で連続攻撃（MP追加消費なし）");
    if(item.technique)text.push("特技「"+Adventurers.relicSkills[item.technique].name+"」");
    return text.join(" ／ ");
  }
  function wearInfo(item) {
    const kind=Equipment.kinds[item.kind];
    return kind.name+"　"+(item.slot==="accessory"?"全職業":kind.jobs.join("・"));
  }
  function difference(old,next) {
    const deltas=[];
    for(const [key,name] of Object.entries(labels)){
      const n=(next?.bonuses[key]||0)-(old?.bonuses[key]||0);
      if(n)deltas.push(name+(n>0?" +":" ")+n);
    }
    return deltas.length?"変更量　"+deltas.join(" ／ "):"能力値は同じ";
  }
  function memberTabs(s,i) {
    return '<div class="equippers" role="group" aria-label="装備する仲間">'+Adventurers.heroes.map((h,j)=>
      '<button data-action="equipment" data-value="'+j+'" aria-pressed="'+(i===j)+'"><img src="assets/hero-'+j+'.webp" alt=""><span>'+h.name+'</span></button>'
    ).join("")+'</div>';
  }
  function loadout(s,i) {
    return '<div class="loadout">'+Object.entries(slots).map(([slot,label])=>{
      const item=items[s.equipment[i][slot]];
      return '<button class="gear-row" data-action="gear-slot" data-value="'+i+':'+slot+'" '+(s.battle?'disabled':'')+'>'+
        '<span class="gear-icon">'+icon(symbols[slot])+'</span><span class="gear-copy"><small>'+label+'</small><strong>'+(item?.name||"装備なし")+'</strong><small>'+(item?wearInfo(item)+' ／ ':'')+effects(item)+'</small></span><span class="gear-change">変更</span></button>';
    }).join("")+'</div>';
  }
  function equipment(s,i) {
    return memberTabs(s,i)+loadout(s,i)+(s.battle?'<p class="dialog-note">戦闘が終わると装備を変更できます。</p>':'');
  }
  function slotPicker(s,i,slot) {
    const old=items[s.equipment[i][slot]],h=Adventurers.heroes[i];
    function choice(item,source,where) {
      const usable=Equipment.canWear(i,item.id);
      return '<button class="gear-choice" data-action="wear" data-value="'+source+'" '+(usable?'':'disabled')+'><span class="gear-icon">'+icon(symbols[slot])+'</span>'+
        '<span class="gear-copy"><small>'+where+'</small><strong>'+item.name+'</strong><small>'+wearInfo(item)+' ／ '+effects(item)+'</small><em>'+(usable?difference(old,item):h.job+'は装備不可')+'</em></span></button>';
    }
    let rows=Object.entries(s.stash).filter(([id])=>items[id].slot===slot&&id!==old?.id)
      .sort(([a],[b])=>Number(Equipment.canWear(i,b))-Number(Equipment.canWear(i,a))||items[b].depth-items[a].depth)
      .map(([id,n])=>choice(items[id],"bag:"+id,"所持品 ×"+n)).join("");
    s.equipment.forEach((w,j)=>{
      const item=items[w[slot]];
      if(i===j||!item||item.id===old?.id||!Equipment.canWear(i,item.id))return;
      const outgoing=old?(Equipment.canWear(j,old.id)?"相手に渡す品　":"所持品に戻す品　")+old.name:"相手の装備は空きになります";
      rows+=choice(item,"party:"+j,Adventurers.heroes[j].name+"から受け取る ／ "+outgoing);
    });
    return '<div class="dialog-subhead"><strong>'+h.name+'の'+slots[slot]+'</strong><span class="meta">'+Object.values(Equipment.kinds).filter(kind=>kind.slot===slot&&kind.jobs.includes(h.job)).map(kind=>kind.name).join('・')+'</span></div><div class="equipped-now"><small>現在の装備</small><strong>'+(old?.name||'なし')+'</strong><span>'+effects(old)+'</span></div>'+
      (rows||'<p class="dialog-note">交換できる'+slots[slot]+'はまだありません。</p>')+'<div class="dialog-actions">'+
      (old?'<button class="standard-btn" data-action="wear" data-value="empty">外して所持品へ</button>':'')+
      '<button class="standard-btn" data-action="equipment" data-value="'+i+'">装備に戻る</button></div>';
  }
  function bagSection(s) {
    let html='<div class="bag-equipment"><strong>装備品</strong><button class="standard-btn small" data-action="equipment" data-value="0">'+icon("shield")+'装備を確認・変更</button></div>';
    const stocked=Object.entries(s.stash);
    if(stocked.length)html+='<div class="gear-stock">'+stocked.map(([id,n])=>'<span>'+items[id].name+' ×'+n+'</span>').join("")+'</div>';
    for(const depth of Dungeon.depths){
      const chests=s.chests.filter(c=>c.depth===depth);
      if(chests.length)html+='<div class="bag-chest"><span>'+icon("bag")+' 地下'+depth+'階の宝箱 ×'+chests.length+'</span><button class="standard-btn small" data-action="chest" data-value="'+chests[0].id+'" '+(s.battle?'disabled':'')+'>宝箱を見る</button></div>';
    }
    return html;
  }
  function chest(s,c,art,opened) {
    if(!c)return '<p class="dialog-note">この宝箱はすでに開封されています。</p>';
    let body='<div class="loot-art" style="background-image:linear-gradient(0deg,#0e160cef,transparent 87%),url('+art+')"><strong>地下'+c.depth+'階　'+Dungeon.floors[c.depth].name+'</strong></div>';
    if(!opened)return body+'<p class="dialog-note">敵が残した宝箱です。持ち帰った宝箱は所持品からも開けられます。</p><div class="dialog-actions"><button class="standard-btn" data-action="close">あとで開ける</button><button class="standard-btn primary" data-action="claim" data-value="'+c.id+'">宝箱を開ける</button></div>';
    if(c.gear){
      const item=items[c.gear];
      body+='<div class="gear-found"><span class="gear-icon">'+icon(symbols[item.slot])+'</span><div class="gear-copy"><small>'+wearInfo(item)+'</small><strong>'+item.name+'</strong><small>'+effects(item)+'</small></div></div>';
    }
    if(c.supply)body+='<div class="gear-found">'+icon(c.supply==="ration"?"ration":"potion")+' '+Supplies.items[c.supply].name+' ×'+c.count+'</div>';
    return body+'<div class="dialog-actions"><button class="standard-btn" data-action="close">探索に戻る</button>'+
      (s.chests.length?'<button class="standard-btn" data-action="chest" data-value="'+s.chests[0].id+'">次の宝箱</button>':'')+
      (c.gear?'<button class="standard-btn primary" data-action="equipment" data-value="0">装備を変更</button>':'')+'</div>';
  }
  function rogueArts(s,i=1) {
    const max=Adventurers.comboMaxHits(s,i),rate=Adventurers.comboChanceFor(s,i);
    if(i===1){
      const badge=max>1?'連続攻撃 '+rate+'%（最大'+max+'回）':(s.level>=Adventurers.shadowLevel?'連続攻撃 Lv.20習得':'隠れる Lv.'+Adventurers.shadowLevel+'／連続攻撃 Lv.20');
      return '<div class="rogue-arts"><strong>隠れる・連続攻撃</strong><small>'+badge+'</small>'+
        '<p>「隠れる」（Lv.'+Adventurers.shadowLevel+'習得）を使うと、次に動くまで敵攻撃を回避します。「連続攻撃」は通常攻撃・攻撃特技で常に'+Adventurers.comboChance+'%で発動（MP消費は1回分）し、Lv.20〜99で最大2〜6回、さらにLv.200〜999で最大12回まで成長します。</p></div>';
    }
    const isPriest=Adventurers.heroes[i]?.job==="僧侶";
    const badge=max>1?(isPriest?'連撃・回復倍増 ':'連続攻撃 ')+rate+'%（最大'+max+(isPriest?'倍':'回')+'）':'Lv.30習得';
    return '<div class="rogue-arts"><strong>'+(isPriest?'連続攻撃・回復倍増':'連続攻撃')+'</strong><small>'+badge+'</small>'+
      '<p>通常攻撃・特技で'+Adventurers.otherComboChance+'%の確率で連続発動します（MP消費は1回分）。Lv.30で最大2回、Lv.100で3回、Lv.300で4回、Lv.600で5回まで成長します。'+(isPriest?'回復魔法で発動すると回復量が2〜最大5倍になります。':'')+'</p></div>';
  }
  function shop(s,selection) {
    const deepest=Vault.shopDepth(s),maxTier=Math.max(1,deepest),[requested,arg]=String(selection||"").split(":");
    function tab(label,view,selected,extra="") {
      return '<button data-action="shop" data-value="'+view+'" aria-pressed="'+selected+'" '+extra+'>'+label+'</button>';
    }
    const selling=requested==="sell";
    const modeTabs='<div class="catalog-tabs" role="group" aria-label="売店の取引">'+tab("買う","supply:"+maxTier,!selling)+tab("売る","sell:all",selling)+'</div>';
    if(selling){
      const filter=Object.hasOwn({all:1,supply:1,...slots},arg)?arg:"all";
      const packEntries=Object.entries(s.pack).filter(([,n])=>n>0).map(([id,n])=>({item:Supplies.items[id],count:n,group:"supply"}));
      const stashEntries=Object.entries(s.stash).filter(([,n])=>n>0).map(([id,n])=>({item:items[id],count:n,group:items[id].slot}));
      const allOwned=[...packEntries,...stashEntries].sort((a,b)=>a.item.depth-b.item.depth||Number(a.group!=="supply")-Number(b.group!=="supply"));
      const shown=filter==="all"?allOwned:allOwned.filter(e=>e.group===filter);
      const title='<div class="dialog-subhead"><strong>売却できる所持品　'+allOwned.length+'種</strong><span class="meta">所持金 '+s.gold.toLocaleString("ja-JP")+' G</span></div>';
      const cats=Object.entries({all:"すべて",supply:"道具",...slots}).map(([k,label])=>tab(label,"sell:"+k,k===filter)).join("");
      const rows=shown.map(({item,count,group})=>{
        const supply=group==="supply",price=Vault.sellPrice(item.id);
        const detail=supply?item.detail:wearInfo(item)+'<br>'+effects(item);
        return '<div class="shop-row"><span class="gear-icon">'+icon(supply?item.icon:symbols[group])+'</span><div class="shop-copy"><strong>'+item.name+'</strong><small>'+detail+'</small><small>所持品 ×'+count+'</small></div>'+
          '<div class="shop-price"><b>'+price.toLocaleString("ja-JP")+' G</b><button class="standard-btn small" data-action="sell" data-value="'+item.id+'" aria-label="'+item.name+'を売却">売却</button></div></div>';
      }).join("");
      const note='<p class="dialog-note">所持している道具や、装備していない武器・防具・アクセサリーを販売額の半額で売却できます。</p>';
      return title+modeTabs+'<div class="catalog-tabs shop-tabs" role="group" aria-label="売却の品目">'+cats+'</div>'+
        (rows||'<p class="shop-empty">売却できる'+(filter==="all"?"品":filter==="supply"?"道具":slots[filter])+'はありません。</p>')+note;
    }
    const stockIds=Vault.shopStock(s);
    const title='<div class="dialog-subhead"><strong>今回の入荷　'+stockIds.length+'品</strong><span class="meta">所持金 '+s.gold.toLocaleString("ja-JP")+' G</span></div>';
    const available=stockIds.map(id=>Supplies.items[id]||items[id]);
    const n=Dungeon.depths.includes(Number(arg))&&Number(arg)<=maxTier?Number(arg):Math.max(1,...available.map(item=>item.depth));
    const first=available.find(item=>item.depth===n);
    const group=selection?(Object.hasOwn(slots,requested)?requested:"supply"):(first?.slot||"supply");
    const categories=Object.entries({supply:"道具",...slots}).map(([key,label])=>tab(label,key+":"+n,key===group)).join("");
    const tiers=Dungeon.depths.filter(depth=>depth<=maxTier).map(depth=>tab("B"+depth+"F",group+":"+depth,depth===n,'aria-label="地下'+depth+'階の品"')).join("");
    const stock=available.filter(item=>item.depth===n&&(item.slot||"supply")===group);
    const rows=stock.map(item=>{
      const supply=group==="supply",count=supply?Supplies.count(s,item.id):s.stash[item.id]||0;
      const detail=supply?item.detail:wearInfo(item)+'<br>'+effects(item);
      return '<div class="shop-row"><span class="gear-icon">'+icon(supply?item.icon:symbols[group])+'</span><div class="shop-copy"><strong>'+item.name+'</strong><small>'+detail+'</small><small>所持品 ×'+count+'</small></div>'+
        '<div class="shop-price"><b>'+item.price.toLocaleString("ja-JP")+' G</b><button class="standard-btn small" data-action="buy" data-value="'+item.id+'" aria-label="'+item.name+'を購入" '+(s.gold<item.price?'disabled':'')+'>購入</button></div></div>';
    }).join("");
    const emptyMessage=!deepest&&group!=="supply"?'地下2階に到達すると、地下1階の'+slots[group]+'が入荷候補になります。':'今回、この階の'+(slots[group]||"道具")+'は入荷していません。';
    const note=deepest
      ?'<p class="dialog-note">地下1階の道具は常時購入できます。地下'+deepest+'階の品までが候補となり、新しい階へ1階進むたびに未入荷の品が'+Vault.deliveryChance+'%で再抽選されます（入荷済みの品はそのまま残ります）。</p>'
      :'<p class="dialog-note">地下1階の道具は常時購入できます。地下2階に到達すると、地下1階の装備も'+Vault.deliveryChance+'%で入荷候補になります。</p>';
    return title+modeTabs+'<div class="catalog-tabs shop-tabs" role="group" aria-label="売店の品目">'+categories+'</div><div class="catalog-floors" role="group" aria-label="商品の階層">'+tiers+'</div>'+
      (rows||'<p class="shop-empty">'+emptyMessage+'</p>')+note;
  }
  return {equipment,loadout,slotPicker,bagSection,chest,rogueArts,shop};
})();
