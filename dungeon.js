"use strict";
const Dungeon = (() => {
  const key = (x,y) => x+","+y;
  function floor(details, rows) {
    const cells=new Set(), marks={}, places={};
    const symbols={U:"stairs",S:"shrine",G:"gate",T:"treasure"};
    rows.forEach((row,y)=>[...row].forEach((symbol,x)=>{
      if(symbol==="#")return;
      const tile=key(x,y);
      cells.add(tile);
      if(symbols[symbol]){
        const mark=symbols[symbol];
        marks[tile]=mark;
        if(mark!=="treasure")places[mark]={x,y};
      }
    }));
    return {...details,size:rows.length,cells,marks,places};
  }
  const floors={
    1:floor({
      name:"忘却の回廊",goal:"蒼の封印石を取り戻す",shrine:"東の祭壇",item:"封印の鍵",
      discovery:"祭壇の蒼い光が消え、石皿の底に小さな鍵が現れた。",
      gate:"守護者の扉",boss:2,roamingFoes:[0,1,18,19],reward:"蒼の封印石",
      victory:"守護者の胸から外れた封印石を扉にはめると、水音の響く下り階段が現れた。"
    },[
      "#############","#############","###.......G##","###.####.####","###.####.####",
      "#........####","#.#.#########","#.#.......S##","#T#.###.#####","###.###.#####",
      "###.###T#####","###U#########","#############"
    ]),
    2:floor({
      name:"水没書庫",goal:"書庫の水門を開く",shrine:"東の書見台",item:"潮の印章",
      discovery:"濡れた本を開くと、ページの間から青銅の印章が滑り落ちた。",
      gate:"水底の書門",boss:4,roamingFoes:[3,7,20,21],reward:"水門の紋章",
      victory:"亡霊の本が閉じると、水面が下がり始めた。水門の底に黒曜石の階段が続いている。"
    },[
      "#############","#############","######T###G##","##.....###.##","##.###.###.##",
      "##.........##","##.###.#.####","##.###.#.####","##........S##","##.###.######",
      "##.###T######","##U##########","#############"
    ]),
    3:floor({
      name:"黒曜の祭殿",goal:"深淵の王を討つ",shrine:"西の火壇",item:"祭壇の種火",
      discovery:"火壇に手をかざすと、金色の種火がランタンに宿った。",
      gate:"黒曜の玉座",boss:6,roamingFoes:[5,8,22,23],reward:"深淵の冠",
      victory:"黒い剣が床に落ち、空の玉座に金の冠だけが残った。冠を玉座にかざすと、樹の根に覆われた下り階段が開いた。"
    },[
      "#############","#############","######G######","##S###.###T##","##.###.###.##",
      "##.........##","##.#.###.#.##","##.#.#.#.#.##","##.........##","######.######",
      "######.######","######U######","#############"
    ]),
    4:floor({
      name:"翡翠の根廊",goal:"古樹の結び目をほどく",shrine:"北西の苗床",item:"翡翠の種",corridor:"樹根が石のアーチを覆う回廊",
      discovery:"銀の葉の下から、脈打つ緑の種を掘り出した。",gate:"古樹の門",boss:11,roamingFoes:[9,10,24,25],
      reward:"年輪の鍵",victory:"古樹が枝を解くと、根の奥から星明かりが差し込んだ。"
    },[
      "#############","#####T###G###","#####.###.###","#S..........#",
      "#.#.#######.#","#.......###.#","#.#####.###.#","#...###.....#",
      "###.###.#.###","###.....#.###","###.#.#.#.###","###U#####..T#",
      "#############"
    ]),
    5:floor({
      name:"星蝕の天文台",goal:"星環の歯車を合わせる",shrine:"東の観測台",item:"銀月のレンズ",corridor:"真鍮の天球儀が並ぶ星図の回廊",
      discovery:"天球の影が重なり、観測台から銀色のレンズが外れた。",gate:"星蝕の大扉",boss:14,roamingFoes:[12,13,26,27],
      reward:"星環の歯車",victory:"止まっていた星図がゆっくり回り、真下に赤い炉の光がのぞいた。"
    },[
      "#############","#G....#####T#","#.###.#####.#","#.#.........#",
      "#.#.###.#.###","#...#...#.#S#","###.#.###.#.#","###.........#",
      "###.#.###.###","#.........###","#######.#.###","#######U#..T#",
      "#############"
    ]),
    6:floor({
      name:"原初の大炉",goal:"始原の火を取り戻す",shrine:"西の坩堝",item:"陽炎の炉印",corridor:"溶けた金属が鉄の渡り廊下を照らす大炉",
      discovery:"坩堝に手をかざすと、炎が凝って一枚の炉印になった。",gate:"炉心の封門",boss:17,roamingFoes:[15,16,28,29],
      reward:"始原の火",victory:"炉の巨神が膝をつく。始原の火を炉心にかざすと、熔鉄の床が割れて凍てつく下り階段が現れた。"
    },[
      "#############","#####..G..###","#####.#.#.###","#S....#...#T#",
      "#.#.###.###.#","#.#.......#.#","#.#####.#.#.#","#.....#.#...#",
      "#.###.#.#.###","#.###.......#","#.###.#####.#","#..T#U#####.#",
      "#############"
    ]),
    7:floor({
      name:"氷結の鐘楼",goal:"凍てつく鐘を鳴らす",shrine:"東の氷壇",item:"氷鐘の舌",corridor:"霜柱と凍った鐘が連なる静寂の回廊",
      discovery:"氷柱を砕くと、澄んだ音を立てる銀の鐘舌が転がり出た。",gate:"霜鐘の回廊",boss:34,roamingFoes:[30,31,32,33],
      reward:"白霜の鍵",victory:"氷の熾天使が砕け散ると、止まっていた鐘楼の歯車が動き出し、雷鳴の響く下り階段が開いた。"
    },[
      "#############",
      "#T....#....G#",
      "#.###.#.###.#",
      "#.#.......#.#",
      "#.#.#####.#.#",
      "#...#...#...#",
      "###.#.#.#.###",
      "#...#.#.#..S#",
      "#.###.#.###.#",
      "#.....#.....#",
      "#.#####.###.#",
      "#U....#...T.#",
      "#############"
    ]),
    8:floor({
      name:"雷鳴の回廊",goal:"嵐の避雷針を繋ぐ",shrine:"西の雷塔",item:"避雷の銅環",corridor:"紫電が石柱の間を走る雷鳴の回廊",
      discovery:"放電する石柱の根元から、帯電した銅の環を引き抜いた。",gate:"雷霆の玉座",boss:39,roamingFoes:[35,36,37,38],
      reward:"紫電の紋章",victory:"雷霆の古龍が沈黙すると、玉座の奥で空間が裂け、砂時計の砂が舞う下り階段が現れた。"
    },[
      "#############",
      "#S..#..G..#T#",
      "###.#.###.#.#",
      "#...#.....#.#",
      "#.###.#####.#",
      "#...........#",
      "#.###.#.###.#",
      "#.#...#...#.#",
      "#.#.#####.#.#",
      "#.#.......#.#",
      "#.###.#####.#",
      "#T..#U......#",
      "#############"
    ]),
    9:floor({
      name:"時砂の迷宮",goal:"止まった大砂時計を返す",shrine:"北東の砂盤",item:"黄金の時針",corridor:"金色の砂が宙を漂う古時計の回廊",
      discovery:"乾いた砂を払うと、刻みを刻む黄金の時針が現れた。",gate:"永劫の刻門",boss:44,roamingFoes:[40,41,42,43],
      reward:"時砂の印",victory:"永劫の刻番が砂へと還ると、刻門の奥に星雲のように深い漆黒の階段が口を開けた。"
    },[
      "#############",
      "#G....#...S.#",
      "#.###.#.###.#",
      "#.#...#...#.#",
      "#.#.#####.#.#",
      "#.........#.#",
      "#####.###.#.#",
      "#T....#...#.#",
      "#.#####.###.#",
      "#...........#",
      "#.###.#####.#",
      "#...#U#...T.#",
      "#############"
    ]),
    10:floor({
      name:"虚無の王座",goal:"暁の王冠を取り戻す",shrine:"南西の星壇",item:"暁の聖印",corridor:"星明かりさえ呑み込む漆黒と紅蓮の回廊",
      discovery:"闇に沈む石壇から、温かな光を放つ聖印を掲げ上げた。",gate:"終焉の玉座",boss:49,roamingFoes:[45,46,47,48],
      reward:"暁の王冠",victory:"虚無の覇王が崩れ落ちる。暁の王冠を玉座にかざすと、深淵の底へと続く漆黒の階段が開いた。"
    },[
      "#############",
      "#T..#.G.#..T#",
      "#.#.#.#.#.#.#",
      "#.#...#...#.#",
      "#.###.#.###.#",
      "#...........#",
      "#.###.#.###.#",
      "#.#...#...#.#",
      "#.#.#####.#.#",
      "#S..#...#...#",
      "###.#.#.###.#",
      "#.....U.....#",
      "#############"
    ]),
    11:floor({
      name:"終極の竜廊",goal:"漆黒のドラゴンを討つ",shrine:"竜脈の祭壇",item:"漆黒の竜鱗",corridor:"深淵の闇と金色の竜気が漂う迷宮",
      discovery:"祭壇の闇が割れ、鈍く光る漆黒の竜鱗を手に入れた。",gate:"漆黒の竜座",boss:50,roamingFoes:[2,4,6,11,14,17,34,39,44,49],
      reward:"漆黒の竜玉",victory:"漆黒のドラゴンが轟音とともに崩れ落ちた。竜座から離れて再び戻れば、何度でも挑めるだろう。"
    },[
      "#############",
      "#T..#.G.#..T#",
      "#.#.#.#.#.#.#",
      "#...#...#...#",
      "###.#.#.#.###",
      "#S....#....T#",
      "#.###.#.###.#",
      "#.#.......#.#",
      "#.#.#####.#.#",
      "#.....#.....#",
      "#.###.#.###.#",
      "#.....U.....#",
      "#############"
    ])
  };
  const attack=(name,target,power,hits=1)=>({name,target,power,hits});
  const foes=[
    {name:"朽ちた骸骨兵",agility:9,weak:["light"],resist:["ice"],sprite:0,hp:108,attack:16,xp:14,gold:44,moves:[
      attack("錆剣の一撃","one",1), attack("振り下ろし","one",1.55)
    ]},
    {name:"彷徨う霊火",agility:14,weak:["fire"],resist:["lightning"],sprite:1,hp:128,attack:17,xp:18,gold:60,moves:[
      attack("鬼火","one",1.15), attack("燐火の波","all",.9)
    ]},
    {name:"封印の守護者",agility:13,weak:["ice"],resist:["physical"],sprite:2,hp:420,attack:17,xp:46,gold:180,moves:[
      attack("鉄甲斬","one",1.25), attack("封印の大薙ぎ","all",1.65), attack("双刃斬り","one",.9,2)
    ]},
    {name:"水底の槍兵",agility:14,weak:["lightning"],resist:["ice"],sprite:3,hp:183,attack:22,xp:25,gold:76,moves:[
      attack("水の刺突","one",1.1), attack("貫く水槍","back",1.2)
    ]},
    {name:"亡霊司書",agility:17,weak:["fire","light"],resist:["ice"],sprite:4,hp:850,attack:20,xp:62,gold:220,moves:[
      attack("禁書の呪印","one",1.2), attack("潮の呪詛","back",1.05), attack("水葬の詠唱","all",1.55)
    ]},
    {name:"熾火の猟犬",agility:23,weak:["ice"],resist:["fire"],sprite:5,hp:215,attack:25,xp:32,gold:96,moves:[
      attack("連牙","one",.8,2), attack("火の息","front",1.25)
    ]},
    {name:"深淵の王",agility:22,weak:["light"],resist:["fire"],sprite:6,hp:1350,attack:24,xp:110,gold:360,moves:[
      attack("黒剣の一閃","one",1.25), attack("断罪の刃","front",1.25),
      attack("王の黒炎","all",1.7), attack("影の双撃","one",.95,2)
    ]},
    {name:"潮騒の霊火",agility:19,weak:["fire","lightning"],resist:["ice"],sprite:1,hp:165,attack:19,xp:23,gold:70,moves:[
      attack("霧の矢","one",1.2), attack("渦潮","all",1.05)
    ]},
    {name:"黒曜の衛士",agility:16,weak:["ice"],resist:["fire"],sprite:2,hp:240,attack:26,xp:36,gold:110,moves:[
      attack("黒曜の剣","one",1.1), attack("盾砕き","front",1.4)
    ]},
    {name:"樹皮の槍兵",agility:20,weak:["fire"],resist:["ice"],sprite:7,hp:310,attack:36,xp:62,gold:152,moves:[
      attack("棘の刺突","one",1.15), attack("枝槍の弧","front",1.25)
    ]},
    {name:"翡翠の毒蛾",agility:31,weak:["lightning"],resist:["ice"],sprite:8,hp:273,attack:34,xp:59,gold:140,moves:[
      attack("翅の刃","back",0.95), attack("毒鱗粉","all",0.86)
    ]},
    {name:"千年樹の番人",agility:25,weak:["fire"],resist:["physical"],sprite:9,hp:2100,attack:34,xp:168,gold:470,moves:[
      attack("根の戒め","front",1.1), attack("樹冠崩し","all",1.35), attack("古木の連撃","one",0.95,2)
    ]},
    {name:"銀機の槍騎士",agility:29,weak:["lightning"],resist:["physical"],sprite:10,hp:381,attack:44,xp:85,gold:188,moves:[
      attack("銀槍の一閃","one",1.25), attack("機輪連撃","front",0.72,2)
    ]},
    {name:"星蝕の亡霊",agility:36,weak:["light"],resist:["ice"],sprite:11,hp:345,attack:42,xp:82,gold:180,moves:[
      attack("星影の矢","back",0.92), attack("星屑の雨","all",0.95)
    ]},
    {name:"星環の占星官",agility:34,weak:["lightning"],resist:["fire"],sprite:12,hp:2900,attack:41,xp:228,gold:600,moves:[
      attack("銀星の刻印","one",1.4), attack("蝕月の輪","back",1.2), attack("流星群","all",1.45)
    ]},
    {name:"炉床の火蜥蜴",agility:37,weak:["ice"],resist:["fire"],sprite:13,hp:438,attack:52,xp:108,gold:220,moves:[
      attack("炎牙","one",0.8,2), attack("灼熱の息","all",0.9)
    ]},
    {name:"黒鉄の炉衛兵",agility:30,weak:["lightning"],resist:["physical"],sprite:14,hp:500,attack:55,xp:116,gold:246,moves:[
      attack("炉鎚","one",1.35), attack("鋼の旋回","front",1.3)
    ]},
    {name:"始原の炉神",agility:39,weak:["ice"],resist:["fire"],sprite:15,hp:3900,attack:50,xp:340,gold:840,moves:[
      attack("赤熱の拳","front",1.12), attack("熔金の奔流","back",1.14), attack("始原の火焔","all",1.5), attack("双炉撃","one",0.85,2)
    ]},
    {name:"墓荒らしの大鼠",agility:15,weak:["fire"],resist:["light"],sprite:16,hp:96,attack:15,xp:15,gold:36,moves:[
      attack("飛びかかり","one",1.05),attack("乱れ噛み","one",.68,2)
    ]},
    {name:"石棺蜘蛛",agility:10,weak:["fire","ice"],resist:["physical"],sprite:17,hp:118,attack:17,xp:18,gold:52,moves:[
      attack("石糸の鞭","front",.9),attack("鉤牙","one",1.35)
    ]},
    {name:"書架の擬態箱",agility:12,weak:["fire"],resist:["ice"],sprite:18,hp:198,attack:23,xp:30,gold:106,moves:[
      attack("大口噛み","one",1.45),attack("本の雪崩","all",.78)
    ]},
    {name:"水底の大蟹",agility:13,weak:["lightning"],resist:["physical"],sprite:19,hp:211,attack:22,xp:27,gold:82,moves:[
      attack("双鋏","one",.8,2),attack("泡の奔流","front",1.1)
    ]},
    {name:"黒曜の蛇",agility:27,weak:["ice"],resist:["physical"],sprite:20,hp:222,attack:27,xp:39,gold:108,moves:[
      attack("黒牙の閃き","one",1.32),attack("尾薙ぎ","front",1.05)
    ]},
    {name:"灰翼の蝙蝠",agility:30,weak:["light"],resist:["fire"],sprite:21,hp:202,attack:25,xp:35,gold:100,moves:[
      attack("灰の急降下","one",1.24),attack("灰燼の風","all",.9)
    ]},
    {name:"苔角の大鹿",agility:28,weak:["fire"],resist:["ice"],sprite:22,hp:332,attack:37,xp:66,gold:166,moves:[
      attack("苔角の突進","one",1.36),attack("角払い","front",1.14)
    ]},
    {name:"捕食の花",agility:17,weak:["ice","fire"],resist:["light"],sprite:23,hp:304,attack:36,xp:65,gold:170,moves:[
      attack("蔓の鞭","back",.96),attack("花顎","one",1.55)
    ]},
    {name:"真鍮の梟",agility:40,weak:["lightning"],resist:["physical"],sprite:24,hp:352,attack:44,xp:90,gold:204,moves:[
      attack("螺旋降下","one",1.32),attack("真鍮の羽刃","all",.92)
    ]},
    {name:"星喰いの蛸",agility:28,weak:["light"],resist:["lightning"],sprite:25,hp:406,attack:45,xp:94,gold:222,moves:[
      attack("星影の触腕","one",.80,2),attack("暗夜の潮","back",1.05)
    ]},
    {name:"溶滓の蠍",agility:41,weak:["ice"],resist:["fire"],sprite:26,hp:455,attack:54,xp:118,gold:258,moves:[
      attack("灼尾の針","one",1.46),attack("熔鋏","front",.78,2)
    ]},
    {name:"熔鉄の牛",agility:32,weak:["ice","lightning"],resist:["physical"],sprite:27,hp:535,attack:56,xp:125,gold:274,moves:[
      attack("熔角の突撃","front",1.3),attack("鉄蹄震","all",.94)
    ]},
    {name:"氷晶の騎士",agility:36,weak:["fire"],resist:["ice"],sprite:28,hp:620,attack:66,xp:152,gold:320,moves:[
      attack("氷剣の一閃","one",1.3),attack("凍てつく薙ぎ","front",1.25)
    ]},
    {name:"凍土の狼",agility:46,weak:["fire"],resist:["ice"],sprite:29,hp:560,attack:64,xp:145,gold:300,moves:[
      attack("凍牙連撃","one",.82,2),attack("氷雪の遠吠え","all",.92)
    ]},
    {name:"霜翼の隼",agility:48,weak:["lightning"],resist:["ice"],sprite:30,hp:580,attack:65,xp:150,gold:316,moves:[
      attack("急降下氷爪","back",1.15),attack("吹雪の羽撃き","all",.95)
    ]},
    {name:"氷河のゴーレム",agility:32,weak:["fire","lightning"],resist:["physical","ice"],sprite:31,hp:680,attack:70,xp:170,gold:370,moves:[
      attack("氷塊砕き","front",1.38),attack("氷震","all",.98)
    ]},
    {name:"白霜の熾天使",agility:45,weak:["fire"],resist:["ice","light"],sprite:32,hp:4800,attack:62,xp:480,gold:1120,moves:[
      attack("氷槍の審判","one",1.35),attack("六翼の凍嵐","all",1.48),attack("白霜の裁き","back",1.2),attack("絶対零度の刃","front",1.28)
    ]},
    {name:"雷槍の衛兵",agility:44,weak:["ice"],resist:["lightning"],sprite:33,hp:760,attack:80,xp:198,gold:410,moves:[
      attack("紫電の突き","one",1.32),attack("雷槍旋回","front",1.26)
    ]},
    {name:"放電クラゲ",agility:52,weak:["fire"],resist:["lightning"],sprite:34,hp:720,attack:78,xp:190,gold:390,moves:[
      attack("帯電触手","back",1.1),attack("雷霧放電","all",.96)
    ]},
    {name:"嵐角の獅子",agility:56,weak:["ice"],resist:["lightning"],sprite:35,hp:810,attack:83,xp:212,gold:448,moves:[
      attack("雷爪連撃","one",.85,2),attack("嵐の咆哮","front",1.32)
    ]},
    {name:"磁鉄の甲虫",agility:40,weak:["fire","light"],resist:["physical","lightning"],sprite:36,hp:860,attack:85,xp:225,gold:480,moves:[
      attack("磁鉄角突き","one",1.42),attack("電磁波","all",.98)
    ]},
    {name:"雷霆の古龍",agility:53,weak:["ice"],resist:["lightning","fire"],sprite:37,hp:5800,attack:76,xp:640,gold:1480,moves:[
      attack("古龍の雷爪","front",1.25),attack("天雷の息吹","all",1.52),attack("紫電の尾撃","back",1.22),attack("轟雷の顎","one",1.45)
    ]},
    {name:"砂時計の傀儡",agility:50,weak:["lightning"],resist:["physical"],sprite:38,hp:960,attack:96,xp:260,gold:536,moves:[
      attack("歯車の鉄拳","one",1.35),attack("刻針の連撃","front",.8,2)
    ]},
    {name:"時喰いの蛾",agility:64,weak:["fire"],resist:["light"],sprite:39,hp:920,attack:94,xp:250,gold:510,moves:[
      attack("時砂の鱗粉","all",.96),attack("刻蝕みの羽","back",1.18)
    ]},
    {name:"黄金の蠍兵",agility:60,weak:["ice"],resist:["physical"],sprite:40,hp:1020,attack:100,xp:280,gold:584,moves:[
      attack("黄金針","one",1.46),attack("双鋏裁ち","front",.82,2)
    ]},
    {name:"砂嵐の亡霊",agility:56,weak:["light"],resist:["ice","fire"],sprite:41,hp:1080,attack:102,xp:295,gold:620,moves:[
      attack("流砂の呪い","back",1.2),attack("黄砂の大嵐","all",1.02)
    ]},
    {name:"永劫の刻番",agility:61,weak:["lightning","light"],resist:["ice"],sprite:42,hp:6900,attack:92,xp:840,gold:1920,moves:[
      attack("時針の断罪","one",1.42),attack("逆行の砂嵐","all",1.55),attack("永劫の歯車","front",1.28),attack("刻止めの杖","back",1.24)
    ]},
    {name:"虚無の剣士",agility:64,weak:["light"],resist:["physical"],sprite:43,hp:1220,attack:115,xp:335,gold:690,moves:[
      attack("虚空斬","one",1.38),attack("無明二連","front",.85,2)
    ]},
    {name:"深淵の魔眼",agility:70,weak:["light","lightning"],resist:["ice"],sprite:44,hp:1160,attack:112,xp:320,gold:660,moves:[
      attack("虚無の視線","back",1.24),attack("星砕きの光線","all",1.04)
    ]},
    {name:"終末の猟犬",agility:72,weak:["ice","light"],resist:["fire"],sprite:45,hp:1290,attack:118,xp:355,gold:740,moves:[
      attack("終末の連牙","one",.88,2),attack("紅蓮の哮り","front",1.35)
    ]},
    {name:"紅蓮の死神",agility:66,weak:["light"],resist:["fire","ice"],sprite:46,hp:1380,attack:122,xp:380,gold:800,moves:[
      attack("魂刈りの大鎌","one",1.48),attack("紅蓮の葬列","all",1.08)
    ]},
    {name:"虚無の覇王",agility:70,weak:["light"],resist:["fire","ice","lightning"],sprite:47,hp:8500,attack:110,xp:1200,gold:2800,moves:[
      attack("虚無の大剣","one",1.45),attack("終焉の紅蓮","all",1.6),attack("星雲の断罪","front",1.32),attack("深淵の奔流","back",1.28)
    ]},
    {name:"漆黒のドラゴン",agility:78,weak:["light"],resist:["fire","ice","lightning"],sprite:48,hp:30000,attack:128,xp:3200,gold:5000,moves:[
      attack("漆黒の爪撃","front",1.38),attack("終末の黒炎","all",1.65),attack("虚空の尾撃","back",1.32),attack("竜王の噛み砕き","one",1.55)
    ]}
  ];
  const baseCount=11;
  const cycleNames=["","深淵","星界","神域","創世","永劫","無限","虚空","極限","終極"];
  for(let d=12;d<=100;d++){
    const src=d===100?11:((d-1)%baseCount)+1;
    const cycle=Math.min(cycleNames.length-1,Math.floor((d-1)/baseCount));
    const base=floors[src];
    const prefix=d===100?"百層の":cycleNames[cycle]+"・";
    floors[d]={
      ...base,
      templateFloor:src,
      name:prefix+base.name,
      goal:d===100?"百層の漆黒のドラゴンを討つ":base.goal,
      reward:d===100?"創世の竜冠":prefix+base.reward,
      victory:d===100
        ?"百層の漆黒のドラゴンが崩れ落ちた！　創世の竜冠を手に入れた。再び竜座へ戻れば何度でも挑める。"
        :base.gate+"の守護者を撃破した。さらに深い地下"+(d+1)+"階への階段が現れた。"
    };
  }
  const depths=Object.keys(floors).map(Number),deepest=depths.at(-1);
  const bossTypes=new Set(depths.map(n=>floors[n].boss));
  const previousHP=[86,102,248,146,292,172,398,132,192,248,218,550,305,276,715,350,400,920];
  return {key,floors,foes,depths,deepest,baseCount,bossTypes,previousHP};
})();
