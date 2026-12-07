/* Static web barter Wiki. Favorites stay in this browser; no app APIs. */
(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s??'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
 let data=null,loading=null,favorites=new Set(),error='',query='',selected=null,candidates=[],type='item',cycle='all',busy=false;
 const active=()=>location.hash==='#barter';
 const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 7 5 5-5 5m7-10 5 5-5 5"/></svg>';
 const labels={region:'지역',npc:'NPC·상점',item:'아이템'};
 const cycles={Daily:'일일',Weekly:'주간'};
 const byCycle=rows=>rows.filter(r=>cycle==='all'||r.restock_cycle===cycle);
 function limit(r){const scope={Character:'캐릭터당',Account:'서버당'}[r.buy_limit_scope];return r.buy_limit_scope==='None'?'한도 설정 없음':scope&&Number.isSafeInteger(r.buy_limit_count)&&r.buy_limit_count>0?scope+' '+r.buy_limit_count+'회':'한도 정보 없음'}
 function periodControls(){return `<div class="bw-periods" role="group" aria-label="교환 갱신 주기">${Object.entries({all:'전체',...cycles}).map(([value,label])=>`<button data-bw-cycle="${value}" aria-pressed="${cycle===value}" class="${cycle===value?'selected':''}">${label}</button>`).join('')}</div>`}

 function icon(id){const name=data.icons[String(id)];return name?`<img src="./barter-icons/${encodeURIComponent(name)}" alt="" loading="lazy">`:'<span class="bw-noicon" aria-hidden="true">◇</span>'}
 function item(id,name,count){return `<span class="bw-item">${icon(id)}<span>${esc(name||'이름 미확인')}${count===undefined?'':` <b>×${esc(count)}</b>`}</span></span>`}
 function row(r){const saved=favorites.has(r.id);return `<div class="bw-row"><button class="bw-star" data-bw-star="${esc(r.id)}" aria-label="${esc(r.item_name)} ${saved?'즐겨찾기 해제':'즐겨찾기 추가'}" aria-pressed="${saved}" ${busy?'disabled':''}>${saved?'★':'☆'}</button>${item(r.currency.item_key??r.currency.item_id,r.currency.name,r.cost_quantity)}<span class="bw-arrow">${arrow}</span>${item(r.item_key??r.item_id,r.item_name,r.quantity)}<span class="bw-limit ${r.buy_limit_scope==='Account'?'server':''}">${esc(limit(r))}</span></div>`}
 function cards(rows){const groups=new Map();for(const r of rows){const key=[r.region,r.npc_id,r.shop_id,r.tab_id].join(':');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}return [...groups.values()].map(rs=>`<article class="bw-card"><header><div class="bw-shop-title"><strong>${esc(rs[0].shop)}</strong><span class="bw-cycle ${rs[0].restock_cycle==='Weekly'?'weekly':''}">${esc(cycles[rs[0].restock_cycle]||'갱신 주기 미확인')}</span></div><small>${esc(rs[0].region)} · ${esc(rs[0].npc_name)}</small></header><div class="bw-cols"><span>물물교환 재료</span><span>물물교환 보상</span><span>교환 한도</span></div>${rs.map(row).join('')}</article>`).join('')}
 function listCandidates(){const all=new Map();const add=(kind,id,name,r)=>{const key=kind+':'+id;if(!all.has(key))all.set(key,{kind,id:String(id),name,rows:[],shops:new Set()});const c=all.get(key);if(!c.rows.some(x=>x.id===r.id))c.rows.push(r);c.shops.add(r.shop)};for(const r of data.rows){add('region',r.region,r.region,r);add('npc',r.npc_id,r.npc_name,r);for(const [id,name]of [[r.item_key??r.item_id,r.item_name],[r.currency.item_key??r.currency.item_id,r.currency.name]])if(id!=null&&name)add('item',id,name,r)}return [...all.values()]}
 function search(value){query=value.trim();selected=null;candidates=[];error='';if(!query){render();return}const q=norm(query);if(q==='전체'){selected={kind:'all',name:'전체',rows:data.rows};render();return}const all=listCandidates();const exact=c=>norm(c.name)===q||(c.kind==='npc'&&[...c.shops].some(s=>norm(s)===q));candidates=all.filter(c=>norm(c.name).includes(q)||(c.kind==='npc'&&[...c.shops].some(s=>norm(s).includes(q)))).sort((a,b)=>Number(exact(b))-Number(exact(a)));if(candidates.length===1)selected=candidates[0];else type=['region','npc','item'].find(t=>candidates.some(c=>c.kind===t))||'item';render()}
 function results(){if(!query){const rows=byCycle(data.rows.filter(r=>favorites.has(r.id)));return `<div class="bw-heading"><h2>즐겨찾기 <em>${rows.length}</em></h2>${periodControls()}</div>${rows.length?cards(rows):`<div class="bw-empty">${favorites.size?'선택한 주기에 해당하는 즐겨찾기가 없습니다.':'등록된 즐겨찾기가 없습니다.<br>지역·NPC·아이템을 검색하고 ☆를 눌러 교환 항목을 저장하세요.'}</div>`}`}
 if(!selected){if(!candidates.length)return '<div class="bw-empty">검색 결과가 없습니다. 지역·NPC·아이템 이름을 확인해 주세요.</div>';return `<div class="bw-heading"><h2>어떤 대상을 찾으시나요?</h2></div><p class="bw-hint">검색 대상을 선택하면 해당 교환 목록을 보여드립니다.</p><div class="bw-tabs">${Object.entries(labels).map(([t,l])=>`<button data-bw-type="${t}" class="${t===type?'selected':''}" ${candidates.some(c=>c.kind===t)?'':'disabled'}>${l} <small>${candidates.filter(c=>c.kind===t).length}</small></button>`).join('')}</div><div class="bw-candidates">${candidates.map((c,i)=>c.kind===type?`<button data-bw-candidate="${i}">${c.kind==='item'?item(c.id,c.name):`<span>${esc(c.name)}</span>`}<small>${c.rows.length}개 교환</small><span aria-hidden="true">›</span></button>`:'').join('')}</div>`}
 const c={...selected,rows:byCycle(selected.rows)};let html=`<div class="bw-result-meta"><span>${c.kind==='all'?'전체 목록':labels[c.kind]}</span><strong>${esc(c.name)}</strong>${c.kind==='all'?`<small>${c.rows.length}개 교환</small>`:'<button data-bw-back>검색 대상 변경</button>'}</div>${periodControls()}`;
 if(c.kind==='item'){for(const [title,rows]of [['재료로 검색',c.rows.filter(r=>String(r.currency.item_key??r.currency.item_id)===c.id)],['보상으로 검색',c.rows.filter(r=>String(r.item_key??r.item_id)===c.id)]])html+=`<div class="bw-heading"><h2>${title} <em>${rows.length}</em></h2></div>${rows.length?cards(rows):'<p class="bw-hint">해당하는 교환이 없습니다.</p>'}`}
 else{if(!c.rows.length)html+='<p class="bw-empty">선택한 주기에 해당하는 교환이 없습니다.</p>';const regions=[...new Set(c.rows.map(r=>r.region))];for(const region of regions)html+=`<div class="bw-heading"><h2>${esc(region)}</h2></div>${cards(c.rows.filter(r=>r.region===region))}`}
 return html}
 function render(){if(!active())return;document.querySelector('#view').innerHTML=`<section id="barterWiki"><div class="page-head"><div><h1>물물교환</h1><p class="muted">지역, NPC 또는 아이템 이름으로 교환 정보를 찾아보세요. “전체”를 검색하면 모든 교환 목록을 볼 수 있습니다. 즐겨찾기는 이 브라우저에 저장됩니다.</p></div></div><form class="bw-search"><input aria-label="물물교환 검색" placeholder="지역 · NPC · 아이템 검색" value="${esc(query)}" maxlength="100"><button type="button" data-bw-clear aria-label="검색 초기화">×</button><button class="primary" ${data?'':'disabled'}>검색</button></form><p class="bw-error" role="status">${esc(error)}</p>${data?results():error?'':'<p>교환 정보를 불러오고 있습니다.</p>'}<p class="bw-footnote">판매 기간·해금 조건에 따라 게임 내 교환 목록이 달라질 수 있습니다.<br>지역은 확인된 정보를 반영했으며, 공용 상점은 사냥터/던전으로 표시됩니다.</p></section>`}
 const storageKey='erinn-web-barter-v1-favorites';
 function readFavorites(catalog){
  let stored=[];
  try{stored=JSON.parse(localStorage.getItem(storageKey))??[]}catch{error='브라우저 저장 공간을 읽지 못했습니다. 즐겨찾기는 저장되지 않을 수 있습니다.'}
  if(!Array.isArray(stored))stored=[];
  const valid=new Set(catalog.rows.map(r=>r.id)),aliases=catalog.favoriteAliases||{};
  return [...new Set(stored.filter(i=>typeof i==='string').map(i=>aliases[i]||i).filter(i=>valid.has(i)))];
 }
 function toggleFavorite(id){
  const current=readFavorites(data),next=current.includes(id)?current.filter(i=>i!==id):[...current,id];
  localStorage.setItem(storageKey,JSON.stringify(next));
  return {ids:next};
 }
 window.addEventListener('storage',e=>{if((e.key===storageKey||e.key===null)&&data){favorites=new Set(readFavorites(data));render()}});
 async function load(){if(loading)return loading;loading=(async()=>{try{const response=await fetch('./barter-data.json',{cache:'no-cache'});if(!response.ok)throw Error('교환 데이터를 읽지 못했습니다.');const loaded=await response.json();if(!Array.isArray(loaded.rows))throw Error('교환 데이터 형식을 확인하세요.');data=loaded;error='';favorites=new Set(readFavorites(data))}catch(e){error='불러오지 못했습니다. 메뉴를 다시 열어 주세요. '+e.message}finally{loading=null;render()}})();return loading}
 window.renderBarter=()=>{cycle='all';query='';selected=null;candidates=[];render();load()};
 document.addEventListener('submit',e=>{if(!e.target.matches('.bw-search'))return;e.preventDefault();if(data)search(e.target.querySelector('input').value)});
 document.addEventListener('click',async e=>{const root=e.target.closest('#barterWiki');if(!root)return;const b=e.target.closest('button');if(!b)return;
 if(b.dataset.bwCycle&&['all','Daily','Weekly'].includes(b.dataset.bwCycle)){cycle=b.dataset.bwCycle;return render()}
 if(b.hasAttribute('data-bw-clear'))return search('');
 if(b.dataset.bwType){type=b.dataset.bwType;return render()}
 if(b.dataset.bwCandidate!==undefined){selected=candidates[Number(b.dataset.bwCandidate)];return render()}
 if(b.hasAttribute('data-bw-back')){selected=null;return render()}
 if(b.dataset.bwStar&&!busy){busy=true;render();try{const prefs=toggleFavorite(b.dataset.bwStar);favorites=new Set(prefs.ids);error=''}catch(e){error='즐겨찾기를 저장하지 못했습니다. '+e.message}finally{busy=false;render()}}
 });
})();
