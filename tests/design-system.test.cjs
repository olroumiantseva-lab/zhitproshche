const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const root=path.resolve(__dirname,'..');
function mock(dataset={}, attrs={}) {
 const listeners={};return {dataset,attrs:{...attrs},disabled:false,value:'',textContent:'',listeners,events:[],
 getAttribute(k){return this.attrs[k]??null},setAttribute(k,v){this.attrs[k]=String(v)},
 addEventListener(k,f){(listeners[k]??=[]).push(f)},fire(k){for(let f of listeners[k]||[])f({})},
 dispatchEvent(e){this.events.push(e)},closest(){return this.form||null}
 };
}
function group(mode,names,defaults){const g=mock({zpGroup:mode});const input=mock(),buttons=names.map(n=>mock({value:n,default:String(defaults.includes(n))}));g.querySelectorAll=()=>buttons;g.querySelector=()=>input;g.form=mock();return{g,input,buttons}}
const a=group('single',['A','B'],['A']),b=group('multiple',['X','Y'],['X']);const c=mock({zpCounter:'',min:'1',max:'3',value:'2'}),out=mock(),count=mock(),minus=mock({delta:'-1'}),plus=mock({delta:'1'});c.querySelector=s=>s==='output'?out:count;c.querySelectorAll=()=>[minus,plus];c.form=mock();
const doc={readyState:'complete',querySelectorAll:s=>s==='[data-zp-group]'?[a.g,b.g]:[c]};
const ctx={window:{},document:doc,CustomEvent:class{constructor(type,opts){this.type=type;Object.assign(this,opts)}},queueMicrotask:f=>f()};
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/ui-components.js'),'utf8'),ctx);
assert.equal(a.input.value,'A');a.buttons[1].fire('click');assert.equal(a.input.value,'B');assert.equal(a.buttons[0].getAttribute('aria-pressed'),'false');a.buttons[1].fire('click');assert.equal(a.input.value,'B');a.g.form.fire('reset');assert.equal(a.input.value,'A');
assert.equal(b.input.value,'["X"]');b.buttons[1].fire('click');assert.equal(b.input.value,'["X","Y"]');b.buttons[0].fire('click');assert.equal(b.input.value,'["Y"]');b.g.form.fire('reset');assert.equal(b.input.value,'["X"]');
assert.equal(count.value,'2');plus.fire('click');assert.equal(count.value,'3');assert.equal(plus.disabled,true);plus.fire('click');assert.equal(count.value,'3');minus.fire('click');minus.fire('click');assert.equal(count.value,'1');assert.equal(minus.disabled,true);c.form.fire('reset');assert.equal(count.value,'2');ctx.window.ZP_UI.init(doc);assert.equal(plus.listeners.click.length,1);
console.log('PASS: single choice, multiple choice, reset, change, count bounds and re-init (mock DOM; not browser).');
