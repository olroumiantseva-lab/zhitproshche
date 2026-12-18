/* Opt-in native controls: keyboard, touch and pointer use the same event path. No network/storage. */
(() => {
 "use strict";
 function initChoices(root=document){
  root.querySelectorAll('[data-zp-group]').forEach(group=>{
   if(group.dataset.zpReady)return;
   group.dataset.zpReady='true';
   const buttons=[...group.querySelectorAll('button[data-value]')];
   const input=group.querySelector('input[type=hidden]');
   const multiple=group.dataset.zpGroup==='multiple';
   function sync(){
    const active=buttons.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.value);
    if(input)input.value=multiple?JSON.stringify(active):(active[0]||'');
   }
   function reset(){buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.default==='true'?'true':'false'));sync()}
   buttons.forEach(b=>b.addEventListener('click',()=>{
    if(b.disabled)return;
    const was=b.getAttribute('aria-pressed')==='true';
    if(!multiple)buttons.forEach(x=>x.setAttribute('aria-pressed','false'));
    b.setAttribute('aria-pressed',String(multiple?!was:true));
    sync();
    group.dispatchEvent(new CustomEvent('zp:change',{bubbles:true,detail:{value:input?.value||''}}));
   }));
   group.closest('form')?.addEventListener('reset',()=>queueMicrotask(reset));
   reset();
  });
  root.querySelectorAll('[data-zp-counter]').forEach(counter=>{
   if(counter.dataset.zpReady)return;counter.dataset.zpReady='true';
   const output=counter.querySelector('output'),input=counter.querySelector('input[type=hidden]');
   const buttons=[...counter.querySelectorAll('button[data-delta]')];
   const min=Number(counter.dataset.min||1),max=Number(counter.dataset.max||20),initial=Number(counter.dataset.value||2);
   let value=Math.max(min,Math.min(max,initial));
   function sync(){output.value=String(value);output.textContent=String(value);if(input)input.value=String(value);buttons.forEach(b=>b.disabled=Number(b.dataset.delta)<0?value<=min:value>=max)}
   buttons.forEach(b=>b.addEventListener('click',()=>{value=Math.max(min,Math.min(max,value+Number(b.dataset.delta)));sync();counter.dispatchEvent(new CustomEvent('zp:change',{bubbles:true,detail:{value}}))}));
   counter.closest('form')?.addEventListener('reset',()=>queueMicrotask(()=>{value=initial;sync()}));sync();
  });
 }
 window.ZP_UI={init:initChoices};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>initChoices());else initChoices();
})();
