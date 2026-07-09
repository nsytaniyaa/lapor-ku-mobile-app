const { execSync } = require('child_process');

const DEEP_LINK = 'exp://192.168.1.5:8081';
const DEVICE = '192.168.1.2:43389';

function openProjectDeepLink() {
  execSync(
    `adb -s ${DEVICE} shell am start -a android.intent.action.VIEW -d "${DEEP_LINK}"`
  );
  console.log('Deep link dikirim, menunggu app load...');
}

async function waitAndLogin(driver, email, password) {
  // Tunggu app selesai load (bundle Metro butuh waktu)
  await driver.pause(8000);

  const emailInput = await driver.$('android=new UiSelector().className("android.widget.EditText").instance(0)');
  await emailInput.waitForDisplayed({ timeout: 20000 });
  await emailInput.setValue(email);

  const passInput = await driver.$('android=new UiSelector().className("android.widget.EditText").instance(1)');
  await passInput.setValue(password);

  const loginBtn = await driver.$('android=new UiSelector().text("Login")');
  await loginBtn.click();

  await driver.pause(4000); // tunggu navigasi ke Home
}

module.exports = { openProjectDeepLink, waitAndLogin };