export const ACCESSORY_SHOP = [
  { id:'pearly-smile', slot:'mouth', title:'Pearly Smile', hint:'A tiny row of happy teeth.', price:220, icon:'mouth' },
  { id:'star-lashes', slot:'eyes', title:'Star Lashes', hint:'Soft lashes for a sweeter look.', price:25, icon:'lashes' },
  { id:'round-glasses', slot:'face', title:'Round Glasses', hint:'Studious frames for Jelly.', price:320, icon:'glasses' },
  { id:'cozy-beanie', slot:'head', title:'Cozy Beanie', hint:'A warm knitted hat.', price:380, icon:'beanie' }
];

export function availableGems(earned,closet){
  const unlocked=closet?.unlocked||[];
  const spent=ACCESSORY_SHOP.filter(item=>unlocked.includes(item.id)).reduce((sum,item)=>sum+item.price,0);
  return Math.max(0,earned-spent);
}
export function purchaseAccessory(closet,id,earned){
  const item=ACCESSORY_SHOP.find(item=>item.id===id);
  if(!item||(closet.unlocked||[]).includes(id)||availableGems(earned,closet)<item.price)return closet;
  return {...closet,unlocked:[...(closet.unlocked||[]),id]};
}
