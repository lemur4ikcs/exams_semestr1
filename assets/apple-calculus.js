/* Compact split-view focus: switch reading context with its real controls and
   restore the selected row on return. Do not copy/mutate the student's data. */
(() => {
 'use strict';
 const compact=matchMedia('(max-width:959px)'), list=document.querySelector('#ticketList'),
 back=document.querySelector('#mobileBackBtn'),article=document.querySelector('#theoryArticle');
 if(!list||!back||!article)return;
 const focusHeading=()=>requestAnimationFrame(()=>{
   const h=article.querySelector('h1');if(!h||!compact.matches)return;
   h.setAttribute('tabindex','-1');h.focus({preventScroll:true});
 });
 list.addEventListener('click',e=>{if(e.target.closest('[data-ticket-id]')&&compact.matches)focusHeading()});
 back.addEventListener('click',()=>requestAnimationFrame(()=>{
   if(!compact.matches)return;
   const el=list.querySelector('[aria-current=true]')||document.getElementById('searchInput');
   if(el)el.focus({preventScroll:true});
 }));
})();
