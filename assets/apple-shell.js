(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const meta = {
    physics: {n:58, name:'Физика', unit:'Билет', theory:'[data-mode="notes"]', item:'button[data-ticket-id="@"]'},
    'analytic-geometry': {n:74, name:'Аналитическая геометрия', unit:'Вопрос', theory:'button[data-view="theory"]', item:'button[data-qid="@"]'},
    calculus: {n:76, name:'Математический анализ', unit:'Билет', theory:'button[data-tab="theory"]', item:'#ticketList button[data-ticket-id="@"]'}
  };
  const labels=[{value:'all',label:'Все'},{value:'new',label:'К изучению'},{value:'done',label:'Изучено'}];
  const frames = new Map(), index=[], done={}, current={};
  const known = id => Object.prototype.hasOwnProperty.call(meta,id);
  const valid = (id,n) => known(id) && Number.isInteger(+n) && +n>0 && +n<=meta[id].n;
  const src = id => 'subjects/'+id+'.html';
  const norm = s => String(s).toLowerCase().replace(/ё/g,'е').trim();
  const read = k => {try{return localStorage.getItem(k)}catch{return null}};
  const obj = k => {try{return JSON.parse(read(k))||{}}catch{return {}}};
  const mk = (t,c,v) => {const e=document.createElement(t);if(c)e.className=c;if(v!==undefined)e.textContent=v;return e};
  const states=(id,array,cur)=>{done[id]=new Set(array.map(Number).filter(n=>valid(id,n)));current[id]=valid(id,cur)?+cur:1;};
  let active='', ticket=0, filter='all', pageSize=6, glass=null, observer=null, from=null;
  const solid=matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active), (prefers-reduced-motion: reduce)');
  for (const [id,m] of Object.entries(meta)) {
    const titles=window.ExamTicketIndex?.[id];
    if(Array.isArray(titles)&&titles.length===m.n) titles.forEach((title,i)=>index.push({id,n:i+1,title,text:norm(m.name+' '+title)}));
  }
  function refreshStats() {
    const phys=obj('physics_exam_1sem_all58_learned_v1');
    const geo=obj(read('ag_b26_complete_74_v3')?'ag_b26_complete_74_v3':'ag_b26_fixed_v2');
    const calc=obj('matan_mifi_v1');
    states('physics',Object.keys(phys).filter(k=>phys[k]===true),read('physics_exam_1sem_all58_active_v1'));
    states('analytic-geometry',Object.keys(geo.statuses||{}).filter(k=>geo.statuses[k]==='learned'),geo.activeId);
    states('calculus',Array.isArray(calc.studiedTickets)?calc.studiedTickets:(Array.isArray(calc.studiedIds)?calc.studiedIds:[]),calc.selectedTicketId);
    let total=0;
    for(const id of Object.keys(meta)){total+=done[id].size;const node=document.querySelector('[data-count="'+id+'"]');node.textContent=done[id].size?'Изучено: '+done[id].size:''}
    $('total-done').textContent=String(total);$('total-progress').value=total;
    const saved=read('study-desk:last-subject'), id=known(saved)?saved:'physics';
    $('session-label').textContent=known(saved)?'Последний предмет':'Первое занятие';
    $('resume-title').textContent=meta[id].name;$('resume-note').textContent=meta[id].unit+' '+current[id]+' из '+meta[id].n;
    $('resume').href=src(id);$('resume').dataset.openTicket=id+'/'+current[id];$('resume').querySelector('span').textContent=known(saved)?'Продолжить':'Открыть билет';
  }
  function results() {
    if(!index.length)return;
    $('directory').hidden=false;
    const q=norm($('desk-search').value), scope=$('scope').value;
    const exact=q.match(/^(?:№|#|билет|вопрос)?\s*(\d{1,3})[.]?$/);
    const words=q.split(/\s+/).filter(Boolean);
    let matches=index.filter(x=>(!scope||x.id===scope)&&(filter==='all'||(filter==='done')===done[x.id].has(x.n))&&
      (exact?x.n===+exact[1]:words.every(w=>x.text.includes(w))));
    if(!scope&&!q)matches.sort((a,b)=>a.n-b.n);
    const frag=document.createDocumentFragment();
    for(const x of matches.slice(0,pageSize)){
      const li=mk('li'), a=mk('a'), num=mk('span','result-num','№ '+x.n), title=mk('strong','result-title',x.title), name=mk('small','result-sub',meta[x.id].name), text=mk('span');
      a.href='#'+x.id+'/'+x.n;a.dataset.openTicket=x.id+'/'+x.n;text.append(title,name);a.append(num,text);
      if(done[x.id].has(x.n)){const mark=mk('span','result-state','✓');mark.setAttribute('aria-label','Изучено');a.append(mark)}
      li.append(a);frag.append(li);
    }
    $('results').replaceChildren(frag);$('empty').hidden=!!matches.length;$('more').hidden=matches.length<=pageSize;
    $('index-count').textContent=q||scope||filter!=='all'?'Найдено: '+matches.length:index.length+' вопросов и билетов';
    $('index-status').textContent='Найдено: '+matches.length+'. Показано: '+Math.min(matches.length,pageSize)+'.';
  }
  function setFilter(v){if(!labels.some(o=>o.value===v))return;filter=v;pageSize=6;document.querySelectorAll('[data-state]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.state===v)));glass?.setValue(v);results()}
  function dropGlass(){if(glass){glass.unmount();glass=null}}
  function mountGlass(){if(!glass&&index.length&&new URLSearchParams(location.search).get('glass')!=='off'&&!solid.matches&&window.AtlasGlassTabs?.mount)try{glass=window.AtlasGlassTabs.mount($('glass-filter'),labels,filter,setFilter)}catch{/* Native controls remain. */}}
  function theme(frame){
    observer?.disconnect();observer=null;delete document.documentElement.dataset.readerTheme;
    try{const root=frame?.contentDocument?.documentElement;if(!root)return;
      const sync=()=>{let t=root.dataset.theme;if(t==='light'||t==='dark')document.documentElement.dataset.readerTheme=t;else delete document.documentElement.dataset.readerTheme;};sync();observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:['data-theme']});
    }catch{/* Standalone files can have opaque origins. */}
  }
  function openTicket(frame,id,n){
    if(!n||active!==id||ticket!==n)return;
    try{
      const d=frame.contentDocument;if(!d)throw Error();
      const m=meta[id];d.querySelector(m.theory)?.click();
      let item=d.querySelector(m.item.replace('@',n));
      if(!item){const search=d.querySelector('#search-input,#searchInput');if(search?.value){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}))}
        d.querySelector('button[data-filter="all"]')?.click();item=d.querySelector(m.item.replace('@',n))}
      if(!item)throw Error();item.click();$('route-note').hidden=true;
    }catch{$('route-note').textContent='Не удалось перейти к выбранному билету. Откройте его по номеру '+n+' в списке предмета.';$('route-note').hidden=false}
  }
  function render(focus=false){
    const hash=location.hash.slice(1), [id,raw,...rest]=hash.split('/'), n=raw&&/^\d+$/.test(raw)?Number(raw):0;
    const course=known(id)&&!rest.length&&(raw===undefined||valid(id,n));
    const previous=active;active=course?id:'';ticket=course?n:0;
    $('route-note').hidden=true;document.querySelectorAll('.rail a[aria-current]').forEach(a=>a.removeAttribute('aria-current'));document.querySelector(course?'.rail a[data-course="'+id+'"]':'.rail .overview')?.setAttribute('aria-current','page');
    $('home').hidden=!!course;$('viewer').hidden=!course;
    for(const [key,f] of frames)f.hidden=key!==active;
    if(!course){
      document.title='Сайт для подготовки к экзамену';theme(null);refreshStats();results();mountGlass();
      if(focus&&previous){const fallback=document.querySelector('.course-row[data-id="'+previous+'"]');const restored=from?.dataset.openTicket?Array.from($('results').querySelectorAll('a')).find(el=>el.dataset.openTicket===from.dataset.openTicket):null;(from?.isConnected&&from.getClientRects().length?from:restored||fallback)?.focus({preventScroll:true})}return;
    }
    dropGlass();try{localStorage.setItem('study-desk:last-subject',id)}catch{}
    document.title=meta[id].name+' · Сайт для подготовки к экзамену';$('reader-name').textContent=meta[id].name;$('direct').href=src(id);
    let frame=frames.get(id);
    if(!frame){
      frame=mk('iframe');frame.title=meta[id].name+' · подготовка к экзамену';frame.referrerPolicy='no-referrer';
      frame.addEventListener('load',()=>{frame.dataset.ready='true';if(active===id){theme(frame);openTicket(frame,id,ticket)}});
      frames.set(id,frame);frame.src=src(id)+'?v=apple-study-desk';$('stage').append(frame);
    }
    frame.hidden=false;if(frame.dataset.ready){theme(frame);openTicket(frame,id,ticket)}else theme(null);
    if(focus&&!previous)$('goHome').focus({preventScroll:true});
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    const a=event.target.closest('a[data-id],a[data-course],a[data-open-ticket]');if(!a)return;
    const target=a.dataset.openTicket||a.dataset.id||a.dataset.course;
    event.preventDefault();if(!active)from=a;if(location.hash==='#'+target)render();else location.hash=target;
  });
  document.querySelectorAll('[data-state]').forEach(b=>b.addEventListener('click',()=>setFilter(b.dataset.state)));
  const reset=()=>{pageSize=6;results()};
  $('desk-search').addEventListener('input',reset);$('scope').addEventListener('change',reset);$('more').addEventListener('click',()=>{const old=pageSize;pageSize+=12;results();$('results').children[old]?.querySelector('a')?.focus({preventScroll:true})});
  if(location.pathname.split('/').includes('dev'))document.querySelectorAll('.dev-label').forEach(e=>e.hidden=false);
  solid.addEventListener?.('change',()=>{dropGlass();if(!active)mountGlass()});
  window.addEventListener('hashchange',()=>render(true));
  const refreshHome=()=>{if(!active){refreshStats();results()}};
  window.addEventListener('storage',refreshHome);window.addEventListener('pageshow',refreshHome);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHome()});
  if(index.length){$('quick-search').hidden=false;$('quick-search').addEventListener('click',()=>{$('desk-search').scrollIntoView({block:'center',behavior:'instant'});$('desk-search').focus({preventScroll:true})})}
  render();
})();
