const { test, expect } = require('@playwright/test');
const apiPattern = '**/food';
const suggestions = [
 {name:'Курица с рисом',cooking_time:30,servings:3,description:'Сытный ужин.',have:['курица','рис'],missing:['морковь','помидоры'],ingredients:['Курица','Рис','Морковь','Помидоры'],steps:['Нарежьте курицу.','Потушите с рисом.'],leftovers:['рис']},
 {name:'Рисовая запеканка',cooking_time:25,servings:3,description:'Простое блюдо.',have:['рис'],missing:['сыр'],ingredients:['Рис','Сыр'],steps:['Смешайте продукты.','Запекайте.']},
 {name:'Овощи с курицей',cooking_time:25,servings:3,description:'Быстрый вариант.',have:['курица'],missing:['морковь'],ingredients:['Курица','Морковь'],steps:['Подготовьте овощи.','Обжарьте всё вместе.']}
];
async function mockApi(page,status=200,body={request_id:'e2e-request',suggestions}){
 const requests=[];
 await page.route(apiPattern,async route=>{requests.push(route.request().postDataJSON());await route.fulfill({status,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(body)})});
 return requests;
}
test.beforeEach(async({page})=>{
 await page.route('https://mc.yandex.ru/**',route=>route.fulfill({status:200,body:''}));
 await page.route('https://api.zhitproshche.ru/**',route=>route.abort());
});
test('единая форма, реальные кнопки, отсутствие переполнения',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const width of [320,375,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});await page.goto('/prigotovit/');
  await expect(page.locator('#food-form')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('main img').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()})));
  expect(await page.locator('main img').evaluateAll(imgs=>imgs.every(i=>i.naturalWidth>0))).toBeTruthy();
 }
 expect(errors).toEqual([]);
});
test('продукты: добавить, снять выбор, ручной ввод и сохранение',async({page})=>{
 await page.goto('/prigotovit/');
 const chicken=page.locator('[data-product="курица"]'),rice=page.locator('[data-product="рис"]');
 await chicken.click();await rice.click();await expect(chicken).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#ingredients')).toHaveValue('курица, рис');
 await chicken.click();await expect(chicken).toHaveAttribute('aria-pressed','false');
 await page.locator('#ingredients').fill('рис, морковь');await expect(rice).toHaveAttribute('aria-pressed','true');
 await page.reload();await expect(page.locator('#ingredients')).toHaveValue('рис, морковь');
});
test('порции и время передаются в API вместе с продуктами и исключениями',async({page})=>{
 const requests=await mockApi(page);await page.goto('/prigotovit/');
 await page.locator('[data-product="курица"]').click();await page.locator('[data-product="рис"]').click();
 await page.locator('[data-delta="1"]').click();await expect(page.locator('output')).toHaveText('3');
 await page.locator('#max-time-choices [data-value="30"]').click();
 await page.locator('#excluded').fill('лук');
 await page.locator('#food-form button[type=submit]').click();
 await expect(page.locator('.dish-card')).toHaveCount(3);
 expect(requests).toHaveLength(1);
 expect(requests[0]).toMatchObject({ingredients:['курица','рис'],people:3,max_time:30,excluded:['лук'],source_page:'prigotovit'});
 await page.locator('.recipe-open').first().click();
 await expect(page.locator('#recipe-detail')).toContainText('Ингредиенты');
 await expect(page.locator('#recipe-detail ol li')).toHaveCount(2);
 await expect(page.locator('#recipe-detail')).not.toContainText('лук');
 await page.locator('.recipe-back').click();await expect(page.locator('#results')).toBeVisible();
});
test('порции ограничены 1–20; неважно передаётся как null',async({page})=>{
 const requests=await mockApi(page);await page.goto('/prigotovit/');
 const minus=page.locator('[data-delta="-1"]'),plus=page.locator('[data-delta="1"]');
 await minus.click();await expect(minus).toBeDisabled();
 for(let i=1;i<20;i++)await plus.click();await expect(plus).toBeDisabled();
 await page.locator('[data-product="рис"]').click();
 await page.locator('#max-time-choices [data-value="10"]').click();
 await page.locator('#max-time-choices [data-value=""]').click();
 await page.locator('#food-form button[type=submit]').click();await expect(page.locator('.dish-card')).toHaveCount(3);
 expect(requests[0]).toMatchObject({people:20,max_time:null});
});
test('продукты из SEO-формы переносятся без автоматического расхода запроса',async({page})=>{
 const requests=await mockApi(page);
 await page.goto('/prigotovit/?ingredients=%D1%80%D0%B8%D1%81&max_time=15');
 await expect(page.locator('#ingredients')).toHaveValue('рис');
 await expect(page.locator('#max-time-choices [data-value="15"]')).toHaveAttribute('aria-pressed','true');
 expect(requests).toHaveLength(0);
 await page.locator('#food-form button[type=submit]').click();await expect(page.locator('.dish-card')).toHaveCount(3);
 expect(requests[0].max_time).toBe(15);
});
test('покупки переносятся и лимит не открывает платёж автоматически',async({page})=>{
 await mockApi(page);await page.goto('/prigotovit/');
 await page.locator('[data-product="рис"]').click();await page.locator('#food-form button[type=submit]').click();
 await page.locator('.add-missing').first().click();await expect(page).toHaveURL(/\/spisok-pokupok\//);
 await expect(page.locator('#shopping-items li')).toHaveCount(2);
 await page.unroute(apiPattern);await mockApi(page,429,{error:'daily_limit'});
 await page.goto('/prigotovit/');await page.locator('#food-form button[type=submit]').click();
 await expect(page.locator('#status')).toContainText('Бесплатный лимит исчерпан');
 await expect(page.locator('#status a')).toHaveAttribute('href',/\/podpiska\//);
 await expect(page).toHaveURL(/\/prigotovit\//);
});
