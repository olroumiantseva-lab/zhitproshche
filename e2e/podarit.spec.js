const {test,expect}=require('@playwright/test');
test.beforeEach(async({page})=>{
 await page.route('https://mc.yandex.ru/**',route=>route.fulfill({status:200,body:''}));
 await page.route('https://api.zhitproshche.ru/**',route=>route.abort());
});
test('все четыре группы работают мышью и клавиатурой; точный API-контракт',async({page})=>{
 const requests=[];
 await page.route('**/gift',async route=>{
  requests.push(route.request().postDataJSON());
  await route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({ideas:[{title:'Блокнот',why:'Для заметок',price:'500 ₽',how:'В книжном магазине'}]})});
 });
 await page.goto('/podarit/');
 await page.getByRole('button',{name:'Маме',exact:true}).click();
 await page.getByRole('button',{name:'День рождения',exact:true}).focus();await page.keyboard.press('Space');
 await page.getByRole('button',{name:'1 000–3 000 ₽',exact:true}).click();
 await page.getByRole('button',{name:'Практичный',exact:true}).click();
 for(const id of ['gift-person','gift-occasion','gift-budget','gift-kind'])await expect(page.locator('#'+id+'-choices button[aria-pressed=true]')).toHaveCount(1);
 await page.locator('#gift-extra').fill('Любит сад');
 await page.locator('.gift-submit').click();
 await expect(page.locator('#gift-results')).toContainText('Блокнот');
 expect(requests).toHaveLength(1);expect(requests[0]).toMatchObject({person:'Маме',occasion:'День рождения',budget:'1 000–3 000 ₽',kind:'Практичный',extra:'Любит сад'});
 await page.getByRole('button',{name:'Очистить форму'}).click();await expect(page.locator('#gift-results')).toBeHidden();
 await expect(page.locator('#gift-person-choices [aria-pressed=true]')).toHaveCount(0);
});
test('другой получатель и примеры работают без обязательного лишнего поля',async({page})=>{
 await page.goto('/podarit/');
 await page.getByRole('button',{name:'Другому',exact:true}).click();await expect(page.locator('#gift-custom-person')).toBeVisible();
 await page.locator('#gift-custom-person').fill('Соседке');
 await page.getByRole('button',{name:'Коллеге',exact:true}).click();await expect(page.locator('#gift-custom-person')).toBeHidden();
 await page.getByRole('button',{name:'Идём в гости',exact:true}).click();
 await expect(page.locator('#gift-custom-person')).toHaveValue('Хозяевам дома');
 await expect(page.locator('#gift-occasion-choices [data-value="В гости"]')).toHaveAttribute('aria-pressed','true');
});
test('главная и подарки: размеры, изображения и рабочие переходы',async({page})=>{
 for(const width of [320,375,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  for(const path of ['/','/podarit/']){
   await page.goto(path);
   await expect(page.locator('h1')).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
   await page.locator('main img').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()})));
  }
 }
 await page.goto('/');await page.locator('#tools a[href="/podarit/"]').click();
 await expect(page.locator('#gift-form')).toBeVisible();
});
