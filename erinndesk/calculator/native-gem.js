/* App-owned gem screen; parsing and recommendation remain in the pure engine. */
(() => {
  'use strict';
  window.ErinnNativeGem = {mount(root) {
    const G = ErinnGem, key = 'erinn-web-gem-v1', events = new AbortController();
    let worker = null, result = null, alive = true;
    const state = {text:'', priorities:['','','']};
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      if (typeof saved.text === 'string') state.text = saved.text;
      if (Array.isArray(saved.priorities)) state.priorities = [0,1,2].map(i => String(saved.priorities[i] || ''));
    } catch {}
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const q = s => root.querySelector(s);
    const notice = s => { q('[data-gem-notice]').textContent = s; };
    const save = () => { try { localStorage.setItem(key, JSON.stringify(state)); } catch { notice('저장 공간을 사용할 수 없습니다.'); } };
    const table = (headers, rows) => `<div class="dc-table-wrap"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    function stop() { worker?.terminate(); worker = null; }
    function render() {
      root.innerHTML = `<div class="page-head"><div><h1>보석 태그 계산기</h1><p class="dc-muted">태그를 묶어 보고, 원하는 조합에 맞는 교환을 찾으세요.</p></div></div>
        <section class="dc-panel"><div class="dc-actions"><button data-gem="sample">예시 입력</button><button data-gem="clear">초기화</button></div>
        <label class="dc-field">태그와 개수<textarea data-gem-text rows="7" placeholder="원연방 2&#10;연원방 3">${esc(state.text)}</textarea></label>
        <p class="dc-muted">한 줄에 태그와 개수를 입력하세요. 강·연·원·이·생·소·보·방을 사용합니다.</p>
        <div class="dc-actions"><button class="primary" data-gem="analyze">분석하기</button></div><p class="dc-notice" data-gem-notice role="status"></p></section>
        <div data-gem-result></div><section class="dc-panel"><h2>태그 교환 추천</h2><p class="dc-muted">높은 순위부터 조합 수를 최대화합니다. 같은 순위의 조합은 쉼표로 구분하세요.</p>
        <div class="dc-fields">${state.priorities.map((p,i)=>`<label class="dc-field">${i+1}순위<input data-gem-priority="${i}" value="${esc(p)}" placeholder="예: 원연방"></label>`).join('')}</div>
        <button data-gem="recommend">교환 추천하기</button><div data-gem-recommendation></div></section>`;
    }
    function show() {
      q('[data-gem-result]').innerHTML = `<section class="dc-summary"><article><span>총 보석</span><strong>${result.total.toLocaleString()}</strong></article><article><span>태그 조합</span><strong>${result.groups.length}</strong></article><article><span>입력 행</span><strong>${result.inputRows}</strong></article></section>
        <section class="dc-panel"><h2>보유 태그</h2><div class="dc-counts">${G.TAGS.map(t=>`<span>${esc(t.name)} <b>${result.tagCounts.get(t.short)||0}</b></span>`).join('')}</div>${table(['태그 조합','개수','입력 형태'],result.groups.map(g=>[g.canonical,g.count,G.formatForms(g.forms)]))}</section>`;
    }
    function analyze() {
      stop(); q('[data-gem="recommend"]').disabled = false;
      result = G.analyzeText(state.text); show(); q('[data-gem-recommendation]').replaceChildren();
      notice('분석을 완료했습니다.'); save();
    }
    function showRecommendation(r) {
      q('[data-gem-recommendation]').innerHTML = `<div class="dc-swap-guide"><h3>이 순서로 교환하세요</h3>
        ${r.steps.length ? `<p class="dc-muted">각 단계의 두 태그를 서로 교환하세요. 앞 단계의 교환을 마친 뒤 다음 단계로 진행합니다.</p><ol class="dc-swap-steps">${r.steps.map((s,i)=>`<li><span class="dc-step-number">${i+1}</span><div><small>${i+1}단계</small><strong>${esc(s.fromName)} <span aria-label="서로 교환">↔</span> ${esc(s.toName)}</strong></div></li>`).join('')}</ol>` : '<p class="dc-muted">교환하지 않아도 현재 조합이 우선순위에 가장 적합합니다.</p>'}</div>
        <h3>목표 조합 변화</h3>${table(['순위','목표 조합','현재','교환 후','증감'],r.rows.map(v=>[v.rank,v.comboName,v.before,v.after,(v.after-v.before>0?'+':'')+(v.after-v.before)]))}
        <h3>보유 보석 전후 비교</h3><p class="dc-muted">입력 순서가 다른 동일 태그 조합은 묶어서 표시합니다. 보석 수량은 유지됩니다.</p>
        <div class="dc-gem-before-after" data-gem-transitions><div class="dc-gem-ba-head"><span>Before · 교환 전</span><span></span><span>After · 모든 교환 후</span><span>수량</span></div>
        ${r.transitions.map(t=>`<div class="dc-gem-ba-row ${t.before===t.after?'dc-gem-unchanged':''}"><span>${esc(G.formatCombo(t.before))}</span><span aria-hidden="true">→</span><span>${esc(G.formatCombo(t.after))}${t.before===t.after?'<small>변화 없음</small>':''}</span><b>${t.count.toLocaleString()}개</b></div>`).join('')}</div>`;
    }
    function recommend() {
      analyze(); const priorities = G.priorities(state.priorities), current = result;
      worker = new Worker('./gem-worker.js?v=gem1');
      q('[data-gem="recommend"]').disabled = true; notice('교환 조합을 분석하고 있습니다.');
      worker.onmessage = ({data}) => {
        if (!alive || result !== current) return;
        q('[data-gem="recommend"]').disabled = false; stop();
        if (data.error) { notice(data.error); return; }
        result.recommendation = data.result; showRecommendation(data.result); notice('교환 추천을 완료했습니다.');
      };
      worker.onerror = () => {
        if (!alive) return;
        notice('교환 분석을 실행하지 못했습니다. 다시 시도하세요.'); q('[data-gem="recommend"]').disabled = false; stop();
      };
      worker.postMessage({groups:result.groups, priorities, id:1});
    }
    root.addEventListener('input', e => {
      if (!e.target.matches('[data-gem-text],[data-gem-priority]')) return;
      if (e.target.matches('[data-gem-text]')) {
        state.text = e.target.value; result = null; q('[data-gem-result]').replaceChildren();
      } else state.priorities[+e.target.dataset.gemPriority] = e.target.value;
      stop(); q('[data-gem="recommend"]').disabled = false; q('[data-gem-recommendation]').replaceChildren(); notice(''); save();
    }, {signal:events.signal});
    root.addEventListener('click', e => {
      const action = e.target.closest('[data-gem]')?.dataset.gem;
      try {
        if (action === 'sample' || action === 'clear') {
          stop(); result = null; state.text = action === 'sample' ? '원연방 2\n연원방 3\n강이생 4\n소보방 1' : '';
          if (action === 'clear') state.priorities = ['','',''];
          render(); save();
        } else if (action === 'analyze') analyze();
        else if (action === 'recommend') recommend();
      } catch (error) { notice(error.message); }
    }, {signal:events.signal});
    render(); return () => { alive = false; events.abort(); stop(); };
  }};
})();
