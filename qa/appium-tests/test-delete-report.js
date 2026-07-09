const { remote } = require('webdriverio');
const { wdOpts } = require('./capabilities');
const { openProjectDeepLink, waitAndLogin } = require('./helpers');

async function testDeleteReport() {
  openProjectDeepLink();
  const driver = await remote(wdOpts);

  try {
    await waitAndLogin(driver, 'nasyaa@umuka.ac.id', 'Test1234');

    const deleteBtn = await driver.$('android=new UiSelector().textContains("Hapus")');
    await deleteBtn.waitForDisplayed({ timeout: 15000 });
    await deleteBtn.click();
    await driver.pause(1500);

    const confirmBtn = await driver.$('android=new UiSelector().text("Hapus")');
    await confirmBtn.click();
    await driver.pause(3000);

    console.log('✅ TC-APM-002: Hapus laporan berhasil dijalankan');
  } catch (err) {
    console.error('❌ TC-APM-002 GAGAL:', err.message);
  } finally {
    await driver.deleteSession();
  }
}

testDeleteReport();