/* Native selects remain the source of truth for existing API, prefill and reset.
   Enhance them with the same button/aria-pressed convention as gifts. */
(() => {
 "use strict";
 const syncs=[];
 function enhanceSelect(select){
   if(select.multiple || select.options.length>12 || select.dataset.zpEnhanced)return;
   const label=select.closest('label');
   if(!label)return; // don't hide a control lacking a dependable label
   const clone=label.cloneNode(true);
   clone.querySelectorAll('select').forEach(e=>e.remove());
   const caption=clone.textContent.trim();
   if(!caption)return;
   const fieldset=document.createElement('fieldset');
   const legend=document.createElement('legend');legend.textContent=caption;
   const choices=document.createElement('div');choices.className='zp-choices';
   const entries=Array.from(select.options).filter(option=>!(option.value===''&&option.textContent.trim()==='Выберите вариант')).map(option=>{
     const button=document.createElement('button');button.type='button';button.className='zp-choice';
     button.textContent=option.textContent.trim();button.dataset.value=option.value;button.disabled=option.disabled||select.disabled;
     choices.append(button);
     return {option,button};
   });
   function sync(){
     for(const {option,button} of entries){
       button.setAttribute('aria-pressed',String(select.value===option.value));
       button.disabled=select.disabled||option.disabled;
     }
   }
   for(const {option,button} of entries)button.addEventListener('click',()=>{
     select.value=option.value;
     select.dispatchEvent(new Event('input',{bubbles:true}));
     select.dispatchEvent(new Event('change',{bubbles:true}));
     sync();
   });
   fieldset.append(legend,choices);
   label.before(fieldset);fieldset.append(select);label.remove();
   select.hidden=true;select.dataset.zpEnhanced='true';
   select.addEventListener('change',sync);
   select.form?.addEventListener('reset',()=>queueMicrotask(sync));
   syncs.push(sync);sync();
 }
 function enhanceTags(){
   const tags=Array.from(document.querySelectorAll('.seo-tags button'));
   if(!tags.length)return;
   const food=document.getElementById('seo-ingredients');
   const field=food||document.querySelector('.seo-tool textarea');
   if(!field)return;
   const key=s=>s.trim().toLocaleLowerCase('ru');
   const values=()=>field.value.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
   function sync(){for(const b of tags)b.setAttribute('aria-pressed',String(food?values().some(x=>key(x)===key(b.textContent)):key(field.value)===key(b.textContent)))}
   if(food)for(const b of tags)b.addEventListener('click',event=>{
     // Existing article handlers only append ingredients. Use one reversible action instead.
     event.preventDefault();event.stopImmediatePropagation();
     const val=b.textContent.trim(),list=values(),present=list.some(x=>key(x)===key(val));
     const next=(present?list.filter(x=>key(x)!==key(val)):[...list,val]).join(', ');
     if(next.length<=Number(field.maxLength>0?field.maxLength:1000))field.value=next;
     field.dispatchEvent(new Event('input',{bubbles:true}));
     sync();
   },true);
   field.addEventListener('input',sync);
   syncs.push(sync);sync();
 }
 function init(){
   document.querySelectorAll('main form select').forEach(enhanceSelect);
   enhanceTags();
   // Example handlers set select.value in existing scripts; refresh AFTER those handlers.
   document.addEventListener('click',()=>queueMicrotask(()=>syncs.forEach(sync=>sync())));
   document.addEventListener('keydown',()=>queueMicrotask(()=>syncs.forEach(sync=>sync())));
   document.addEventListener('zp-clear',()=>queueMicrotask(()=>syncs.forEach(sync=>sync())));
   // Comparison examples were informative before migration. Give them a consistent explicit action.
   const comparison=document.getElementById('choose-options');
   if(comparison){
     document.querySelectorAll('.choose-examples article').forEach((card,index)=>{
       const title=card.querySelector('b')?.textContent.trim();
       if(!title)return;
       const button=document.createElement('button');button.type='button';button.className='zp-button zp-button-secondary';button.textContent='Использовать пример →';
       button.addEventListener('click',()=>{if(document.querySelector('.choose-submit')?.disabled)return;comparison.value=['iPhone 17 или Samsung Galaxy S26','Отель в центре или отель рядом с аэропортом','Тариф за 500 ₽ с 20 ГБ или безлимит за 900 ₽','Стиральная машина на 6 кг или на 9 кг'][index]||title;comparison.focus();comparison.scrollIntoView({block:'center',behavior:'smooth'})});
       card.append(button);
     });
   }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
