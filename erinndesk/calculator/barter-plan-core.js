/* Pure one-level barter preparation math; no storage, DOM, prices or game calls. */
(function(root){
 const MAX_EXCHANGES=9999;
 const positive=n=>Number.isSafeInteger(n)&&n>0;
 function characters(value){const n=Number(value);return Number.isFinite(n)?Math.max(1,Math.min(6,Math.floor(n))):1}
 function maxCount(r,characterCount=1){return ['Character','Account'].includes(r.buy_limit_scope)&&positive(r.buy_limit_count)?Math.min(MAX_EXCHANGES,r.buy_limit_count*(r.buy_limit_scope==='Character'?characters(characterCount):1)):MAX_EXCHANGES}
 function count(r,value,characterCount=1){const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(maxCount(r,characterCount),Math.floor(n))):0}
 function add(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error('계산 가능한 수량을 초과했습니다.');return n}
 function multiply(a,b){const n=a*b;if(!Number.isSafeInteger(n))throw Error('계산 가능한 수량을 초과했습니다.');return n}
 const key=i=>String(i.item_key??i.item_id??i.key??('name:'+i.name));
 function calculate(rows,counts,{characters:characterCount=1}={}){
  const groups=new Map(),exchanges=[];
  for(const r of rows){const n=count(r,counts[r.id]??0,characterCount);if(!n)continue;if(!positive(r.cost_quantity))throw Error('교환 재료 수량을 확인하세요.');const k=key(r.currency);let g=groups.get(k);if(!g){g={key:k,name:r.currency.name,quantity:0,recipes:new Map()};groups.set(k,g)}g.quantity=add(g.quantity,multiply(r.cost_quantity,n));for(const recipe of r.cost_crafting_recipes||[])g.recipes.set(JSON.stringify(recipe),recipe);exchanges.push({row:r,count:n})}
  const crafts=[],direct=[],totals=new Map();let craftCount=0;
  for(const g of groups.values()){
   const recipe=g.recipes.size===1?[...g.recipes.values()][0]:null;
   const usable=recipe&&positive(recipe.output_quantity)&&Array.isArray(recipe.ingredients)&&recipe.ingredients.length&&recipe.ingredients.every(i=>i.name&&positive(i.quantity))&&!(recipe.special_ingredients?.length);
   if(!usable){direct.push({key:g.key,name:g.name,quantity:g.quantity,reason:g.recipes.size>1?'제작법 선택 필요':recipe?'제작 정보 확인 필요':'제작법 미연결'});continue}
   const runs=Math.ceil(g.quantity/recipe.output_quantity),produced=multiply(runs,recipe.output_quantity),ingredients=recipe.ingredients.map(i=>({...i,key:key(i),quantity:multiply(i.quantity,runs)}));
   for(const i of ingredients){const old=totals.get(i.key);if(old)old.quantity=add(old.quantity,i.quantity);else totals.set(i.key,{...i})}
   crafts.push({key:g.key,name:g.name,quantity:g.quantity,recipe,runs,produced,surplus:produced-g.quantity,ingredients});craftCount=add(craftCount,runs);
  }
  return {exchanges,crafts,direct,totals:[...totals.values()],craftCount};
 }
 const api={calculate,count,maxCount,characters,MAX_EXCHANGES};if(typeof module==='object'&&module.exports)module.exports=api;else root.ErinnBarterPlan=api;
})(globalThis);
