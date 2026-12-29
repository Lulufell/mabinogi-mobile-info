(()=>{
 const rules=[['잔영',140,28,420],['서리',280,18,550],['해연',420,14,700],['혹한',550,18,910]];
 // Every edge increases resistance, so one pass in ascending order suffices.
 function route(start,target,prices,weapon){
  const factor=weapon?2:1,limit=910*factor;
  if(![start,target].every(n=>Number.isInteger(n)&&n>=0&&n<=limit))throw Error('0~'+limit+' 사이 정수를 입력하세요.');
  const paths=[];
  paths[start]={cost:0,count:0};
  let best;
  for(let n=start;n<=limit;n++){
   const path=paths[n];if(!path)continue;
   if(n>=target){
    if(best===undefined||path.cost<paths[best].cost||path.cost===paths[best].cost&&path.count<paths[best].count)best=n;
    continue;
   }
   rules.forEach(([,first,step,cap],i)=>{
    const price=prices[i];
    if(!Number.isSafeInteger(price)||price<=0)return;
    const next=n<first*factor?first*factor:Math.min(n+step*factor,cap*factor);
    if(next<=n)return;
    const cost=path.cost+price,count=path.count+1,old=paths[next];
    if(!old||cost<old.cost||cost===old.cost&&count<old.count)paths[next]={cost,count,prev:n,i};
   });
  }
  if(best===undefined)return null;
  const steps=[];
  for(let n=best;n!==start;){
   const {prev,i}=paths[n],last=steps.at(-1);
   if(last?.i===i){last.from=prev;last.qty++}
   else steps.push({i,from:prev,to:n,qty:1,lastFrom:prev});
   n=prev;
  }
  return {cost:paths[best].cost,count:paths[best].count,end:best,steps:steps.reverse()};
 }
 // Compare only the last use in each group, keeping the preceding purchases fixed.
 function cheapest(start,target,prices,weapon=false){
  const path=route(start,target,prices,weapon);
  const factor=weapon?2:1,limit=910*factor;
  if(!path||path.end===limit)return path;
  for(const step of path.steps){
   const {i,lastFrom,to}=step;
   const gain=to-lastFrom;
   if(to!==rules[i][3]*factor||gain>=rules[i][2]*factor||!lastFrom)continue;
   const remaining=route(to,limit,prices,weapon);
   if(!remaining)continue;
   const alternative=route(lastFrom,limit,prices,weapon);
   const saving=prices[i]+remaining.cost-alternative.cost;
   if(saving>0)step.advice={limit,gain,saving,alternative};
  }
  return path;
 }
 if(typeof module!=='undefined'&&module.exports){module.exports=cheapest;return}
 const slots=['무기','투구','상의','하의','장갑','신발','목걸이','반지'];
 const jobs='전사 대검전사 검술사 기사 궁수 석궁사수 장궁병 마법사 화염술사 빙결술사 전격술사 힐러 사제 수도사 암흑술사 음유시인 댄서 악사 도적 격투가 듀얼블레이드'.split(' ');
 const storageKey='erinn-web-calculator-v1-resistance';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}')||{}}catch{}
 const values={};
 for(const key of slots){
  const pair=saved.values?.[key];
  if(Array.isArray(pair)&&pair.length===2&&pair.every(n=>n===null||Number.isInteger(n)&&n>=0&&n<=(key==='무기'?1820:910)))values[key]=pair;
 }
 let slot=slots.includes(saved.slot)?saved.slot:'투구',filter='',start,target,market={recipes:[],prices:[]},overrides={},serial=0;
 function restore(){
  [start,target]=(values[slot]||[0,null]).map(n=>n===null?'':String(n));
 }
 restore();
 function remember(){
  const pair=[start,target].map(v=>v===''?null:Number(v));
  if(!pair.every(n=>n===null||Number.isInteger(n)&&n>=0&&n<=(slot==='무기'?1820:910)))return;
  values[slot]=pair;
  try{localStorage.setItem(storageKey,JSON.stringify({slot,values}))}
  catch{document.querySelector('#mr-save-error').hidden=false}
 }
 const fmt=n=>n.toLocaleString('ko-KR'),clean=s=>s.replace(/ZZ$/,'');
 function classify(r){
  const name=clean(r.name),part=slots.slice(1,6).find(s=>name.endsWith(' '+s));
  if(part)return [part,r.armorType||(/전투복/.test(name)?'천옷':/가죽/.test(name)?'경갑':'중갑')];
  if(name.endsWith(' 링'))return ['반지',''];
  if(name.endsWith(' 네크리스'))return ['목걸이',''];
  return ['무기',r.job||window.marketDisplay.weaponJobs[name.slice(4)]];
 }
 function choices(){
  const quotes=new Map(market.prices.filter(p=>!p.is_sold_out&&p.total_count!==0&&p.min_price>0).map(p=>[p.name,p.min_price]));
  return rules.map(([series])=>market.recipes.filter(r=>{
   if(r.series!==series)return false;
   const [part,kind]=classify(r);
   return part===slot&&(!filter||filter===kind)
  }).map(r=>({name:r.name,price:quotes.get(r.name)})).sort((a,b)=>(a.price??Infinity)-(b.price??Infinity))[0]||{});
 }
 function growthHint({i,lastFrom,advice}){
  if(!advice)return '';
  const {limit,gain,saving,alternative}=advice;
  const routeText=alternative.steps.map(s=>rules[s.i][0]+' × '+s.qty).join(' → ');
  return `<aside class="mr-growth"><strong>장기 성장 시 감정 효율 안내</strong>
   <p>마지막 ${rules[i][0]} 1개의 마도저항 증가량은 +${gain}입니다.<br>최종 마도저항 ${fmt(limit)}까지 올릴 계획이라면 이 1개를 생략하고 ${rules[alternative.steps[0].i][0]}부터 사용하는 편이 유리합니다.</p>
   <div><span>추천 경로</span><span>${fmt(lastFrom)} → ${routeText}</span></div>
   <div><span>예상 절약 비용</span><span>${fmt(saving)} 데카</span></div></aside>`;
 }
 window.renderResistance=()=>{
  const id=++serial;
  document.querySelector('#view').innerHTML=`<section id="resist"><div class="page-head"><div><h1>마도저항 계산기</h1><p class="muted">목표 마도저항까지 가장 저렴한 감정 순서를 확인하세요.</p></div></div>
  <p class="hint chat-source"><strong>모비라이프 제공</strong> · 거래소 최저가를 기준으로 감정 비용을 비교합니다.<br><a href="https://open.mabimobi.life/docs" target="_blank" rel="noopener noreferrer">모비라이프 API 안내 ↗</a></p>
  <p class="mr-caution"><strong>구매 전 확인</strong> API 상태에 따라 표시된 시세가 최신이 아닐 수 있습니다. 구매 전 게임 내 거래소에서 실제 가격과 매물 수량을 꼭 확인하세요.</p>
  <div class="mr-panel"><div class="mr-slots">${slots.map(s=>`<button data-slot="${s}">${s}</button>`).join('')}</div>
  <div class="mr-fields"><label>사용할 장비<select id="mr-kind"></select></label><label>현재 마도저항<input type="number" min="0" id="mr-from" value="${start}"></label><label>목표 마도저항<input type="number" min="0" id="mr-to" placeholder="목표 수치 입력" value="${target}"></label></div><div id="mr-save-error" role="status" hidden>입력값을 저장하지 못했습니다.</div></div>
  <div class="mr-grid"><section class="mr-panel"><div class="mr-head mr-quote"><h3>장비 가격</h3><div class="quote-tools"><span class="quote-info"><span id="mr-time"></span><span id="mr-status" role="status"></span></span><button id="mr-fetch" disabled>조회 중…</button></div></div><div id="mr-prices"></div><div class="mr-head"><small>개당 가격을 직접 수정할 수 있어요.</small><button id="mr-reset">시세로 복원</button></div></section>
  <section class="mr-panel" id="mr-result" aria-live="polite"></section></div>
  <p class="mr-note">최저가 기준으로 수량 제한 없이 계산합니다. 매물이 없는 계열은 가격을 직접 입력하면 포함됩니다.<br>무기의 마도저항은 다른 부위의 2배입니다. 각 장비로는 해당 계열의 상한까지만 올릴 수 있습니다.</p></section>`;
  const root=document.querySelector('#resist'),q=s=>root.querySelector(s);
  let items,timer;
  function result(){
   const prices=items.map((item,i)=>i in overrides?Number(overrides[i]):item.price);
   const out=q('#mr-result'),message=t=>out.innerHTML='<h3>추천 감정 순서</h3><p class="muted">'+esc(t)+'</p>';
   if(!start||!target)return message('현재 수치와 목표를 입력하세요.');
   if(prices.some(p=>p!=null&&(!Number.isInteger(p)||p<0||p>999999999999)))return message('가격은 0~999,999,999,999 사이의 정수로 입력하세요.');
   let path;
   try{path=cheapest(+start,+target,prices,slot==='무기')}catch(e){return message(e.message)}
   if(!path)return message('입력된 가격으로 목표에 도달할 수 없습니다. 더 높은 상한의 장비 가격을 확인하세요.');
   if(!path.count)return message('이미 목표에 도달했습니다. 추가 비용은 0 데카입니다.');
   out.innerHTML=`<div class="mr-total"><div class="mr-head"><b>최소 예상 비용</b><span>총 ${path.count}개</span></div><strong>${fmt(path.cost)} <small>데카</small></strong><div class="mr-head"><span>${slot} · ${fmt(+start)} → ${fmt(path.end)}</span><b>+${fmt(path.end-start)}</b></div></div>
    <h3>추천 감정 순서</h3>${path.steps.map(({i,qty,from,to},idx)=>`<div class="mr-step"><b>${idx+1}</b><div>${rules[i][0]} × ${qty}<small>${fmt(from)} → ${fmt(to)}</small></div><span>${fmt(prices[i]*qty)} 데카</span></div>${growthHint(path.steps[idx])}`).join('')}
    ${prices.some(p=>!p)?'<small>가격이 있는 계열만 비교했습니다.</small>':''}`;
  }
  function rows(){
   items=choices();
   q('#mr-prices').innerHTML=items.map(({name,price},i)=>{
    const [series,first,inc,max]=rules[i],k=slot==='무기'?2:1,icon=window.marketIcons?.[name];
    return `<label class="mr-price">${icon?`<img src="${esc(icon)}" alt="">`:'<span>◇</span>'}<span>${series}<small>${name?esc(clean(name).slice(4)):slot} · 최대 ${max*k}</small></span><input type="number" min="0" data-price="${i}" placeholder="가격 없음" aria-label="${series} 단가" class="${i in overrides?'edited':''}" value="${esc(overrides[i]??price??'')}"></label>`;
   }).join('');
   result();
  }
  function setup(){
   q('#mr-from').value=start;q('#mr-to').value=target;
   root.querySelectorAll('[data-slot]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.slot===slot));
   const kinds=slot==='무기'?jobs:slots.slice(1,6).includes(slot)?['중갑','경갑','천옷']:[];
   q('#mr-kind').innerHTML='<option value="">'+(kinds.length?'전체 최저가':slot)+'</option>'+kinds.map(s=>'<option>'+s+'</option>').join('');
   q('#mr-kind').value=filter;q('#mr-kind').disabled=!kinds.length;
   rows();
  }
  let loading=false;
  function quote(){
   window.showMarketQuote(market,q('#mr-time'),q('#mr-status'),q('#mr-fetch'));
   if(loading)q('#mr-fetch').disabled=true;
  }
  async function fetchMarket(){
   if(serial!==id||!root.isConnected)return;
   clearTimeout(timer);
   loading=true; q('#mr-fetch').disabled=true;
   try{
    const next=await window.bridgeFetch('/market');
    if(serial!==id||!root.isConnected)return;
    market=next;
    quote();
    timer=setTimeout(fetchMarket,Math.max(10000,next.nextRefresh*1000-Date.now()+500));
    rows();
   }catch(e){market={...market,error:e.message};timer=setTimeout(fetchMarket,30000)}
   finally{loading=false;quote()}
  }
  root.onclick=e=>{
   const s=e.target.dataset.slot;
   if(s&&s!==slot){slot=s;filter='';overrides={};restore();remember();setup()}
  };
  q('#mr-kind').onchange=e=>{filter=e.target.value;overrides={};rows()};
  q('#mr-fetch').onclick=()=>fetchMarket();
  q('#mr-reset').onclick=()=>{overrides={};rows()};
  root.oninput=({target:el})=>{
   if(el.id==='mr-from')start=el.value;
   if(el.id==='mr-to')target=el.value;
   if(el.id==='mr-from'||el.id==='mr-to')remember();
   if(el.dataset.price!=null){overrides[el.dataset.price]=el.value;el.classList.add('edited')}
   result();
  };
  setup();fetchMarket();
  const clock=setInterval(quote,1000);
  return ()=>{serial++;clearTimeout(timer);clearInterval(clock)};
 };
})();
