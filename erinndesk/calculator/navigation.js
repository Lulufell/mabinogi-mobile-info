/* The public site owns navigation; calculator modules own only their content. */
(()=>{
 let cleanup=null;
 function render(){
  cleanup?.();cleanup=null;
  const gem=location.hash==='#gems';
  document.querySelectorAll('[data-calculator]').forEach(a=>{const selected=(a.dataset.calculator==='gems')===gem;a.classList.toggle('selected',selected);if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title='Erinn Desk · '+(gem?'보석 태그 계산기':'장비 제작비 계산기');
  if(gem){const root=document.createElement('section');root.className='desk-calculator';document.querySelector('#view').replaceChildren(root);cleanup=ErinnNativeGem.mount(root)}
  else renderMarketCosts();
 }
 window.addEventListener('hashchange',render);
 render();
})();
