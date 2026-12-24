/* Adapt the three native readers; all lesson markup, study actions and storage stay owned by the originals. */
(function () {
  'use strict';
  var root=document.documentElement;
  var bar=document.querySelector('.top-header,.topbar,.app-header');
  if (!bar) return;
  var grid=bar.querySelector(':scope > .header-inner') || bar;
  var ident=grid.querySelector(':scope > .header-left,:scope > .topbar-left,:scope > .brand');
  var nav=grid.querySelector(':scope > nav');
  var tools=grid.querySelector(':scope > .header-actions,:scope > #themeBtn');
  if (!ident || !nav || !tools) return;
  bar.classList.add('atlas-course-bar'); grid.classList.add('atlas-head-grid');
  ident.classList.add('atlas-course-identity'); nav.classList.add('atlas-mode-nav'); tools.classList.add('atlas-course-tools');
  root.dataset.atlasLayout='reader';
  var side=document.querySelector('.sidebar,.theory-sidebar');
  var sideTop=side && side.querySelector('.sidebar-head,.sidebar-controls');
  if (!sideTop) return;
  var label=document.createElement('div');
  label.className='reader-rail-heading';label.textContent='Билеты';
  if(root.dataset.atlasSubject==='physics') label.classList.add('reader-desktop-heading');
  sideTop.prepend(label);
  var trigger=document.querySelector('#openDrawerBtn,#btn-open-drawer');
  var backdrop=document.querySelector('#drawerBackdrop,#drawer-backdrop');
  if (!trigger || !backdrop) return;
  var geo=root.dataset.atlasSubject==='geometry';
  // Match each app's real breakpoint, including rotation through tablet widths.
  var media=window.matchMedia(geo?'(max-width:900px)':'(max-width:820px)');
  var closer=side.querySelector('#btn-close-drawer');
  if (!closer) {
    closer=document.createElement('button');closer.type='button';closer.className='reader-close';
    closer.setAttribute('aria-label','Закрыть список билетов');
    closer.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
    label.appendChild(closer);
    closer.addEventListener('click',function(){backdrop.click()});
  }
  var main=document.querySelector('.main-pane,.main-panel');
  var previousOpen=false;
  trigger.setAttribute('aria-controls',side.id);
  function open(){return media.matches && backdrop.classList.contains('open')}
  function refresh(){
    if (geo && !media.matches && backdrop.classList.contains('open')) backdrop.click();
    var isOpen=open();
    trigger.setAttribute('aria-expanded',String(isOpen));
    side.inert=media.matches && !isOpen;
    bar.inert=isOpen;
    if (main) main.inert=isOpen;
    if(isOpen) {
      side.setAttribute('role','dialog');side.setAttribute('aria-modal','true');
      if(!previousOpen) closer.focus({preventScroll:true});
    } else {
      side.removeAttribute('role');side.removeAttribute('aria-modal');
      if(previousOpen && media.matches) trigger.focus({preventScroll:true});
    }
    previousOpen=isOpen;
  }
  document.addEventListener('keydown', function(e){
    if (!open()) return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();backdrop.click();return;
    }
    if (e.key!=='Tab') return;
    var fields=Array.from(side.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"],a[href]')).filter(function(el){return el.getClientRects().length>0 && getComputedStyle(el).visibility!=='hidden'});
    if(!fields.length)return;
    var last=fields[fields.length-1],first=fields[0];
    if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus()} else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus()}
  },true);
  new MutationObserver(refresh).observe(backdrop,{attributes:true,attributeFilter:['class']});
  if(media.addEventListener)media.addEventListener('change',refresh);else media.addListener(refresh);
  refresh();
})();
