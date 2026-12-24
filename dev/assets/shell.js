(function(){
'use strict';
var home=document.getElementById('home'), viewer=document.getElementById('viewer'), stage=document.getElementById('stage'), picker=document.getElementById('picker'), direct=document.getElementById('direct'), goHome=document.getElementById('goHome'), mount=document.getElementById('atlas-glass-switch');
var subjects=new Map(),frames=new Map(),last='',glass=null,glassValue='',glassTried=false,catalogGlass=null,catalogTried=false;
var options=[{value:'physics',label:'Физика'},{value:'analytic-geometry',label:'Ангем'},{value:'calculus',label:'Матан'}];
var enableGlass=new URLSearchParams(location.search).get('glass')!=='off';
document.querySelectorAll('a[data-id]').forEach(function(link){
 var key=link.dataset.id;subjects.set(key,{url:link.getAttribute('href'),name:link.querySelector('strong').textContent,link:link});
 link.addEventListener('click',function(e){if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;e.preventDefault();location.hash=key;});
});
function render(focus){
 var key=location.hash.slice(1),subject=subjects.get(key);
 if(!subject){
  if(glass){glass.unmount();glass=null;glassTried=false;}
  viewer.hidden=true;home.hidden=false;frames.forEach(function(f){f.hidden=true});document.title='Сайт для подготовки к экзамену';
  if(enableGlass && !catalogTried && window.AtlasGlassTabs){
   catalogTried=true;
   try{catalogGlass=window.AtlasGlassTabs.mount(document.getElementById('atlas-glass-catalog'),options,null,function(next){if(subjects.has(next))location.hash=next});}catch(e){console.warn('Atlas: catalog links retained.',e);}
  }else if(catalogGlass)catalogGlass.setValue(null);
  if(focus && last)subjects.get(last).link.focus();return;
 }
 if(catalogGlass){catalogGlass.unmount();catalogGlass=null;catalogTried=false;}
 home.hidden=true;viewer.hidden=false;picker.value=key;direct.href=subject.url;document.title=subject.name+' · Сайт для подготовки к экзамену';
 var frame=frames.get(key);if(!frame){frame=document.createElement('iframe');frame.title=subject.name+' · подготовка к экзамену';frame.src=subject.url;frame.referrerPolicy='no-referrer';stage.appendChild(frame);frames.set(key,frame)}
 frames.forEach(function(f,k){f.hidden=k!==key});
 if(focus && (!last || document.activeElement===document.body))goHome.focus();
 last=key;
 if(enableGlass && !glassTried && window.AtlasGlassTabs && typeof window.AtlasGlassTabs.mount==='function'){
  glassTried=true;
  try {
   glass=window.AtlasGlassTabs.mount(mount,options,key,function(next){if(subjects.has(next)){glassValue=next;location.hash=next}});
   glassValue=key;
  } catch(e){mount.removeAttribute('data-atlas-tabs-mounted');console.warn('Atlas: native subject selector retained.',e);}
 }else if(glass && glassValue!==key){glassValue=key;glass.setValue(key)}
}
picker.addEventListener('change',function(){if(subjects.has(picker.value))location.hash=picker.value});
window.addEventListener('hashchange',function(){render(true)});
render(false);
})();
