/* Each tool owns its content; navigation owns active menu and cleanup. */
(()=>{
 let cleanup=null;
 function render(){
  cleanup?.();cleanup=null;
  const tool=location.hash==='#resistance'?'resistance':location.hash==='#gems'?'gems':location.hash==='#barter'?'barter':'equipment';
  document.querySelectorAll('[data-calculator]').forEach(a=>{const selected=a.dataset.calculator===tool;a.classList.toggle('selected',selected);if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title='Erinn Desk · '+({resistance:'마도저항 계산기',gems:'보석 태그 계산기',barter:'물물교환',equipment:'마도 장비 제작비'}[tool]);
  if(tool==='gems'){const root=document.createElement('section');root.className='desk-calculator';document.querySelector('#view').replaceChildren(root);cleanup=ErinnNativeGem.mount(root)}
  else if(tool==='resistance')cleanup=renderResistance();
  else if(tool==='barter')renderBarter();
  else renderMarketCosts();
 }
 window.addEventListener('hashchange',render);
 render();
})();
