(() => {
  const form=document.querySelector("#food-form"); if(!form)return;
  const anonymousId=window.ZHITPRO_ACCESS.getAnonymousId();
  const status=document.querySelector("#status"),results=document.querySelector("#results"),cards=document.querySelector("#cards"),retry=document.querySelector("#retry"),recipe=document.querySelector("#recipe-detail");
  let suggestions=[];
  let currentRequestId=null;
  const metric=(goal,params={})=>{try{if(typeof window.ym==="function")window.ym(113177540,"reachGoal",goal,params)}catch(e){console.warn("Metrika goal failed",goal,e)}};
  const split=v=>v.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
  const pantryKey="zhitpro_home_products_v1",ingredientBox=document.querySelector("#ingredients");
  const normalizeProducts=arr=>[...new Map(arr.map(x=>String(x).trim()).filter(Boolean).map(x=>[x.toLocaleLowerCase("ru"),x])).values()];
  const productButtons=[...document.querySelectorAll("button[data-product]")];
  const savePantry=()=>{try{localStorage.setItem(pantryKey,JSON.stringify(normalizeProducts(split(ingredientBox.value))))}catch(e){}};
  function renderPantry(){
    const active=new Set(split(ingredientBox.value).map(x=>x.toLocaleLowerCase("ru")));
    productButtons.forEach(button=>button.setAttribute("aria-pressed",String(active.has(button.dataset.product))));
  }
  ingredientBox.addEventListener("input",()=>{savePantry();renderPantry()});
  try{const saved=JSON.parse(localStorage.getItem(pantryKey)||"[]");if(Array.isArray(saved)&&saved.length&&!ingredientBox.value.trim())ingredientBox.value=normalizeProducts(saved).join(", ").slice(0,1000)}catch(e){}
  renderPantry();
  productButtons.forEach(button=>button.addEventListener("click",()=>{
    const items=normalizeProducts(split(ingredientBox.value)), value=button.dataset.product;
    const exists=items.some(x=>x.toLocaleLowerCase("ru")===value);
    const next=(exists?items.filter(x=>x.toLocaleLowerCase("ru")!==value):[...items,value]).join(", ");
    if(next.length>1000){status.textContent="Список продуктов слишком длинный. Удалите лишнее.";return}
    ingredientBox.value=next;savePantry();renderPantry();
  }));
  const shoppingKey="zhitpro_shopping_list_v1";
  function addMissingToShopping(missing){const names=normalizeProducts((missing||[]).map(itemName).filter(Boolean));if(!names.length)return 0;try{let items=JSON.parse(localStorage.getItem(shoppingKey)||"[]");if(!Array.isArray(items))items=[];const known=new Set(items.map(x=>String(x.name||"").trim().toLocaleLowerCase("ru")));let count=0;for(const name of names){if(!known.has(name.toLocaleLowerCase("ru"))){items.push({name,done:false});known.add(name.toLocaleLowerCase("ru"));count++}}localStorage.setItem(shoppingKey,JSON.stringify(items));return count}catch(e){status.textContent="Не удалось сохранить список покупок.";return -1}}
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const itemName=i=>typeof i==="string"?i:(i?.name||i?.ingredient||i?.title||i?.text||i?.description||i?.instruction||"");
  const itemDetail=i=>typeof i==="string"?i:[itemName(i),i?.amount||i?.quantity||"",i?.unit||""].filter(Boolean).join(" ");
  const list=(arr,ordered=false)=>{const a=(arr||[]).filter(Boolean);return a.length?`<${ordered?"ol":"ul"}>${a.map(i=>`<li>${esc(itemDetail(i))}</li>`).join("")}</${ordered?"ol":"ul"}>`:""};
  function payload(){const d=new FormData(form);return {ingredients:normalizeProducts(split(d.get("ingredients")||"")),people:Number(d.get("people")||2),max_time:d.get("max_time")?Number(d.get("max_time")):null,excluded:split(d.get("excluded")||""),source_page:"prigotovit",anonymous_id:anonymousId}}
  function render(data){currentRequestId=data.request_id||data.id||currentRequestId;metric("recipes_generated",{request_id:currentRequestId||"",recipes_count:Math.min((data.suggestions||[]).length,3)});suggestions=(data.suggestions||[]).slice(0,3);cards.innerHTML="";if(recipe)recipe.hidden=true;suggestions.forEach((x,i)=>{const el=document.createElement("article");el.className="zp-card zp-stack dish-card";const missing=(x.missing||[]);el.innerHTML=`<h3>${esc(x.name||"Блюдо")}</h3><div class="dish-meta">◷ ${esc(x.cooking_time||"—")} мин · ${esc(x.servings||"—")} порц.</div><p>${esc(x.description||"")}</p><div class="card-stock">${missing.length?`<b>Докупить (${missing.length})</b>${list(missing)}<button class="zp-button zp-button-secondary add-missing" type="button" data-index="${i}">Добавить в список покупок →</button>`:"<b>Всё необходимое уже есть ✓</b>"}</div><button class="zp-button zp-button-primary recipe-open" type="button" data-index="${i}">Посмотреть рецепт →</button>`;cards.appendChild(el)});results.hidden=false;results.scrollIntoView({behavior:"smooth",block:"start"})}
  function renderRecipe(x){const have=x.have||[],missing=x.missing||[],subs=x.substitutions||[],ingredients=x.ingredients||[],steps=x.steps||[],left=x.leftovers||[];recipe.innerHTML=`<div class="recipe-top"><button class="zp-button zp-button-secondary recipe-back" type="button">← К вариантам</button><span class="recipe-kicker">Пошаговый рецепт</span></div><h2>${esc(x.name||"Рецепт")}</h2><p class="recipe-description">${esc(x.description||"")}</p><div class="recipe-meta"><span>◷ ${esc(x.cooking_time||"—")} мин</span><span>♙ ${esc(x.servings||"—")} порц.</span></div><div class="zp-grid-2 recipe-columns"><section><h3>Ингредиенты</h3>${ingredients.length?list(ingredients):list([...have,...missing])}</section><section><h3>Что нужно докупить</h3>${missing.length?`${list(missing)}<button type="button" class="zp-button zp-button-secondary add-recipe-missing">Добавить в список покупок →</button>`:"<p class='recipe-ok'>Ничего — всё есть дома ✓</p>"}${subs.length?`<h3 class="subhead">Чем заменить</h3>${list(subs)}`:""}</section></div><section class="recipe-steps"><h3>Как приготовить</h3>${list(steps,true)}</section>${left.length?`<section class="leftovers"><div><span>Остались продукты</span><h3>Не выбрасывайте — пригодятся завтра</h3>${list(left)}</div><button type="button" class="zp-button zp-button-secondary leftovers-action">Что приготовить из остатков завтра?</button></section>`:`<section class="leftovers"><div><span>Всё пошло в дело ✓</span><h3>На сегодня продукты использованы</h3><p>Завтра можно начать новый подбор с того, что будет дома.</p></div><button type="button" class="zp-button zp-button-secondary tomorrow-action">Подобрать блюда на завтра</button></section>`}`;results.hidden=true;if(recipe)recipe.hidden=false;recipe.scrollIntoView({behavior:"smooth",block:"start"});recipe.querySelector(".add-recipe-missing")?.addEventListener("click",()=>{const count=addMissingToShopping(missing);if(count>=0){status.textContent=count?`Добавлено в список покупок: ${count}.`:"Все продукты уже есть в списке покупок.";window.location.href="/spisok-pokupok/"}});recipe.querySelector(".recipe-back").addEventListener("click",()=>{if(recipe)recipe.hidden=true;results.hidden=false;results.scrollIntoView({behavior:"smooth",block:"start"})});const tomorrowBtn=recipe.querySelector(".tomorrow-action");if(tomorrowBtn)tomorrowBtn.addEventListener("click",()=>{metric("tomorrow_continue",{request_id:currentRequestId||""});if(recipe)recipe.hidden=true;results.hidden=true;window.scrollTo({top:document.querySelector(".generator").offsetTop-90,behavior:"smooth"});document.querySelector("#ingredients").focus();status.textContent="Продукты дома сохранены. Скорректируйте список для завтрашнего блюда."});const leftBtn=recipe.querySelector(".leftovers-action");if(leftBtn)leftBtn.addEventListener("click",()=>{metric("leftovers_continue",{request_id:currentRequestId||""});const names=left.map(itemName).filter(Boolean);document.querySelector("#ingredients").value=names.join(", ");savePantry();renderPantry();if(recipe)recipe.hidden=true;results.hidden=true;window.scrollTo({top:document.querySelector(".generator").offsetTop-90,behavior:"smooth"});status.textContent="Остатки уже перенесены в поле. Добавьте продукты, если нужно, и подберите блюда на завтра."})}
  cards.addEventListener("click",e=>{const add=e.target.closest(".add-missing");if(add){const count=addMissingToShopping(suggestions[Number(add.dataset.index)]?.missing||[]);if(count>=0)window.location.href="/spisok-pokupok/";return}const b=e.target.closest(".recipe-open");if(b){const idx=Number(b.dataset.index);metric("recipe_opened",{request_id:currentRequestId||"",recipe_index:idx+1});renderRecipe(suggestions[idx])}});
  let inFlight=false;
  const submitButton=form.querySelector('button[type="submit"]');
  async function run(){if(inFlight)return;const p=payload();if(!p.ingredients.length){status.textContent="Напишите хотя бы один продукт.";return}if(!Number.isInteger(p.people)||p.people<1||p.people>20){status.textContent="Укажите количество человек от 1 до 20.";return}metric("cook_start",{ingredients_count:p.ingredients.length,people:p.people,max_time:p.max_time||0,has_excluded:p.excluded.length>0});const api=window.ZHITPRO_ACCESS?.apiEndpoint("food")||window.ZHITPRO_CONFIG?.apiUrl;if(!api){status.textContent="Сервис временно недоступен.";return}inFlight=true;submitButton.disabled=true;submitButton.textContent="Подбираем блюда…";retry.disabled=true;status.textContent="Подбираем блюда…";results.hidden=true;if(recipe)recipe.hidden=true;try{const headers={"Content-Type":"text/plain;charset=UTF-8"};const tok=window.ZHITPRO_ACCESS.getAccessToken();if(tok)headers["x-access-token"]=tok;const response=await window.ZHITPRO_ACCESS.fetchJson(api,{method:"POST",headers,body:JSON.stringify(p)});if(window.ZHITPRO_ACCESS.isDailyLimit(response.status,response.data)){metric("subscription_paywall_view",{reason:"daily_limit"});status.textContent="Бесплатный лимит исчерпан. ";const link=document.createElement("a");link.href="/podpiska/?from=prigotovit&return=/prigotovit/";link.textContent="Выбрать доступ →";link.className="zp-button zp-button-primary";status.append(link);return}const data=window.ZHITPRO_ACCESS.ensureResponse(response);if(!Array.isArray(data.suggestions)||!data.suggestions.length)throw new Error("bad_response");if(data.access?.mode==="single_99"&&Number(data.access.creditsLeft)<=0)window.ZHITPRO_ACCESS?.setAccessToken("");render(data);status.textContent=""}catch(e){console.error("food-suggest failed",e);
    status.replaceChildren();
    const notice=document.createElement("p");
    notice.textContent=window.ZHITPRO_ACCESS.errorMessage(e,"Подбор рецептов временно недоступен.")+" Ваш список продуктов сохранён. Можно выбрать готовые идеи:";
    status.append(notice);
    const fallback=document.createElement("div");
    fallback.className="cook-fallback-links";
    const options=[
      {key:/куриц|филе|бедр|грудк/i,href:"/chto-prigotovit-iz-kuritsy/",label:"Блюда из курицы"},
      {key:/картоф/i,href:"/chto-prigotovit-iz-kartoshki/",label:"Блюда из картофеля"},
      {key:/яйц|яиц/i,href:"/chto-prigotovit-iz-yaic/",label:"Блюда из яиц"},
      {key:/рис/i,href:"/chto-prigotovit-iz-risa/",label:"Блюда из риса"},
      {key:/макарон|паст/i,href:"/chto-prigotovit-iz-makaron/",label:"Блюда из макарон"},
      {key:/кабач/i,href:"/chto-prigotovit-iz-kabachkov/",label:"Блюда из кабачков"},
      {key:/греч/i,href:"/chto-prigotovit-iz-grechki/",label:"Блюда из гречки"}
    ];
    const selected=options.filter(x=>x.key.test(p.ingredients.join(" "))).slice(0,3);
    if(!selected.length)selected.push({href:"/chto-prigotovit-bystro/",label:"Быстрые блюда"},{href:"/chto-prigotovit-iz-togo-chto-est/",label:"Из того, что есть"});
    for(const x of selected){const a=document.createElement("a");a.href=x.href;a.textContent=x.label+" →";a.className="zp-button zp-button-secondary";fallback.append(a)}
    status.append(fallback);
    metric("cook_api_failed",{reason:e?.code==="timeout"?"timeout":"request_failed"});}finally{inFlight=false;submitButton.disabled=false;submitButton.textContent="Подобрать блюда →";retry.disabled=false;}}
  form.addEventListener("submit",e=>{e.preventDefault();run()});retry.addEventListener("click",()=>{metric("recipes_regenerated",{request_id:currentRequestId||""});run()});
  // Prefill from recipe guides; let the user confirm portions/time before consuming a request.
  const qs=new URLSearchParams(window.location.search);
  let incoming=qs.get("ingredients");
  if(!incoming){try{incoming=sessionStorage.getItem("zhitpro_food_prefill")}catch(e){}}
  if(incoming&&incoming.trim()){
    document.querySelector("#ingredients").value=normalizeProducts([...split(ingredientBox.value),...split(incoming)]).join(", ").slice(0,1000);savePantry();renderPantry();
    const requestedTime=Number(qs.get("max_time"));
    if(requestedTime>0){
      const options=[...document.querySelectorAll("#max-time-choices button[data-value]")].filter(b=>b.dataset.value!=="");
      const option=options.reduce((best,b)=>Math.abs(Number(b.dataset.value)-requestedTime)<Math.abs(Number(best.dataset.value)-requestedTime)?b:best,options[0]);
      option?.click();
    }
    try{sessionStorage.removeItem("zhitpro_food_prefill")}catch(e){}
    status.textContent="Продукты перенесены. Проверьте порции и время, затем подберите блюда." ;
  }
})();