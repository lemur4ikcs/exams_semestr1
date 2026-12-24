(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const home=byId('home'), viewer=byId('viewer'), stage=byId('stage'), picker=byId('picker'), direct=byId('direct'), back=byId('goHome');
  const deck=document.querySelector('.deck'), nativeLayout=document.querySelector('.view-native');
  const views=[{value:'cards',label:'Обложки'},{value:'list',label:'Список'}];
  const options=[{value:'physics',label:'Физика'},{value:'analytic-geometry',label:'Геометрия'},{value:'calculus',label:'Анализ'}];
  const subjects=new Map(), frames=new Map();
  let active='', mountedView=null, mountedSubject=null, observed=null, themeObserver=null;
  const glassEnabled=new URLSearchParams(location.search).get('glass')!=='off';
  const solidControls=window.matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
  let layout='cards';
  try { if(localStorage.getItem('exam-library-view')==='list') layout='list'; } catch(_) {}
  function setLayout(next,persist=false){
    if (!views.some(v=>v.value===next)) return;
    layout=next; deck.dataset.view=next;
    for(const button of nativeLayout.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.layout===next));
    if(mountedView)mountedView.setValue(next);
    if(persist)try{localStorage.setItem('exam-library-view',next)}catch(_){}
  }
  nativeLayout.hidden=false;
  for(const button of nativeLayout.querySelectorAll('button'))button.addEventListener('click',()=>setLayout(button.dataset.layout,true));
  setLayout(layout);
  for(const link of deck.querySelectorAll('a[data-id]')){
    const key=link.dataset.id;
    subjects.set(key,{url:link.getAttribute('href'),name:link.querySelector('strong').textContent,link});
    link.addEventListener('click',event=>{
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault(); location.hash=key;
    });
  }
  function glass(id,options,value,onChange){
    if(!glassEnabled||solidControls.matches||typeof window.AtlasGlassTabs?.mount!=='function')return null;
    try{return window.AtlasGlassTabs.mount(byId(id),options,value,onChange)}
    catch(_){return null}
  }
  function clearObserver(){
    if(themeObserver)themeObserver.disconnect();
    themeObserver=null;observed=null;
  }
  // Subjects own and save their native theme. Match the reader chrome to that subject only.
  function matchTheme(frame){
    if(frame!==frames.get(active))return;
    try{
      const root=frame.contentDocument?.documentElement;
      if(!root){clearObserver();delete document.documentElement.dataset.readerTheme;return}
      const sync=()=>{
        if(frame!==frames.get(active))return;
        const theme=root.getAttribute('data-theme');
        if(theme==='dark'||theme==='light')document.documentElement.dataset.readerTheme=theme;
        else delete document.documentElement.dataset.readerTheme;
      };
      if(observed!==root){clearObserver();observed=root;themeObserver=new MutationObserver(sync);themeObserver.observe(root,{attributes:true,attributeFilter:['data-theme']})}
      sync();
    }catch(_){clearObserver();delete document.documentElement.dataset.readerTheme}
  }
  function render(focus){
    const key=location.hash.slice(1), subject=subjects.get(key), last=active;
    if(!subject){
      if(mountedSubject){mountedSubject.unmount();mountedSubject=null}
      active='';clearObserver();delete document.documentElement.dataset.readerTheme;
      viewer.hidden=true;home.hidden=false;
      for(const frame of frames.values())frame.hidden=true;
      document.title='Сайт для подготовки к экзамену';
      if(!mountedView)mountedView=glass('atlas-glass-catalog',views,layout,value=>setLayout(value,true));
      if(focus&&last)subjects.get(last).link.focus({preventScroll:true});
      return;
    }
    active=key;
    if(mountedView){mountedView.unmount();mountedView=null}
    home.hidden=true;viewer.hidden=false;picker.value=key;direct.href=subject.url;
    document.title=subject.name+' · Сайт для подготовки к экзамену';
    let frame=frames.get(key);
    if(!frame){
      frame=document.createElement('iframe');frame.title=subject.name+' · подготовка к экзамену';frame.referrerPolicy='no-referrer';
      frame.addEventListener('load',()=>matchTheme(frame));frames.set(key,frame);frame.src=subject.url;stage.append(frame);
    }
    for(const [id,f] of frames)f.hidden=id!==key;
    matchTheme(frame);
    if(!mountedSubject)mountedSubject=glass('atlas-glass-switch',options,key,value=>{if(subjects.has(value))location.hash=value});
    else mountedSubject.setValue(key);
    if(focus&&!last)back.focus({preventScroll:true});
  }
  picker.addEventListener('change',()=>{if(subjects.has(picker.value))location.hash=picker.value});
  if(solidControls.addEventListener)solidControls.addEventListener('change',()=>{
    if(mountedView){mountedView.unmount();mountedView=null}
    if(mountedSubject){mountedSubject.unmount();mountedSubject=null}
    render(false);
  });
  window.addEventListener('hashchange',()=>render(true));
  render(false);
})();
