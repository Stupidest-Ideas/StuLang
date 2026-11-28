'use strict';

module.exports = {
  testDir: './tests/browser',
  timeout: 30000,
  use: { headless: true },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        ...(process.env.STU_BROWSER_CHANNEL
          ? { channel: process.env.STU_BROWSER_CHANNEL }
          : {}),
      },
    },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
};
