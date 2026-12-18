document.addEventListener('DOMContentLoaded',()=>{
 document.querySelectorAll('[data-demo-form]').forEach(form=>form.addEventListener('submit',e=>{
  e.preventDefault();const result=form.querySelector('[role=status]');result.textContent='Демонстрация: параметры приняты. Рабочий API не вызывался.';result.hidden=false;result.scrollIntoView({block:'nearest'});
 }));
 const add=document.querySelector('[data-add-item]');
 add?.addEventListener('click',()=>{const input=document.querySelector('#new-item'),value=input.value.trim();if(!value)return;const li=document.createElement('li'),label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';label.append(check,document.createTextNode(' '+value));li.append(label);document.querySelector('[data-items]').append(li);input.value='';input.focus()});
});
