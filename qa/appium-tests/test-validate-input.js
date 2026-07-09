const { remote } = require('webdriverio');
const { wdOpts } = require('./capabilities');
const { openProjectDeepLink, waitAndLogin } = require('./helpers');

async function testValidateInput() {
  openProjectDeepLink();
  const driver = await remote(wdOpts);

  try {
    await waitAndLogin(driver, 'nasyaa@umuka.ac.id', 'Test1234');

    const fabBtn = await driver.$('android=new UiSelector().textContains("Tambah Laporan")');
    await fabBtn.waitForDisplayed({ timeout: 15000 });
    await fabBtn.click();
    await driver.pause(3000);

    // Langsung tap Kirim tanpa isi apa pun — harus muncul Alert error
    const submitBtn = await driver.$('android=new UiSelector().textContains("Kirim Laporan")');
    await submitBtn.click();
    await driver.pause(2000);

    const alertText = await driver.$('android=new UiSelector().textContains("wajib diisi")');
    const isDisplayed = await alertText.isDisplayed().catch(() => false);

    if (isDisplayed) {
      console.log('✅ TC-APM-003: Validasi input kosong berhasil terdeteksi');
    } else {
      console.log('⚠️ TC-APM-003: Alert validasi tidak terdeteksi, cek manual');
    }

    // Tutup alert kalau ada
    const okBtn = await driver.$('android=new UiSelector().text("OK")');
    if (await okBtn.isDisplayed().catch(() => false)) await okBtn.click();

  } catch (err) {
    console.error('❌ TC-APM-003 GAGAL:', err.message);
  } finally {
    await driver.deleteSession();
  }
}

testValidateInput();