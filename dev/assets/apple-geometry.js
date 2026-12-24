/* Add local wayfinding to the source-owned Geometry reader without touching its questions. */
(() => {
  const ready = () => {
    const $ = (s,p=document) => p.querySelector(s);
    const main = $('#mainContent'), sectionOutline=$('.section-outline'), nav=$('#outlineLinks'), bottom=$('.bottom-tabs');
    if(!main||!sectionOutline) return;
    let lastScreen='', lastControl=null;
    const sync = () => {
      const current = $('[data-view][aria-selected="true"]')?.dataset.view || 'theory';
      const key=current==='theory'?current+$('.q-header-num',main)?.textContent:current;
      const title=$('h1',main);
      if(lastScreen && lastScreen!==key) {window.scrollTo(0,0);$('#mainPanel').scrollTop=0;}
      lastScreen=key;
      const blocks=[...main.querySelectorAll(':scope > section.card-block')];
      const links=blocks.map((block,i)=>{
        const heading=$('.block-label',block);
        heading?.setAttribute('role','heading');heading?.setAttribute('aria-level','2');
        block.id='geo-section-'+(i+1);
        const btn=document.createElement('button');btn.type='button';btn.textContent=heading?.textContent || String(i+1);
        btn.addEventListener('click',()=>{block.setAttribute('tabindex','-1');block.focus({preventScroll:true});block.scrollIntoView({block:'start'});});
        return btn;
      });
      nav.replaceChildren(...links);sectionOutline.hidden=current!=='theory'||!links.length;
      $('#active-filter').textContent=$('.pill-btn[aria-pressed=true]')?.textContent||'';
      $('#index-progress-compact').textContent=$('#progressText').textContent.replace(' выучено','');
      if($('#markLearnedBtn')) {$('#markLearnedBtn').setAttribute('aria-pressed',String($('#markLearnedBtn').classList.contains('btn-emerald')));$('#markRepeatBtn').setAttribute('aria-pressed',String($('#markRepeatBtn').classList.contains('btn-amber')));}
      const flash=$('#flashcardBox');if(flash){const flipped=$('.flashcard-meta',flash).textContent.endsWith('Ответ');flash.dataset.flipped=flipped;flash.setAttribute('aria-pressed',String(flipped));}
      main.querySelectorAll('[data-tmode]').forEach(x=>x.setAttribute('role','tab'));
      document.querySelectorAll('.q-item').forEach(x=>{if(x.classList.contains('active'))x.setAttribute('aria-current','page');});
      if(lastControl&&!document.activeElement?.matches('button,input,select,summary')&&lastScreen===key){
        const replacement=lastControl==='quiz-option'?$('#quizNextBtn'):lastControl.startsWith('mode:')?main.querySelector('[data-tmode="'+lastControl.slice(5)+'"]'):document.getElementById(lastControl);
        replacement?.focus({preventScroll:true});
      }
      lastControl=null;
    };
    document.addEventListener('focusin',e=>{if(main.contains(e.target)){lastControl=e.target.dataset.opt!==undefined?'quiz-option':e.target.dataset.tmode?'mode:'+e.target.dataset.tmode:e.target.id||null;}else lastControl=null;});
    main.addEventListener('focusout',e=>{if(e.relatedTarget && !main.contains(e.relatedTarget))lastControl=null;});
    new MutationObserver(sync).observe(main,{childList:true});
    const filters=$('.index-filter');filters.addEventListener('click',e=>{const btn=e.target.closest('.pill-btn');if(btn){$('#active-filter').textContent=btn.textContent;filters.open=false;filters.querySelector('summary').focus();}});
    const background=()=>{bottom.inert=$('#drawerBackdrop').classList.contains('open');};
    new MutationObserver(background).observe($('#drawerBackdrop'),{attributes:true,attributeFilter:['class']});background();sync();
    // Buttons with tab semantics also accept arrow/home/end keys; keep normal native click behavior.
    document.addEventListener('keydown',e=>{const el=e.target.closest('[role=tab]'),group=el?.closest('[role=tablist]');if(!el||!group)return;const tabs=[...group.querySelectorAll('[role=tab]')];let i=tabs.indexOf(el);if(e.key==='ArrowRight')i=(i+1)%tabs.length;else if(e.key==='ArrowLeft')i=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();const next=tabs[i];next.focus();next.click();});
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
