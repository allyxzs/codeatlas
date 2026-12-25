const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  for (const fallback of [false, true]) {
    const browser = await chromium.launch({
      ...(process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : { channel: "chrome" }),
      args: [fallback ? "--disable-webgl" : "--enable-unsafe-swiftshader"],
    });
    try {
      const p = await browser.newPage({
        offline: true,
        viewport: { width: 1366, height: 768 },
      });
      p.setDefaultTimeout(5000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(String(e)));
      await p.goto(
        require("node:url").pathToFileURL(process.cwd() + "/orbit.atlas.html")
          .href,
      );
      assert.match(
        await p.locator("#status").innerText(),
        fallback ? /Canvas/ : /WebGL/,
      );
      assert.equal(await p.locator(".building").count(), 24);
      assert.equal(await p.locator(".district").count(), 5);
      assert.equal(await p.locator(".signal").count(), 9);
      const snapshot = JSON.parse(await p.locator("#snapshot").textContent());
      await p.locator(".primary").click();
      assert.equal(await p.locator(".node").count(), 8);
      await p.locator("[data-act=plus]").click();
      assert.equal(await p.locator("#zoom").innerText(), "125%");
      await p.keyboard.press("0");
      assert.equal(await p.locator("#zoom").innerText(), "100%");
      await p.keyboard.press("/");
      await p.keyboard.type("checkout.ts");
      await p.keyboard.press("Enter");
      await p.keyboard.press("3");
      assert.equal(await p.locator(".node").count(), 9);
      await p.locator('.node[data-sym="13"]').click();
      assert.match(await p.locator(".node.active").innerText(), /priceCart/);
      await p.locator("[data-act=back]").click();
      assert.match(await p.locator(".node.active").innerText(), /checkout/);
      const [download] = await Promise.all([
        p.waitForEvent("download"),
        p.locator("[data-act=export]").click(),
      ]);
      assert.deepEqual(
        JSON.parse(fs.readFileSync(await download.path())),
        snapshot,
      );
      await p.setViewportSize({ width: 390, height: 840 });
      await p.locator('nav [data-mode="0"]').click();
      await p.locator(".district[title=workers]").click();
      assert.match(await p.locator("#detail .path").innerText(), /workers/);
      await p.locator("#inspector [data-act=right]").click();
      await p.locator(".toolbar [data-act=left]").click();
      assert(await p.locator("#explorer").isVisible());
      await p.keyboard.press("Escape");
      assert(!(await p.locator("#explorer").isVisible()));
      assert.deepEqual(errors, []);
      console.log(
        fallback ? "Canvas" : "WebGL",
        "PASS offline, zoom, keyboard, search, graph, history, exported data and mobile drawers",
      );
    } finally {
      await browser.close();
    }
  }
})();
