const { remote } = require('webdriverio');
const { wdOpts } = require('./capabilities');
const { openProjectDeepLink, waitAndLogin } = require('./helpers');

async function testAddReport() {
  openProjectDeepLink();
  const driver = await remote(wdOpts);

  try {
    await waitAndLogin(driver, 'nasyaa@umuka.ac.id', 'Test1234'); // ganti sesuai akun mahasiswa aktif

    const fabBtn = await driver.$('android=new UiSelector().textContains("Tambah Laporan")');
    await fabBtn.waitForDisplayed({ timeout: 15000 });
    await fabBtn.click();
    await driver.pause(3000);

    const titleInput = await driver.$('android=new UiSelector().className("android.widget.EditText").instance(0)');
    await titleInput.waitForDisplayed({ timeout: 10000 });
    await titleInput.setValue('Laporan Test Appium');

    // Pilih kategori
    const categoryPicker = await driver.$('android=new UiSelector().textContains("Pilih kategori")');
    await categoryPicker.click();
    await driver.pause(1000);
    const categoryOption = await driver.$('android=new UiSelector().text("Infrastruktur")');
    await categoryOption.click();
    await driver.pause(1000);

    // Ambil lokasi
    const locBtn = await driver.$('android=new UiSelector().textContains("Ambil Koordinat")');
    await locBtn.click();
    await driver.pause(5000);

    // Kirim
    const submitBtn = await driver.$('android=new UiSelector().textContains("Kirim Laporan")');
    await submitBtn.click();
    await driver.pause(3000);

    console.log('✅ TC-APM-001: Tambah laporan berhasil dijalankan');
  } catch (err) {
    console.error('❌ TC-APM-001 GAGAL:', err.message);
  } finally {
    await driver.deleteSession();
  }
}

testAddReport();