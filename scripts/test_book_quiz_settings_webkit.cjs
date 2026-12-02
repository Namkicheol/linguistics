const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage();
    const url = pathToFileURL(path.resolve(__dirname, '../book-ox-cards/concepts/example-ox.html')).href;
    await page.goto(url + '?bank=school&level=exam');
    const question = await page.locator('#question').innerText();
    const title = await page.locator('#page-title').innerText();
    const home = await page.locator('#book-home').getAttribute('href');
    await page.locator('#setup > summary').click();
    await page.locator('[data-book="general"]').click();
    assert.equal(await page.locator('#start').isDisabled(), true);
    assert.match(await page.locator('#mode-help').innerText(), /확인된 기출 문항이 없습니다/);
    assert.equal(await page.locator('#question').innerText(), question);
    assert.equal(await page.locator('#page-title').innerText(), title);
    assert.equal(await page.locator('#book-home').getAttribute('href'), home);
    await page.locator('input[name="level"][value="detail"]').check();
    assert.equal(await page.locator('#start').isDisabled(), false);
    assert.equal(await page.locator('#page-title').innerText(), title);
    await page.locator('#setup > summary').click();
    await page.locator('#setup > summary').click();
    assert.equal(await page.locator('#bank').inputValue(), 'school');
    assert.equal(await page.locator('input[name="level"]:checked').inputValue(), 'exam');
    assert.equal(await page.locator('#question').innerText(), question);
    console.log('PASS: empty exam scope, draft switching, and cancelled settings');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
