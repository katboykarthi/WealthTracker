// Render the same original wallet mark for all application launchers.
const { chromium } = require("playwright");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [name, size, radius] of [["192", 192, 112], ["512", 512, 112], ["maskable", 512, 0]]) {
      const page = await browser.newPage({ viewport: { width: size, height: size } });
      await page.setContent(`<body style="margin:0"><svg viewBox="0 0 512 512" width="${size}" height="${size}">
        <rect width="512" height="512" rx="${radius}" fill="#215c38"/>
        <path d="M116 218Q109 189 144 177L312 116Q346 104 352 144L368 224Z" fill="#e0f59e"/>
        <rect x="102" y="182" width="304" height="196" rx="39" fill="#b1f4be"/>
        <rect x="276" y="232" width="146" height="90" rx="41" fill="#215c38" stroke="#b1f4be" stroke-width="12"/>
        <circle cx="326" cy="277" r="16" fill="#e0f59e"/>
      </svg>`);
      await page.screenshot({ path: path.join(__dirname, "../public/wallet-" + name + ".png"), omitBackground: true });
      await page.close();
    }
  } finally { await browser.close(); }
})();
