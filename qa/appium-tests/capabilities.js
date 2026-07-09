const capabilities = {
  platformName: 'Android',
  'appium:automationName': 'UiAutomator2',
  'appium:udid': '192.168.1.2:43389',
  'appium:appPackage': 'host.exp.exponent',
  'appium:appActivity': 'host.exp.exponent.experience.HomeActivity',
  'appium:noReset': true,
  'appium:newCommandTimeout': 120,
  'appium:ignoreHiddenApiPolicyError': true,
};

const wdOpts = {
  hostname: 'localhost',
  port: 4723,
  logLevel: 'info',
  capabilities,
};

module.exports = { wdOpts };