const { readFile } = require('node:fs/promises');
const { expect, test } = require('@playwright/test');

test('exports save data from the running game', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  const response = await page.goto('/');
  expect(response && response.ok()).toBeTruthy();

  await page.waitForFunction(() => {
    const Engine = document.querySelector('#game-frame')?.contentWindow?.Engine;
    return typeof Engine?.isWebGLAvailable === 'function';
  }, null, { timeout: 15_000 });
  expect(await page.evaluate(() => {
    const Engine = document.querySelector('#game-frame').contentWindow.Engine;
    return Engine.isWebGLAvailable();
  })).toBe(true);

  await page.waitForFunction(() => {
    const gameDocument = document.querySelector('#game-frame')?.contentDocument;
    const runtime = gameDocument?.defaultView?.engine?.rtenv;
    const notice = gameDocument?.getElementById('status-notice');
    const loading = gameDocument && ['status-progress', 'status-indeterminate']
      .some(id => gameDocument.getElementById(id)?.style.display !== 'none');
    return runtime?.calledRun === true && (!loading || notice?.style.display === 'block');
  }, null, { timeout: 220_000 });

  const hasSaveFilesystem = await page.evaluate(() => {
    const gameDocument = document.querySelector('#game-frame').contentDocument;
    const runtime = gameDocument.defaultView.engine.rtenv;
    const notice = gameDocument.getElementById('status-notice');
    if (notice.style.display === 'block') throw new Error(notice.innerText);
    const FS = runtime.FS;
    return FS && ['readdir', 'readFile', 'writeFile', 'lookupPath', 'mkdirTree']
      .every(name => typeof FS[name] === 'function');
  });
  expect(hasSaveFilesystem, 'The running game must expose its save filesystem to the save panel')
    .toBeTruthy();

  const fixture = '{"source":"codespaces browser test","value":42}\n';
  const fixturePath = '/userfs/codespaces-export-test.json';
  await page.evaluate(({ path, contents }) => {
    const FS = document.querySelector('#game-frame').contentWindow.engine.rtenv.FS;
    FS.mkdirTree('/userfs');
    FS.writeFile(path, new TextEncoder().encode(contents));
  }, { path: fixturePath, contents: fixture });

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export Save' }).click()
  ]);
  expect(await download.failure()).toBeNull();
  expect(download.suggestedFilename()).toMatch(
    /^brotato-save-\d{4}-\d{2}-\d{2}-\d{6}-\d{3}\.json$/
  );

  const downloadedFile = await download.path();
  expect(downloadedFile).not.toBeNull();
  const payload = JSON.parse(await readFile(downloadedFile, 'utf8'));
  expect(payload).toMatchObject({ version: 1, app: 'brotato-web' });
  expect(Array.isArray(payload.files)).toBe(true);

  const exportedFixture = payload.files.find(file => file.path === fixturePath);
  expect(exportedFixture).toBeDefined();
  expect(Buffer.from(exportedFixture.data, 'base64').toString('utf8')).toBe(fixture);
  await expect(page.locator('#save-panel-status'))
    .toHaveText(`Exported ${payload.files.length} saved file(s).`);
  expect(pageErrors).toEqual([]);
});
