"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const storageKey="grimvault.adventure.12",optionsKey="grimvault.settings.1";
  function read(key,fallback) {
    try { return JSON.parse(localStorage.getItem(key))??fallback } catch { return fallback }
  }
  const saved=read(storageKey,null);
  const v11=read("grimvault.adventure.11",null),v10=read("grimvault.adventure.10",null),v9=read("grimvault.adventure.9",null);
  const hasRealV9=v9&&(v9.level>1||v9.steps>20||v9.kills>0);
  const v10Reset=v10&&v10.level===1&&v10.kills===0&&hasRealV9;
  const v11Reset=saved&&saved.level===1&&saved.kills===0&&hasRealV9;
  const fallbackSave=v11??((v10Reset||v11Reset)?v9:(v10??v9??read("grimvault.adventure.8",null)??read("grimvault.adventure.7",null)??read("grimvault.adventure.6",null)??read("grimvault.adventure.5",null)??read("grimvault.adventure.4",null)??read("grimvault.adventure.3",null)??read("grimvault.adventure.2",null)??read("grimvault.adventure.1",null)));
  let state=(!v11Reset&&Vault.valid(saved))?saved:Vault.restore(fallbackSave);
  const combat=Vault.combat;
  let options=read(optionsKey,{sound:false,motion:true});
  if(!options || typeof options!=="object")options={sound:false,motion:true};
  let dialogPage="",dialogData=null,skillBand=0,noticeTimer=0,turnTimer=0,audio=null;
  const modal=$("modal");
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  const pad=v=>String(v).padStart(2,"0");
  const hero=Vault.heroes;
  const itemDefs=Supplies.items;
  const sceneLabels={corridor:"松明が灯る石造りの回廊",wall:"目の前にそびえる石壁",stairs:"上へ続く石の階段",down:"深層へ降りる階段",shrine:"蒼い結晶が輝く祭壇",gate:"守護者が眠る青銅の扉",branch:"脇道が分かれる回廊",cross:"石造りの十字路",end:"行き止まりに続く短い通路",treasure:"古い宝箱のある小部屋"};
  function sceneSrc(name,floor=state.floor) {
    const f=Vault.floors[floor]?.templateFloor||floor;
    if(name==="down"&&f===1)return "assets/b1-down.webp";
    if(name==="down"&&f===2)return "assets/b2-stairs.webp";
    if(f===2 && name==="stairs")return "assets/b2-up.webp";
    if(f>1)return "assets/b"+f+"-"+name+".webp"+(f>=7?"?v=17":"");
    return "assets/"+(name==="corridor"?"corridor":"room-"+name)+".webp";
  }
  const button=(title,action,style="standard-btn",symbol="",value="",extra="")=>
    '<button class="'+style+'" data-action="'+action+'" data-value="'+escapeHtml(value)+'" '+extra+'>'+(symbol?icon(symbol):"")+title+'</button>';
  function save() {
    const label=$("save-state").querySelector("span");
    try{localStorage.setItem(storageKey,JSON.stringify(state));label.textContent="自動セーブ済み"}
    catch{label.textContent="この端末ではセーブできません"}
  }
  function saveOptions() {
    try{localStorage.setItem(optionsKey,JSON.stringify(options))}catch{/* Settings still apply to this session. */}
  }
  function play(cue) {
    if(!options.sound)return;
    try{
      if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==="suspended")audio.resume().catch(()=>{});
      const notes={
        click:[270],step:[82,61],turn:[147],block:[88],find:[392,494,587],fight:[155,130],
        attack:[196,98],heal:[330,392,494],win:[392,494,587,784],loss:[196,165,131],camp:[247,294,370]
      }[cue]||[270];
      notes.forEach((freq,i)=>{
        const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.087;
        osc.type=["step","attack","block"].includes(cue)?"triangle":"sine";
        osc.frequency.setValueAtTime(freq,t);
        if(cue==="step"||cue==="attack")osc.frequency.exponentialRampToValueAtTime(freq*.48,t+.10);
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.06,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.16);
        osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.18);
      });
    }catch{/* Text and visual feedback remain available. */}
  }
  function notice(message) {
    clearTimeout(noticeTimer);
    const n=$("scene-notice");
    n.classList.toggle("show",Boolean(message));n.textContent=message||"";
    if(message)noticeTimer=setTimeout(()=>{n.classList.remove("show");n.textContent=""},2600);
  }
  function vitals(i) {
    const a=state.heroes[i];
    return ["hp","mp"].map(stat=>{
      const max=stat==="hp"?Vault.maxHP(state,i):Vault.maxMP(state,i);
      return '<div class="vitals '+stat+'" aria-label="'+stat.toUpperCase()+' '+a[stat]+' / '+max+'"><span class="vital-label">'+stat.toUpperCase()+'</span><div class="meter"><span style="width:'+a[stat]/max*100+'%"></span></div><span class="vital-numbers">'+a[stat]+'<em>/'+max+'</em></span></div>';
    }).join("");
  }
  function jobLine(i) {
    return '<div class="hero-job">'+icon(hero[i].icon)+'<span>'+Adventurers.title(state,i)+'</span><span class="row-tag">'+hero[i].rank+'</span></div>';
  }
  function drawParty() {
    const b=state.battle,actor=combat.planner(state);
    const targets=b?combat.living(b).filter(i=>!combat.waiting(b,i)&&!combat.hasActed(b,"enemy",i)).flatMap(i=>combat.intent(state,i).targets):[];
    $("party").innerHTML=hero.map((h,i)=>{
      const dead=state.heroes[i].hp===0,guard=b?.guards.includes(i),target=targets.includes(i);
      const hidden=combat.isHidden(b,i);
      const status=dead?"死亡":hidden?"隠れ中":guard?"防御中":target?"敵の攻撃の対象":"";
      const badge=status?'<span class="portrait-status'+(guard||hidden?" guarding":"")+'" title="'+status+'">'+icon(dead?"skull":hidden?"dagger":guard?"shield":"locate")+'</span>':"";
      const plan=b?BattleView.planLabel(state,i):"";
      const order=dead?"死亡":b?(hidden?"隠れ中　":"")+(plan||(actor===i?"指示を選択中":"指示待ち")):"";
      return '<button class="hero-card'+(actor===i?" active":"")+(state.heroes[i].hp===0?" fallen":"")+'" data-action="hero" data-value="'+i+'" aria-label="'+h.name+'、'+Adventurers.title(state,i)+'の詳細'+(status?"、"+status:"")+'">'+
        '<div class="portrait"><img src="assets/hero-'+i+'.webp" alt="">'+badge+'</div><div class="hero-summary"><div class="hero-name-line"><h3>'+h.name+'</h3><span class="level">Lv.<b>'+pad(state.level)+'</b></span></div>'+
        jobLine(i)+vitals(i)+(order?'<span class="party-order">'+order+'</span>':'')+'</div></button>';
    }).join("");
    $("alive-count").textContent=state.heroes.filter(h=>h.hp>0).length;
  }
  function renderMap(canvas,mini,depth=state.floor) {
    if(!canvas)return;
    const ctx=canvas.getContext("2d");
    const w=mini?134:480,h=mini?100:480;
    canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2);
    const fSize=Vault.floors[depth].size||Vault.SIZE;
    const size=mini?11:(fSize>15?Math.floor(428/fSize):32);
    const padXY=mini?0:Math.floor((w-fSize*size)/2);
    const ox=mini?Math.max(w-(fSize-1)*size,Math.min(9,w*.44-state.x*size)):padXY;
    const oy=mini?Math.max(h-(fSize-.7)*size,Math.min(5,h*.65-state.y*size)):padXY;
    ctx.fillStyle=mini?"#16221d":"#17221b";ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=mini?"#354338":"#2b392e";ctx.lineWidth=.65;
    for(let x=ox%size;x<=w;x+=size){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
    for(let y=oy%size;y<=h;y+=size){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
    const map=Vault.memory(state,depth),seen=new Set(map.seen),walked=new Set(map.walked);
    for(const tile of seen){
      const [x,y]=tile.split(",").map(Number),px=ox+x*size,py=oy+y*size;
      ctx.fillStyle=walked.has(tile)?"#758770":"#54664f";ctx.fillRect(px,py,size,size);
      ctx.strokeStyle="#819479";ctx.lineWidth=mini?.5:1;ctx.strokeRect(px+.2,py+.2,size-.4,size-.4);
      ctx.strokeStyle="#afbd9e";ctx.lineWidth=mini?1:1.6;
      const edges=[[[0,-1],[0,0],[1,0]],[[1,0],[1,0],[1,1]],[[0,1],[1,1],[0,1]],[[-1,0],[0,1],[0,0]]];
      for(const [d,a,b] of edges){
        if(seen.has(Vault.key(x+d[0],y+d[1])))continue;
        ctx.beginPath();ctx.moveTo(px+a[0]*size,py+a[1]*size);ctx.lineTo(px+b[0]*size,py+b[1]*size);ctx.stroke();
      }
      if(depth===state.floor&&tile===Vault.atKey(state))continue;
      const mark=Vault.markAt(state,tile,depth),middleX=px+size/2,middleY=py+size/2;
      if(mark==="shrine"||mark==="gate"||mark==="treasure"&&!map.opened.includes(tile)){
        ctx.save();ctx.translate(middleX,middleY);ctx.fillStyle=mark==="shrine"?"#94d8c9":"#d2ba80";
        if(mark==="shrine")ctx.rotate(Math.PI/4);
        ctx.fillRect(-size*.19,-size*.19,size*.38,size*.38);ctx.restore();
      }
      if(mark==="stairs"||mark==="down"){
        ctx.fillStyle=mark==="down"?"#ead087":"#dbd5b3";
        for(let n=0;n<3;n++){
          const column=mark==="down"?2-n:n;
          ctx.fillRect(px+size*(.2+column*.19),py+size*(.62-n*.19),size*.19,size*(.16+n*.19));
        }
      }
    }
    if(depth===state.floor){
      const px=ox+(state.x+.5)*size,py=oy+(state.y+.5)*size;
      ctx.save();ctx.translate(px,py);ctx.rotate(state.dir*Math.PI*.5);
      ctx.fillStyle="#183820";ctx.beginPath();ctx.arc(0,0,size*.53,0,2*Math.PI);ctx.fill();
      ctx.fillStyle="#c5e8a8";ctx.shadowBlur=mini?4:6;ctx.shadowColor="#a3cd8b";
      ctx.beginPath();ctx.moveTo(0,-size*.51);ctx.lineTo(size*.4,size*.36);ctx.lineTo(0,size*.21);ctx.lineTo(-size*.4,size*.36);ctx.closePath();ctx.fill();ctx.restore();
    }
    if(!mini){
      ctx.fillStyle="#99a98f";ctx.font="11px monospace";ctx.textAlign="center";
      const step=fSize>15?5:1;
      for(let i=step;i<fSize-1;i+=step){ctx.fillText(pad(i),ox+(i+.5)*size,22);ctx.fillText(pad(i),16,oy+(i+.6)*size)}
      ctx.fillStyle="#c8bd90";ctx.fillText("X",w-15,24);ctx.fillText("Y",18,h-12);
    }
  }
  function cmd(label,action,ico,shortcut,primary=false,extra=""){
    return '<button class="cmd'+(primary?" primary":"")+'" data-action="'+action+'" '+extra+'>'+icon(ico)+'<span>'+label+'</span><kbd aria-hidden="true">'+shortcut+'</kbd></button>';
  }
  function drawCommands() {
    const c=$("controls"),b=state.battle;
    c.classList.toggle("battle-cmd",Boolean(b));
    const report=$("combat-report");
    report.hidden=!b||(b.phase==="plan"&&b.round===1);
    if(!report.hidden)report.querySelector("span").textContent=state.logs.at(-1)?.message||"";
    if(!b){
      const mark=Vault.nearby(state).mark;
      const label=mark==="down"?"降りる":mark==="stairs"?(state.floor===1?"地上へ":"上る"):"調べる";
      c.innerHTML=cmd("左旋回","left","left","A")+cmd("前進","forward","forward","W",true)+cmd("右旋回","right","right","D")+
        '<span class="command-split"></span>'+cmd(label,"search",label==="調べる"?"search":"stairs","E")+cmd("道具","bag","potion","I")+cmd("キャンプ","camp","camp","R");
      return;
    }
    c.innerHTML=BattleView.commandContext(state);
    const i=combat.planner(state);
    const hide=i>=0&&Adventurers.shadowArts(state,i);
    if(i>=0)c.innerHTML+='<div class="command-row">'+cmd("攻撃","attack","sword","1",true)+
      cmd(i===2?"魔法":i===3?"祈り・術":"特技","skills",hero[i].icon,"2")+cmd(hide?"隠れる":"防御",hide?"hide":"guard",hide?"dagger":"shield","3")+
      cmd("道具","bag","bag","I")+cmd("退却","flee","flee","4")+'</div>';
  }
  function drawScene() {
    const s=Vault.scene(state),b=state.battle,el=$("scene-image"),src=sceneSrc(s.name);
    if(el.getAttribute("src")!==src)el.src=src;
    el.style.transform='scale('+(s.flip?-s.zoom:s.zoom)+','+s.zoom+')';
    const side=s.name==="branch"?(s.flip?"左":"右")+"に脇道がある。":"";
    const depth=Vault.floors[state.floor];
    const localLabels={gate:depth.gate,shrine:depth.shrine,corridor:depth.corridor||["","松明が灯る石造りの回廊","水に沈んだ書架の回廊","黒曜石の柱が連なる祭殿"][state.floor]};
    el.alt=depth.name+"　"+(localLabels[s.name]||sceneLabels[s.name])+side;
    $("floor-badge").textContent="B"+state.floor+"F";$("floor-title").textContent=depth.name;
    const v=$("viewport");v.classList.toggle("in-battle",Boolean(b));v.classList.toggle("large-formation",Boolean(b&&combat.living(b).length>4));v.dataset.room=s.name;
    $("enemy-layer").hidden=!b;
    if(b){
      $("enemy-layer").innerHTML=BattleView.field(state);
    }else{$("enemy-layer").replaceChildren()}
    const diagonals=["NW","NE","SE","SW"];
    $("compass-left").textContent=diagonals[state.dir];$("compass-right").textContent=diagonals[(state.dir+1)%4];
    $("compass-center").textContent=Vault.directions[state.dir].en;
    $("compass").setAttribute("aria-label",Vault.directions[state.dir].name+"を向いている");
    $("coord-x").textContent=pad(state.x);$("coord-y").textContent=pad(state.y);
    $("mode-badge").classList.toggle("battle",Boolean(b));
    $("mode-badge").querySelector("b").textContent=b?"戦闘中":"探索中";
    renderMap($("mini-map"),true);
  }
  function logRows(rows) {
    return rows.map(l=>'<div class="log-row '+escapeHtml(l.tone)+'"><time>'+escapeHtml(l.time)+'</time><span class="log-dot"></span><span>'+escapeHtml(l.message)+'</span></div>').join("");
  }
  function syncOptions() {
    document.body.classList.toggle("still",options.motion===false);
    const title=options.sound?"効果音をオフにする":"効果音をオンにする";
    $("sound-button").setAttribute("aria-label",title);$("sound-button").title=title;
    $("sound-button").setAttribute("aria-pressed",String(Boolean(options.sound)));
    $("sound-button").innerHTML=icon(options.sound?"soundOn":"soundOff");
  }
  function syncNav() {
    const current=dialogPage==="map"?"map":["bag","target","equipment","gear-slot","chest","chest-opened"].includes(dialogPage)?"bag":"explore";
    document.querySelectorAll(".nav-item").forEach(n=>{
      const active=n.dataset.nav===current;n.classList.toggle("active",active);
      if(active)n.setAttribute("aria-current","page");else n.removeAttribute("aria-current");
    });
  }
  function render() {
    const focused=document.activeElement;
    const action=focused?.dataset.action,value=focused?.dataset.value;
    $("gold").textContent=state.gold.toLocaleString("ja-JP");drawParty();drawScene();drawCommands();syncOptions();
    const logs=state.logs.slice(-3);
    const logHtml=logRows(logs);
    if($("log-preview").innerHTML!==logHtml)$("log-preview").innerHTML=logHtml;
    const q=Vault.quest(state);
    $("quest-title").textContent=q.title;
    $("quest-step").lastElementChild.textContent=q.text;
    const trackFloors=Vault.endgameUnlocked(state)
      ?Array.from({length:10},(_,k)=>Math.min(91,Math.floor((Math.max(12,state.floor)-1)/10)*10+1)+k).filter(n=>n<=Vault.deepest)
      :Vault.depths.slice(0,11);
    $("quest-track").innerHTML=trackFloors.map(n=>'<span class="'+(n<=q.stage?"done":n===q.stage+1?"current":"")+'">B'+n+'F</span>').join("");
    $("quest-track").setAttribute("aria-label","階層の守護者 "+q.stage+" / "+Vault.deepest+" 討伐");
    if(!modal.open&&focused&&!focused.isConnected&&action){
      [...document.querySelectorAll("[data-action]")].find(n=>n.dataset.action===action&&n.dataset.value===value)?.focus({preventScroll:true});
    }
    syncNav();
  }
  function animate(name) {
    if(options.motion===false)return;
    const el=$("scene-shift");el.className="scene-shift";
    if(!name)return;
    void el.offsetWidth;el.classList.add(name);
  }
  function closeDialog() {
    if(modal.open)modal.close();
    dialogPage="";dialogData=null;syncNav();scheduleResolution();
  }
  const detailNote=text=>'<p class="dialog-note">'+text+'</p>';
  const actionRow=html=>'<div class="dialog-actions">'+html+'</div>';
  const status=text=>text?'<p class="dialog-status" role="status">'+escapeHtml(text)+'</p>':"";
  const funds=()=>'<span class="meta">'+state.gold+' G</span>';
  const dialogues={
    map:["迷宮の地図","map"],bag:["所持品","bag"],target:["使う相手を選択","potion"],hero:["冒険者の詳細","party"],
    equipment:["装備","shield"],"gear-slot":["装備の交換","shield"],chest:["戦利品の宝箱","bag"],"chest-opened":["獲得した戦利品","bag"],
    camp:["キャンプ","camp"],base:["地上の街","stairs"],inn:["旅人の宿","stairs"],church:["地上の教会","cross"],
    "camp-prayer":[Vault.prayer.name,"cross"],"camp-heal":["回復魔法","cross"],"heal-target":["回復する相手を選択","cross"],shop:["宿の売店","coins"],logs:["冒険の記録","scroll"],
    skills:["特技・魔法","book"],aim:["対象を選択","locate"],order:["行動順","list"],foe:["敵の詳細","skull"],
    guide:["操作ガイド","keyboard"],settings:["設定","settings"],"save-transfer":["セーブデータの引継ぎ","crystal"],reset:["新しい冒険","reset"],
    ending:["探索目標達成","trophy"],relic:["守護者の間","crystal"],defeat:["救援隊の到着","shield"]
  };
  function bagHtml() {
    const visible=Object.values(itemDefs).filter(d=>d.depth===1||Supplies.count(state,d.id)>0)
      .sort((a,b)=>Number(!a.stat)-Number(!b.stat)||a.depth-b.depth);
    let html=visible.map(d=>{
      const k=d.id;
      const available=combat.itemAvailable(state,k);
      const extra=available<=0 || (state.battle&&(k==="ration"||state.battle.phase!=="plan"))?'disabled':"";
      return '<div class="item-row"><span class="item-icon '+d.color+'">'+icon(d.icon)+'</span><div><strong>'+d.name+'</strong><small>'+d.detail+'</small></div><span class="count">×'+available+'</span>'+
        button(k==="ration"?"野営":"使う",k==="ration"?"camp":"target","standard-btn small","",k,extra)+'</div>';
    }).join("");
    html+='<div class="item-row"><span class="item-icon blue">'+icon("crystal")+'</span><div><strong>帰還石</strong><small>探索の進行を保って地上へ戻る</small></div><span class="count">∞</span>'+
      button("帰還","recall","standard-btn small","","",state.battle?"disabled":"")+'</div>';
    html+=GearView.bagSection(state);
    for(const n of Vault.depths){
      const floor=Vault.floors[n],m=Vault.memory(state,n);
      if(m.sigil)html+='<div class="item-row"><span class="item-icon gold">'+icon("key")+'</span><div><strong>'+floor.item+'</strong><small>B'+n+'F　'+floor.gate+'の封印を解く</small></div><span class="count">×1</span></div>';
      if(Vault.floorCleared(state,n))html+='<div class="item-row"><span class="item-icon blue">'+icon("crystal")+'</span><div><strong>'+floor.reward+'</strong><small>'+floor.name+'の秘宝</small></div><span class="count">×1</span></div>';
    }
    if(state.battle)html+=detailNote("戦闘中は道具を使う相手を指定します。表示数はこの巡の予約分を除いた個数です。");
    return html;
  }
  function revivalRows(church) {
    const fallen=state.heroes.flatMap((h,i)=>h.hp===0?[i]:[]);
    if(!fallen.length)return detailNote("蘇生を必要とする仲間はいません。");
    const fee=Vault.donation(state),mp=Vault.prayer.cost;
    const reason=church?(state.gold<fee?"お布施にあと"+(fee-state.gold)+" G必要です。":""):Vault.prayerUnavailable(state);
    return '<div class="revival-list">'+fallen.map(i=>{
      const name=hero[i].name,cost=church?fee+" G":mp+" MP";
      const pay=button(cost+(church?" で蘇生":" で唱える"),church?"church-revive":"cast-prayer","standard-btn small","",i,
        'aria-label="'+name+'を'+cost+'で蘇生" '+(reason?"disabled":""));
      return '<div class="revival-row"><img src="assets/hero-'+i+'.webp" alt=""><div><strong>'+name+'</strong><small>死亡 · 蘇生後 HP '+Vault.revivalHP(state,i)+' / '+Vault.maxHP(state,i)+'</small></div>'+pay+'</div>';
    }).join("")+'</div>'+(reason?detailNote(reason):"");
  }
  function modalBody(page,data) {
    const q=Vault.quest(state);
    if(page==="map"){
      const n=Number(data)||state.floor,f=Vault.floors[n],m=Vault.memory(state,n);
      const percent=Math.round(m.walked.length/f.cells.size*100);
      const tabs=Vault.depths.map(floor=>button("B"+floor+"F","map","map-tab"+(floor===n?" selected":""),"",floor,
        'aria-pressed="'+(floor===n)+'" aria-label="地下'+floor+'階の地図" '+(Vault.memory(state,floor).walked.length?"":"disabled"))).join("");
      return '<div class="map-tabs" role="group" aria-label="階層">'+tabs+'</div>'+
        '<div class="dialog-subhead"><strong>B'+n+'F　'+f.name+'</strong><span class="meta">踏破率 '+percent+'%</span></div>'+
        '<div class="map-paper"><canvas id="large-map" width="480" height="480" role="img" aria-label="地下'+n+'階 '+f.name+'の探索済みの地図"></canvas></div>'+
        '<div class="map-legend"><span><i class="legend-player"></i>現在地</span><span><i></i>通路</span><span><i class="legend-stairs"></i>上り</span><span><i class="legend-stairs legend-down"></i>下り</span><span><i class="legend-shrine"></i>祭壇</span><span><i class="legend-gate"></i>扉・宝箱</span></div>'+
        detailNote("現在地　B"+state.floor+"F　X"+pad(state.x)+" / Y"+pad(state.y)+"　"+Vault.directions[state.dir].name+"向き<br>目標　"+q.coords);
    }
    if(page==="equipment")return GearView.equipment(state,Number(data)||0)+actionRow(button("所持品に戻る","bag"));
    if(page==="gear-slot"){
      const [i,slot]=data.split(":");return GearView.slotPicker(state,Number(i),slot);
    }
    if(page==="chest"||page==="chest-opened"){
      const opened=page==="chest-opened",chest=opened?data:state.chests.find(c=>c.id===Number(data));
      return GearView.chest(state,chest,chest?sceneSrc("treasure",chest.depth):"",opened);
    }
    if(page==="order")return BattleView.orderHtml(state);
    if(page==="foe")return BattleView.foeDetail(state,Number(data));
    if(page==="aim")return BattleView.targetHtml(state,data);
    if(page==="skills"){
      const i=combat.planner(state);
      return '<div class="dialog-subhead"><strong>'+hero[i].name+'　'+Adventurers.title(state,i)+'</strong><span class="meta">MP '+state.heroes[i].mp+' / '+Vault.maxMP(state,i)+'</span></div>'+BattleView.skillList(state,i,true);
    }
    if(page==="bag")return bagHtml();
    if(page==="target"){
      const d=itemDefs[data],hp=d.stat==="hp";
      return '<p class="guide-p">'+d.name+'　<span class="meta">×'+combat.itemAvailable(state,data)+'</span><br>'+d.detail+'します。</p>'+
        hero.map((h,i)=>{
          const value=hp?state.heroes[i].hp:state.heroes[i].mp,max=hp?Vault.maxHP(state,i):Vault.maxMP(state,i);
          return '<button class="choice" data-action="use" data-value="'+i+'" '+(state.heroes[i].hp===0||(!state.battle&&value>=max)||combat.itemAvailable(state,data)<=0?"disabled":"")+'><img src="assets/hero-'+i+'.webp" alt=""><span><strong>'+h.name+'</strong></span><span class="meta">'+(hp?"HP":"MP")+' '+value+' / '+max+(state.heroes[i].hp===0?'　死亡':'')+'</span></button>';
        }).join("")+actionRow(button("所持品に戻る","bag"));
    }
    if(page==="hero"){
      const i=Number(data),h=hero[i];
      return '<div class="character-detail"><img src="assets/hero-'+i+'.webp" alt="'+h.name+'"><div><h3>'+h.name+'</h3>'+jobLine(i)+vitals(i)+'</div></div>'+
        '<div class="stat-row"><span>隊列　'+(i+1)+'番手・'+h.rank+'</span><b class="meta">単体攻撃の狙われ率 '+combat.formationWeights[i]+'%（4人生存時）</b></div>'+
        '<div class="stat-row"><span>レベル</span><b class="meta">Lv.'+pad(state.level)+'</b></div>'+
        '<div class="stat-row"><span>経験値</span><b class="meta">'+(state.level>=Vault.maxLevel(state)?'MAX':state.xp+' / '+Vault.stepXP(state)+' EXP')+'</b></div>'+BattleView.statGrid(state,i)+
        '<h3 class="ability-heading">装備</h3>'+GearView.loadout(state,i)+
        '<h3 class="ability-heading">特技・魔法</h3>'+(!state.battle&&i===Vault.priest?actionRow(button("回復魔法を使う","camp-heal","standard-btn small","cross")):"")+GearView.rogueArts(state,i)+BattleView.skillList(state,i,false,skillBand);
    }
    if(page==="base"){
      const visited=Vault.depths.slice(1).filter(n=>state.maps[n]?.walked?.length);
      const shortcuts=visited.length?'<div class="inn-travel"><span>踏破済みの階へ出発</span>'+visited.map(n=>button("B"+n+"F　"+Vault.floors[n].name,"depart","standard-btn small","stairs",n)).join("")+'</div>':"";
      return '<div class="town-places"><button class="town-place inn-place" data-action="inn"><strong>旅人の宿</strong><small>休息・売店</small></button>'+
        '<button class="town-place church-place" data-action="church"><strong>教会</strong><small>死亡した仲間の蘇生</small></button></div>'+shortcuts+actionRow(button("迷宮に戻る","close"));
    }
    if(page==="church"){
      return '<img class="chapel-banner" src="assets/church.webp" alt="光の差し込む教会の祭壇">'+
        detailNote("お布施は1人につきレベル × "+Vault.donationRate+" Gです。祈りを捧げると、その仲間が最大HPの半分で生き返ります。")+
        '<div class="stat-row"><span>1人分のお布施</span><b>Lv.'+state.level+' × '+Vault.donationRate+' = '+Vault.donation(state)+' G</b></div>'+
        '<div class="stat-row"><span>所持金</span>'+funds()+'</div>'+revivalRows(true)+actionRow(button("街に戻る","base"));
    }
    if(page==="camp-prayer"){
      const priest=Vault.priest;
      return '<div class="dialog-subhead"><strong>'+hero[priest].name+'　'+Adventurers.title(state,priest)+'</strong><span class="meta">MP '+state.heroes[priest].mp+' / '+Vault.maxMP(state,priest)+'</span></div>'+
        detailNote("死亡した仲間を1人選んでください。消費MP "+Vault.prayer.cost+"。携帯食は使いません。")+
        revivalRows(false)+actionRow(button("キャンプに戻る","camp"));
    }
    if(page==="camp-heal"){
      const p=Vault.priest,caster=state.heroes[p],dead=caster.hp===0;
      const anyInjured=state.heroes.some((m,j)=>m.hp>0&&m.hp<Vault.maxHP(state,j));
      const heals=Object.entries(Adventurers.skillsFor(state,p)).filter(([,a])=>a.effect==="heal"&&a.level<=state.level);
      const rows=heals.map(([id,a])=>{
        const low=caster.mp<a.cost,disabled=dead||low||!anyInjured;
        const potency="回復量 "+combat.range(Adventurers.power(state,p,a),combat.powerSpread).join("〜");
        const act=a.scope==="party"?"cast-field-heal":"heal-target";
        const status=dead?"死亡":low?"MP不足":!anyInjured?"満タン":"";
        return '<button class="ability" data-action="'+act+'" data-value="'+p+':'+id+'" '+(disabled?'disabled':'')+'>'+
          '<span class="ability-symbol light">'+icon("cross")+'</span><span class="ability-copy"><strong>'+a.name+'</strong>'+
          '<span class="ability-data">'+Adventurers.scopes[a.scope]+'　'+potency+'</span></span>'+
          '<span class="ability-cost"><b>'+a.cost+' MP</b>'+(status?'<em>'+status+'</em>':'')+'</span></button>';
      }).join("");
      return '<div class="dialog-subhead"><strong>'+hero[p].name+'　'+Adventurers.title(state,p)+'</strong><span class="meta">MP '+caster.mp+' / '+Vault.maxMP(state,p)+'</span></div>'+
        detailNote("携帯食を使わずにMPを消費してHPを回復します。")+
        '<div class="skill-list">'+rows+'</div>'+actionRow(button("キャンプに戻る","camp"));
    }
    if(page==="heal-target"){
      const [casterStr,skillId]=String(data||"").split(":"),p=Number(casterStr);
      const a=Adventurers.skillsFor(state,p)[skillId],caster=state.heroes[p];
      if(!a)return actionRow(button("回復魔法に戻る","camp-heal"));
      const disabledAll=caster.hp===0||caster.mp<a.cost;
      const potency=combat.range(Adventurers.power(state,p,a),combat.powerSpread).join("〜");
      return '<div class="dialog-subhead"><strong>'+a.name+'（消費 '+a.cost+' MP／回復量 '+potency+'）</strong><span class="meta">MP '+caster.mp+' / '+Vault.maxMP(state,p)+'</span></div>'+
        hero.map((h,i)=>{
          const hp=state.heroes[i].hp,max=Vault.maxHP(state,i);
          return '<button class="choice" data-action="cast-field-heal" data-value="'+p+':'+skillId+':'+i+'" '+(disabledAll||hp===0||hp>=max?'disabled':'')+'>'+
            '<img src="assets/hero-'+i+'.webp" alt=""><span><strong>'+h.name+'</strong></span><span class="meta">HP '+hp+' / '+max+(hp===0?'　死亡':hp>=max?'　満タン':'')+'</span></button>';
        }).join("")+actionRow(button("回復魔法に戻る","camp-heal"));
    }
    if(page==="camp"||page==="inn"){
      const inn=page==="inn",fullyRested=state.heroes.every((h,i)=>h.hp===0||(h.hp===Vault.maxHP(state,i)&&h.mp===Vault.maxMP(state,i)));
      const restBtn=button(inn?"宿で休む":"野営する",inn?"base-rest":"camp-rest","standard-btn primary",inn?"stairs":"flame","",(fullyRested||!inn&&!state.pack.ration)?"disabled":"");
      const campArt=inn?"":' style="--camp-art:url('+sceneSrc("corridor")+')"';
      const healBtn=!inn?button("回復魔法","camp-heal","standard-btn","cross"):"";
      const prayer=!inn&&state.level>=Vault.prayer.level?button(Vault.prayer.name,"camp-prayer","standard-btn","cross"):"";
      return '<div class="camp-banner '+(inn?"":"tent")+'"'+campArt+'><h3>'+(inn?"宿の客室":Vault.floors[state.floor].name+"で野営")+'</h3></div>'+
        detailNote(inn?"生きている仲間は無料で休めます。HPとMPが全回復します。":"携帯食をひとつ分け合い、生きている仲間のHP・MPを最大値の半分だけ回復します。")+
        '<div class="stat-row"><span>'+(inn?"所持金":"携帯食")+'</span><b class="meta">'+(inn?state.gold+' G':state.pack.ration+' 個')+'</b></div>'+
        (fullyRested?detailNote("生きている仲間のHP・MPは満タンです。"):"")+
        actionRow((inn?button("売店","shop","standard-btn","coins"):button("地上へ帰還","recall","standard-btn","crystal"))+healBtn+prayer+restBtn+button(inn?"街に戻る":"探索に戻る",inn?"base":"close"));
    }
    if(page==="shop"){
      return GearView.shop(state,data)+actionRow(button("宿に戻る","inn"));
    }
    if(page==="logs")return '<div class="dialog-subhead"><span>探索歩数　'+state.steps+' 歩</span><span class="meta">'+state.logs.length+' 件</span></div><div class="history">'+logRows([...state.logs].reverse())+'</div>';
    if(page==="guide")return '<p class="guide-p">地下十階「虚無の王座」の先には、歴代ボスが複数体で現れるボスラッシュ階層・地下十一階「終極の竜廊」と漆黒のドラゴンが待ち受けています。各階の祭壇と守護者を越えると、次の階へ降りられます。一度歩いた通路でも、その階の敵がランダムに現れます。スマートフォンでは画面の上下スワイプで前進・後退、左右スワイプで旋回もできます。</p>'+
      [["前進・後退",["W","S","↑","↓"]],["左旋回・右旋回",["A","D","←","→"]],["調査・階段の昇降",["E"]],["地図・所持品・キャンプ",["M","I","R"]],["戦闘中の攻撃・特技・防御（隠れる）・退却",["1","2","3","4"]],["メニューを閉じる",["Esc"]]].map(([name,keys])=>'<div class="guide-row"><span>'+name+'</span><span>'+keys.map(k=>'<kbd>'+k+'</kbd>').join("")+'</span></div>').join("")+
      detailNote("全員の指示を決めると、敵味方の素早さに毎巡±"+combat.initiativeSpread+"%の補正がかかり、行動値の高い順に動きます。ダメージと回復魔法の回復量も1回ごとに±"+combat.powerSpread+"%変動します。敵を押すと弱点や狙いを確認できます。防御を選ぶと、その人物が構えた時から次に行動するまで、受けるダメージが65%減ります。")+
      detailNote("地下11階で漆黒のドラゴンを倒すとやりこみ要素が解放され、最大Lv.999・地下100階まで挑めます。称号はLv.99まで基本職のままで、Lv.100以降は100レベルごとに昇格します。特技・魔法はLv.1で1つ、その後はLv.20まで2〜3レベルごとに1つ覚えます。仲間の詳細で次に覚える技と習得レベルを確認できます。")+
      detailNote("A群・B群は敵の集団です。単体技は1体、集団技は選んだ群れ、全体技はすべての敵に届きます。単体の標的が倒れると別の敵を狙います。指定した群れが全滅していれば、技を見送ってMPを温存します。弱点への攻撃は1.5倍、耐性を持つ相手には0.65倍です。")+
      detailNote("「オート開始」（Oキー）で前の巡の指示を繰り返します。初回は通常攻撃です。標的が倒れたら別の対象を選び、MP・道具不足や回復の必要がない場合は通常攻撃に切り替えます。「オート停止」で次の巡から手動に戻せます。")+
      detailNote("地下深部では最大8体の敵が現れます。守護者の連続攻撃は最大で地下1〜2階が1回、地下3〜4階が2回、地下5〜10階が3回、地下11階の漆黒のドラゴンは最大5回です。また3巡ごとに攻撃の代わりに仲間を呼びます。増援が行動するのは次の巡からです。")+
      detailNote("敵の単体攻撃は生きている仲間から狙いを選びます。4人生存時は先頭から"+combat.formationWeights.join("%、")+"%です。列を指定する技や全体攻撃は、その範囲の仲間が対象です。")+
      detailNote("探索中は「道具」で薬と仲間を選ぶと、すぐに回復できます。各階の宝箱にはその深さに合った薬や装備が入ります。売店では地下1階の道具を常時購入できます。さらに到達した最深階のひとつ上までの商品が候補となり、新しい階へ1階進むたびに未入荷の品が"+Vault.deliveryChance+"%で入荷抽選されます（一度入荷した品はそのまま残ります）。不要な所持品や装備は売店の「売る」から半額で売却できます。")+
      detailNote("剣と鎧は戦士、短剣・革鎧・胸当ては戦士と盗賊、杖とローブは魔術師と僧侶が装備できます。アクセサリーは全職業で使えます。")+
      detailNote("HPが0になると死亡します。蘇生は地上の教会で受けられます。僧侶の回復魔法とLv."+Vault.prayer.level+"で覚える「"+Vault.prayer.name+"」は、戦闘中だけでなく探索中（キャンプや僧侶の詳細画面）でも使えます。")+
      detailNote("勝利すると"+Equipment.dropChance+"%の確率で宝箱が落ち、各階の守護者は必ず装備入りの宝箱を落とします。深い階ほど強い装備が手に入ります。所持品で宝箱を開き、装備画面で仲間同士の交換もできます。")+
      detailNote("盗賊はLv."+Adventurers.shadowLevel+"で「隠れる」を習得し、次に動くまで敵の攻撃を回避します。さらに通常攻撃・攻撃系の特技で常に"+Adventurers.comboChance+"%の確率で連続攻撃が発動し（Lv.20最大2回／Lv.40最大3回／Lv.60最大4回／Lv.80最大5回／Lv.99最大6回・回数はランダム）、アクセサリーの連続攻撃も特技に対応します。特技が連続発動してもMP消費は1回分です。");
    if(page==="settings")return '<div class="setting-row"><div><strong>効果音</strong><small>足音・戦闘・発見の音</small></div><button class="switch" role="switch" aria-label="効果音" aria-checked="'+Boolean(options.sound)+'" data-action="sound"></button></div>'+
      '<div class="setting-row"><div><strong>画面の動き</strong><small>移動と戦闘のアニメーション</small></div><button class="switch" role="switch" aria-label="画面の動き" aria-checked="'+(options.motion!==false)+'" data-action="motion"></button></div>'+
      detailNote("冒険の進行は、このブラウザに自動保存されます。パソコンとスマホの間でデータを移す場合は「セーブの引継ぎ」を使ってください。")+
      actionRow(button("セーブの引継ぎ","save-transfer","standard-btn","crystal")+button("最初から始める","reset","standard-btn danger","reset"));
    if(page==="save-transfer")return detailNote("現在のセーブデータをコピーして別端末へ貼り付けることで、続きから遊べます。")+
      '<div class="save-transfer"><button class="standard-btn primary" data-action="export-save">'+icon("scroll")+'現在のセーブデータをコピー</button>'+
      '<textarea id="save-input" placeholder="ここに別端末でコピーしたセーブデータを貼り付けてください">'+escapeHtml(data||"")+'</textarea></div>'+
      actionRow(button("このデータを読み込む","import-save","standard-btn primary","crystal")+button("設定に戻る","settings"));
    if(page==="reset")return detailNote("現在の探索記録を消去し、四人の冒険者と新たに出発しますか？")+
      actionRow(button("設定に戻る","settings")+button("新しい冒険を始める","confirm-reset","standard-btn danger"));
    if(page==="defeat")return '<div class="camp-banner"><h3>地上への帰還</h3></div>'+detailNote("救援隊が最後に立っていた仲間をHP 1で地上へ運びました。救助費は所持金の一割です。死亡した仲間は教会で蘇生できます。")+actionRow(button("街へ","base")+button("教会へ","church","standard-btn primary","cross"));
    if(page==="relic"){
      const f=Vault.floors[state.floor];
      const next=state.floor===Vault.deepest?button("帰還石を使う","recall","standard-btn primary","crystal"):button("地下"+(state.floor+1)+"階へ降りる","descend","standard-btn primary","stairs");
      return '<div class="ending">'+icon("crystal")+'<h3>'+f.reward+'を入手</h3><p>'+f.victory+'</p></div>'+actionRow(button("この階に留まる","close")+(data?button("戦利品の宝箱","chest","standard-btn","bag",data):"")+next);
    }
    if(page==="ending")return '<div class="ending">'+icon("trophy")+'<h3>十一層の迷宮を踏破</h3><p>地下十一階で漆黒のドラゴンを討ち、持ち帰った漆黒の竜玉が地上の街を夜明けの色に照らした。<br>今日の冒険が、グリムヴォルトの記録に刻まれる。</p><div class="ending-stats"><span><b>'+state.steps+'</b>探索歩数</span><span><b>'+state.kills+'</b>討伐数</span><span><b>'+state.level+'</b>到達レベル</span></div></div>'+actionRow(button("地上の街へ","base","standard-btn primary"));
    return "";
  }
  function openDialog(page,data=null,message="") {
    if(!dialogues[page])return;
    clearTimeout(turnTimer);
    const previous=modal.contains(document.activeElement)?document.activeElement:null;
    dialogPage=page;dialogData=data;
    $("dialog-title").textContent=page==="relic"?Vault.floors[state.floor].gate:dialogues[page][0];$("dialog-icon").innerHTML=icon(dialogues[page][1]);
    $("dialog-content").innerHTML=modalBody(page,data)+status(message);
    modal.classList.toggle("wide",page==="logs");
    if(!modal.open)modal.showModal();
    else if(!previous?.isConnected){
      const match=previous?.dataset.action && [...modal.querySelectorAll("button:not(:disabled)")].find(b=>b.dataset.action===previous.dataset.action&&b.dataset.value===previous.dataset.value);
      (match||$("dialog-close")).focus({preventScroll:true});
    }
    if(page==="map")renderMap($("large-map"),false,Number(data)||state.floor);
    syncNav();
  }
  function scheduleResolution() {
    clearTimeout(turnTimer);
    if(!state.battle||modal.open)return;
    if(state.battle.phase==="resolve"){
      turnTimer=setTimeout(()=>apply(combat.advance(state)),state.autoBattle?420:850);
    }else if(state.autoBattle){
      turnTimer=setTimeout(()=>apply(combat.autoRound(state)),650);
    }
  }
  function apply(result) {
    if(!result)return;
    render();save();notice(state.battle&&result.kind!=="blocked"?"":result.message);
    if(["walk","rotate-left","rotate-right","blocked"].includes(result.kind))animate(result.kind);
    const sounds={walk:"step","rotate-left":"turn","rotate-right":"turn",blocked:"block",encounter:"fight",found:"find",win:"win",ending:"win",relic:"win",strike:"attack",enemy:"attack",summon:"fight",heal:"heal",guard:"click",hide:"turn",ready:"fight",queued:"click",rest:"camp",defeat:"loss",fled:"turn",item:"heal",inspect:"click",floor:"find"};
    if(sounds[result.kind])play(sounds[result.kind]);
    if(result.hitEnemies)for(const i of result.hitEnemies){
      $("enemy-layer").querySelector('[data-value="'+i+'"] .foe-sprite')?.classList.add("struck");
    }
    if(result.hitHeroes)result.hitHeroes.forEach(i=>$("party").children[i]?.classList.add("struck"));
    if(result.kind==="floor")preload();
    if(["ending","base","defeat","relic"].includes(result.kind))openDialog(result.kind,result.chestId);
    else if(result.kind==="win"&&result.chestId)openDialog("chest",result.chestId);
    scheduleResolution();
  }
  function queueCommand(command) {
    const result=combat.queue(state,command);
    if(result.kind==="blocked"&&modal.open){openDialog(dialogPage,dialogData,result.message);return}
    closeDialog();apply(result);
  }
  function chooseTarget(command) {
    const i=combat.planner(state);
    if(i<0)return;
    const scope=command.kind==="attack"?"one":Adventurers.skillsFor(state,i)[command.skill].scope;
    const ids=combat.targetOptions(state,scope);
    if(ids.length>1){openDialog("aim",command);return}
    if(ids.length===1)command.target=ids[0];
    queueCommand(command);
  }
  function toggleExpanded() {
    const frame=$("game-frame"),expanded=frame.classList.toggle("expanded"),b=frame.querySelector(".expand");
    b.innerHTML=icon(expanded?"compress":"expand");b.setAttribute("aria-label",expanded?"大画面表示を終了":"大画面表示");b.title=b.getAttribute("aria-label");
  }
  function dispatch(action,value) {
    if(action==="close"||action==="explore"){closeDialog();return}
    if(action==="sound"||action==="motion"){
      options[action]=!options[action];saveOptions();syncOptions();
      if(dialogPage==="settings")openDialog("settings");
      if(action==="sound")play("click");return;
    }
    if(action==="expand"){toggleExpanded();return}
    if(action==="confirm-reset"){
      state=Vault.newRun();closeDialog();notice("");render();save();play("find");return;
    }
    if(action==="descend"||action==="depart"){
      const res=action==="descend"?Vault.search(state):Vault.departInn(state,Number(value));
      closeDialog();apply(res);return;
    }
    if(action==="recall"){if(state.battle)return;apply(Vault.goHome(state));play("camp");return}
    if(action==="camp-rest"||action==="base-rest"){
      const base=action==="base-rest",res=Vault.rest(state,base);
      apply(res);openDialog(base?"inn":"camp",null,res.message);return;
    }
    if(action==="use"){
      const item=dialogData,res=Vault.useItem(state,item,Number(value));
      closeDialog();apply(res);
      if(!state.battle&&res.kind==="item")openDialog("bag",null,res.message);
      return;
    }
    if(action==="church-revive"||action==="cast-prayer"){
      const church=action==="church-revive",page=church?"church":"camp-prayer";
      if(dialogPage!==page)return;
      const res=church?Vault.churchRevive(state,Number(value)):Vault.prayInCamp(state,Number(value));
      render();save();play(res.kind==="heal"?"heal":"block");openDialog(page,null,res.message);return;
    }
    if(action==="cast-field-heal"&&(dialogPage==="camp-heal"||dialogPage==="heal-target")){
      const [casterStr,skillId,targetStr]=String(value||"").split(":");
      const res=Vault.castFieldHeal(state,Number(casterStr),skillId,targetStr===undefined?-1:Number(targetStr));
      render();save();play(res.kind==="heal"?"heal":"block");
      openDialog(dialogPage,dialogPage==="heal-target"?casterStr+":"+skillId:null,res.message);return;
    }
    if(action==="wear"&&dialogPage==="gear-slot"){
      const [i,slot]=dialogData.split(":"),result=Vault.equip(state,Number(i),slot,value);
      render();save();play(result.kind==="gear"?"click":"block");openDialog("equipment",i,result.message);return;
    }
    if(action==="claim"&&dialogPage==="chest"){
      const result=Vault.openChest(state,Number(value));
      render();save();play(result.chest?"find":"block");
      if(result.chest)openDialog("chest-opened",result.chest);else openDialog("bag",null,result.message);
      return;
    }
    if(action==="buy"&&dialogPage==="shop"){
      const res=Vault.buy(state,value);render();save();play(res.kind==="item"?"find":"block");openDialog("shop",dialogData,res.message);return;
    }
    if(action==="sell"&&dialogPage==="shop"){
      const res=Vault.sell(state,value);render();save();play(res.kind==="item"?"find":"block");openDialog("shop",dialogData,res.message);return;
    }
    if(action==="export-save"&&dialogPage==="save-transfer"){
      const text=JSON.stringify(state);
      const show=(msg)=>{openDialog("save-transfer",text,msg);const box=$("save-input");if(box){box.focus();box.select();}};
      if(navigator.clipboard?.writeText){
        navigator.clipboard.writeText(text).then(()=>show("セーブデータをクリップボードにコピーしました。"))
          .catch(()=>show("下の欄にセーブデータを表示しました。すべて選択してコピーしてください。"));
      }else{
        show("下の欄にセーブデータを表示しました。すべて選択してコピーしてください。");
      }
      return;
    }
    if(action==="import-save"&&dialogPage==="save-transfer"){
      const raw=$("save-input")?.value?.trim();
      if(!raw){openDialog("save-transfer",null,"セーブデータを貼り付けてください。");return;}
      try{
        const parsed=JSON.parse(raw);
        if(!parsed||typeof parsed!=="object"||!parsed.version)throw new Error("invalid");
        const restored=Vault.restore(parsed);
        if(!Vault.valid(restored)||(restored.steps===0&&parsed.steps>0))throw new Error("invalid");
        state=restored;save();render();play("find");
        openDialog("save-transfer",null,"セーブデータを読み込みました！");
      }catch{
        play("block");openDialog("save-transfer",null,"セーブデータの形式が正しくありません。");
      }
      return;
    }
    if(action==="auto"&&state.battle&&!modal.open){
      state.autoBattle=!state.autoBattle;render();save();scheduleResolution();return;
    }
    if(action==="fast"){
      if(state.battle?.phase!=="resolve"||modal.open)return;
      clearTimeout(turnTimer);
      let result;
      while(state.battle?.phase==="resolve")result=combat.advance(state);
      apply(result);return;
    }
    if(action==="skill-band"&&dialogPage==="hero"){
      const n=Number(value);
      if(Number.isInteger(n)&&n>=0&&n<=3){skillBand=n;openDialog(dialogPage,dialogData)}
      return;
    }
    if(action==="choose-skill"&&dialogPage==="skills"){chooseTarget({kind:"skill",skill:value});return}
    if(action==="aim-at"&&dialogPage==="aim"){queueCommand({...dialogData,target:Number(value)});return}
    if(action==="attack"&&state.battle&&!modal.open){chooseTarget({kind:"attack"});return}
    if(["skills","aim","target"].includes(action)&&state.battle?.phase==="resolve")return;
    if(action==="skills"&&combat.planner(state)<0)return;
    if(dialogues[action]){
      if(["gear-slot","chest"].includes(action)&&state.battle)return;
      if(["base","inn","church","shop"].includes(action)&&(state.battle||!Vault.nearTown(state)))return;
      if(["camp","camp-prayer","camp-heal","heal-target"].includes(action)&&state.battle)return;
      if(action==="shop"&&state.market.away){Vault.receiveDelivery(state);save()}
      if(action==="hero")skillBand=0;
      play("click");openDialog(action,value);return;
    }
    if(modal.open)return;
    if(state.battle){
      if(["guard","hide","flee"].includes(action))queueCommand({kind:action});
      if(action==="undo")apply(combat.undo(state));
      return;
    }
    if(action==="left"||action==="right")apply(Vault.rotate(state,action==="left"?-1:1));
    else if(action==="forward"||action==="back")apply(Vault.move(state,action==="forward"?1:-1));
    else if(action==="search")apply(Vault.search(state));
  }
  document.addEventListener("click",ev=>{
    const b=ev.target.closest("button[data-action]");
    if(b&&!b.disabled)dispatch(b.dataset.action,b.dataset.value);
  });
  modal.addEventListener("close",()=>{if(!modal.open){dialogPage="";dialogData=null;syncNav();scheduleResolution()}});
  modal.addEventListener("click",e=>{if(e.target===modal){
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();
  }});
  let touchStart=null;
  $("viewport").addEventListener("touchstart",e=>{
    if(e.touches.length!==1||state.battle||modal.open)return;
    if(e.target.closest("button"))return;
    touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};
  },{passive:true});
  $("viewport").addEventListener("touchend",e=>{
    if(!touchStart||state.battle||modal.open)return;
    const t=e.changedTouches[0],dx=t.clientX-touchStart.x,dy=t.clientY-touchStart.y;
    touchStart=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))<36)return;
    if(Math.abs(dx)>Math.abs(dy))apply(Vault.rotate(state,dx>0?-1:1));
    else apply(Vault.move(state,dy<0?1:-1));
  },{passive:true});
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const k=e.key.toLowerCase();
    if(modal.open){
      if(["skills","aim"].includes(dialogPage)&&/^[0-9]$/.test(k)){
        e.preventDefault();if(!e.repeat)modal.querySelector('[data-key="'+k+'"]:not(:disabled)')?.click();return;
      }
      if((dialogPage==="map"&&k==="m")||(dialogPage==="bag"&&k==="i")||(dialogPage==="camp"&&k==="r")||(dialogPage==="guide"&&k==="?")){e.preventDefault();closeDialog()}
      return;
    }
    if(k==="escape"&&$("game-frame").classList.contains("expanded")){toggleExpanded();return}
    const keys={w:"forward",arrowup:"forward",s:"back",arrowdown:"back",a:"left",arrowleft:"left",d:"right",arrowright:"right",e:"search",m:"map",i:"bag",r:"camp","?":"guide"};
    if(state.battle)keys.o="auto";
    if(state.battle?.phase==="plan")Object.assign(keys,{"1":"attack","2":"skills","3":Adventurers.shadowArts(state,combat.planner(state))?"hide":"guard","4":"flee",backspace:"undo"});
    if(keys[k]){e.preventDefault();if(!e.repeat)dispatch(keys[k])}
  });
  mountIcons();render();save();scheduleResolution();
  // Decode nearby room art before a player turns into it.
  function preload() {
    const floor=Vault.floors[state.floor];
    if(state.floor===1){const chapel=new Image();chapel.src="assets/church.webp"}
    for(const type of [...floor.roamingFoes,floor.boss]){
      const img=new Image();img.src="assets/enemy-"+Vault.foes[type].sprite+".webp";
    }
    for(const name of Object.keys(sceneLabels)){
      if(name==="down"&&state.floor===Vault.deepest)continue;
      const img=new Image();img.src=sceneSrc(name);
    }
  }
  if("requestIdleCallback" in window)requestIdleCallback(preload,{timeout:1500});else setTimeout(preload,500);
})();
