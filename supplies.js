"use strict";
const Supplies = (() => {
  const items={
    ration:{id:"ration",name:"携帯食",depth:1,price:15,icon:"ration",color:"gold",detail:"野営で生きている仲間のHPとMPを50%回復"}
  };
  const pools={};
  function medicine(id,name,depth,stat,amount,price) {
    items[id]={id,name,depth,stat,amount,price,icon:"potion",color:stat==="hp"?"red":"blue",detail:"仲間ひとりの"+stat.toUpperCase()+"を"+amount+"回復"};
  }
  const potions=[
    ["potion","回復薬",24,18],["finePotion","上等回復薬",48,36],["strongPotion","濃縮回復薬",72,58],
    ["greatPotion","特効回復薬",100,82],["groveElixir","霊樹の霊薬",140,118],["dawnElixir","黎明の秘薬",200,168],
    ["frostElixir","白霜の霊薬",280,235],["stormElixir","雷光の秘薬",380,320],["chronoElixir","時砂の霊薬",500,420],["voidElixir","暁光の神薬",680,560],["dragonElixir","竜血の神薬",950,760]
  ];
  const ethers=[
    ["ether","魔力の雫",12,25],["fineEther","魔力の清水",18,40],["strongEther","青晶の魔水",26,59],
    ["greatEther","魔力の霊水",36,81],["starEther","星露の霊水",48,110],["primalEther","始原の霊水",64,148],
    ["frostEther","氷晶の霊水",84,205],["stormEther","紫電の霊水",108,280],["chronoEther","時露の霊水",136,370],["voidEther","星核の霊水",172,490],["dragonEther","漆黒の霊水",220,660]
  ];
  const deepPotions=[
    ["abyssElixir","深淵の神薬",1400,1100],["astralElixir","星界の神薬",2200,1650],
    ["divineElixir","神域の秘薬",3400,2400],["genesisElixir","創世の秘薬",5000,3400],["ultimateElixir","究極の神薬",7500,4800]
  ];
  const deepEthers=[
    ["abyssEther","深淵の霊水",320,950],["astralEther","星界の霊水",480,1450],
    ["divineEther","神域の霊水",720,2100],["genesisEther","創世の霊水",1050,3000],["ultimateEther","究極の神水",1500,4200]
  ];
  for(let k=0;k<deepPotions.length;k++){
    const d=12+k*18;
    medicine(deepPotions[k][0],deepPotions[k][1],d,"hp",deepPotions[k][2],deepPotions[k][3]);
    medicine(deepEthers[k][0],deepEthers[k][1],d,"mp",deepEthers[k][2],deepEthers[k][3]);
  }
  for(const depth of Dungeon.depths){
    if(depth<=potions.length){
      const [hp,mp]=[potions[depth-1],ethers[depth-1]];
      medicine(hp[0],hp[1],depth,"hp",hp[2],hp[3]);
      medicine(mp[0],mp[1],depth,"mp",mp[2],mp[3]);
      pools[depth]=[hp[0],mp[0],"ration"];
    }else{
      const tier=Math.min(deepPotions.length-1,Math.floor((depth-12)/18));
      pools[depth]=[deepPotions[tier][0],deepEthers[tier][0],"ration"];
    }
  }
  const count=(s,id)=>s.pack[id]??0;
  const add=(s,id,n=1)=>{s.pack[id]=count(s,id)+n};
  const isMedicine=id=>Object.hasOwn(items,id)&&Boolean(items[id].stat);
  function valid(pack) {
    return pack&&typeof pack==="object"&&!Array.isArray(pack)&&["potion","ether","ration"].every(id=>Object.hasOwn(pack,id))&&
      Object.entries(pack).every(([id,n])=>Object.hasOwn(items,id)&&Number.isSafeInteger(n)&&n>=0);
  }
  return {items,pools,count,add,isMedicine,valid};
})();
