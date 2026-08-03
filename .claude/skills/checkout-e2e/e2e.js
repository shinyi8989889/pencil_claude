// 固定流程結帳 E2E 測試（不開放參數覆寫）。
// 登入 -> 清空購物車 -> 加入 1 品項 -> 結帳(收件人 Nicole) -> 綠界網路ATM -> 台灣土地銀行 -> 付款成功
// 執行方式見同目錄 SKILL.md。
const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:3001';
const SHOT_PATH = process.env.SHOT_PATH || './output/latest-paid.png';

(async () => {
  // 螢幕 1280x720（WSLg 虛擬顯示器），視窗靠右 50%：寬 640、滿高、x 偏移 640
  const browser = await chromium.launch({
    headless: false,
    slowMo: 200,
    args: ['--window-position=640,0', '--window-size=640,720'],
  });
  const context = await browser.newContext({ viewport: { width: 624, height: 648 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);

  // 1. 開啟首頁
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

  // 2. 登入
  await page.getByRole('link', { name: '登入' }).click();
  await page.waitForTimeout(500);
  await page.getByPlaceholder('請輸入 Email').fill('admin@hexschool.com');
  await page.getByPlaceholder('請輸入密碼').fill('12345678');
  await page.locator('button[type="submit"]', { hasText: '登入' }).click();
  await page.waitForTimeout(1500);

  // 2.5 清空既有購物車，確保只加入 1 個品項
  await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  for (let i = 0; i < 10; i += 1) {
    const removeBtn = page.getByLabel('移除').first();
    if (!(await removeBtn.isVisible().catch(() => false))) break;
    await removeBtn.click();
    await page.getByRole('button', { name: '確認移除' }).click();
    await page.waitForTimeout(500);
  }

  // 3. 回首頁加入一個品項到購物車
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const addBtn = page.getByLabel('加入購物車').first();
  await addBtn.waitFor({ state: 'visible' });
  await addBtn.click();
  await page.waitForTimeout(1000);

  // 4. 前往購物車
  await page.goto(`${BASE_URL}/cart`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // 5. 前往結帳
  await page.getByRole('button', { name: '前往結帳' }).click();
  await page.waitForTimeout(1000);

  await page.getByPlaceholder('請輸入收件人姓名').fill('Nicole');
  await page.getByPlaceholder('請輸入 Email').fill('nicole@example.com');
  await page.getByPlaceholder('請輸入收件地址').fill('台北市信義區花漾路1號');

  // 6. 送出訂單 -> 導向綠界
  await Promise.all([
    page.waitForURL(/payment-stage\.ecpay\.com\.tw/, { timeout: 20000 }),
    page.getByRole('button', { name: /確認送出訂單|處理中/ }).click(),
  ]);
  await page.waitForTimeout(2000);

  // 7. 選擇「網路ATM」付款方式
  await page.locator('#liWebATM').click();
  await page.waitForTimeout(800);

  // 8. 選擇「台灣土地銀行」
  await page.selectOption('#selWebATMBank', '10001@2010@WebATM_LAND');
  await page.waitForTimeout(500);

  // 9. 送出，前往付款
  await page.locator('#WebATMPaySubmit').click();
  await page.waitForTimeout(1000);

  // 10. 關閉銀行提醒視窗 -> 導向模擬台灣土地銀行頁面
  await page.getByRole('button', { name: /關閉|確定|確認/ }).first().click();
  await page.waitForTimeout(2000);

  // 11. 模擬銀行頁面按 Save -> 回傳綠界
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForTimeout(2000);

  // 12. 綠界付款成功頁 -> 點擊返回商店
  await page.waitForLoadState('load').catch(() => {});
  await page.locator('button, a.btn, input[type=button]').first().click().catch(() => {});

  // 13. 回到商店訂單詳情頁，截取最終「已付款」畫面
  await page.waitForURL(/localhost:3001/, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: SHOT_PATH, fullPage: true });
  console.log('SCREENSHOT', SHOT_PATH);
  console.log('FINAL_URL', page.url());

  console.log('DONE_ALL — 瀏覽器將保持開啟 15 秒供查看');
  await page.waitForTimeout(15000);
  await browser.close();
})().catch((e) => {
  console.error('ERR', e);
  process.exit(1);
});
