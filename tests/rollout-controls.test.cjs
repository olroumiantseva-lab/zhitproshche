const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/rollout-controls.js'),'utf8');
function node(){
 const e={dataset:{},children:[],listeners:{},attributes:{},hidden:false,disabled:false,textContent:'',value:'',
 addEventListener(type,cb){(this.listeners[type]??=[]).push(cb)},
 dispatchEvent(ev){for(const cb of this.listeners[ev.type]||[])cb(ev)},
 fire(type){this.dispatchEvent({type,preventDefault(){},stopImmediatePropagation(){}})},
 setAttribute(k,v){this.attributes[k]=String(v)},
 append(...xs){this.children.push(...xs)},
 remove(){this.removed=true}
 };return e;
}
test('legacy native select remains API source; real choices synchronize, reset and example values',()=>{
 const form=node(),select=node(),label=node();select.form=form;
 select.options=[{value:'',textContent:'Выберите вариант'},{value:'Мягко',textContent:'Мягко'},{value:'Спокойно',textContent:'Спокойно'}];
 select.value='Спокойно';select.closest=()=>label;
 label.cloneNode=()=>({textContent:'Как ответить?',querySelectorAll:()=>[]});
 label.before=e=>label.fieldset=e;
 const document=node();document.readyState='complete';document.createElement=()=>node();
 document.querySelectorAll=s=>s==='main form select'?[select]:[];
 document.getElementById=()=>null;
 vm.runInNewContext(source,{document,Event:class{constructor(type,opts){this.type=type;Object.assign(this,opts)}},queueMicrotask:fn=>fn()});
 assert.equal(select.hidden,true);assert.equal(label.removed,true);
 const [legend,wrapper,native]=label.fieldset.children;assert.equal(legend.textContent,'Как ответить?');assert.equal(native,select);
 const [b,c]=wrapper.children;assert.equal(wrapper.children.length,2);assert.equal(c.attributes['aria-pressed'],'true');assert.equal(b.attributes['aria-pressed'],'false');
 b.fire('click');assert.equal(select.value,'Мягко');assert.equal(b.attributes['aria-pressed'],'true');assert.equal(c.attributes['aria-pressed'],'false');
 select.value='Спокойно';document.fire('click');assert.equal(c.attributes['aria-pressed'],'true');
 select.value='';form.fire('reset');assert.equal(b.attributes['aria-pressed'],'false');assert.equal(c.attributes['aria-pressed'],'false');
});
test('article ingredient buttons add/remove and mirror typed values',()=>{
 const field=node();field.value='рис';field.maxLength=1000;
 const rice=node(),egg=node();rice.textContent='рис';egg.textContent='яйца';
 const doc=node();doc.readyState='complete';doc.querySelectorAll=s=>s==='.seo-tags button'?[rice,egg]:[];
 doc.getElementById=id=>id==='seo-ingredients'?field:null;
 vm.runInNewContext(source,{document:doc,Event:class{constructor(type,opts){this.type=type;Object.assign(this,opts)}},queueMicrotask:fn=>fn()});
 assert.equal(rice.attributes['aria-pressed'],'true');egg.fire('click');assert.equal(field.value,'рис, яйца');assert.equal(egg.attributes['aria-pressed'],'true');
 rice.fire('click');assert.equal(field.value,'яйца');assert.equal(rice.attributes['aria-pressed'],'false');
 field.value='Рис, морковь';field.fire('input');assert.equal(rice.attributes['aria-pressed'],'true');assert.equal(egg.attributes['aria-pressed'],'false');
});
