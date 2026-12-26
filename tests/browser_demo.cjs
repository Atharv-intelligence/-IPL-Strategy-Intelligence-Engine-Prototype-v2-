// Optional end-to-end check. Run with Playwright and Chrome installed.
const assert = require("node:assert/strict");
const {resolve} = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

async function check(browser, width) {
  const page = await browser.newPage({offline: true, viewport: {width, height: 900}});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(resolve(__dirname, "../docs/index.html")).href);
  const text = id => page.locator("#" + id).innerText();
  const select = (id, value) => page.selectOption("#" + id, value);
  const cutoff = value => page.locator("#minimum").fill(String(value));
  const noOverflow = async () => assert.ok(await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  ));

  assert.match(await text("insight"), /39.37/);
  assert.match(await text("sensitivity"), /order holds/);
  await noOverflow();
  await page.click("#availability summary");
  await page.click("#usePair");
  await select("candidate", "PV Tambe");
  await page.click("#add");
  assert.equal(await page.locator("#first").inputValue(), "RA Jadeja");
  assert.equal(await page.locator("#second").inputValue(), "A Mishra");
  assert.match(await text("leaders"), /PV Tambe \(3\.70\) Small sample\s+Runs 38 · Balls 27 · Matches 4 · Dismissals 1/);
  await noOverflow();
  await cutoff(28);
  assert.equal(await page.locator("#leaders .small").count(), 0);
  assert.match(await text("excluded"), /PV Tambe \(27\)/);
  await page.click("#example");
  assert.match(await text("leaders"), /A Mishra \(110.87/);
  assert.match(await text("leaders"), /RA Jadeja \(6.82/);
  assert.match(await text("sensitivity"), /match 410 reverses/);
  await page.click("#availability summary");
  await select("candidate", "PP Chawla");
  await page.click("#add");
  assert.match(await text("leaders"), /PP Chawla \(8.33/);
  assert.equal(await page.locator("#list tbody tr").count(), 3);
  await page.getByRole("button", {name: "Remove PP Chawla"}).click();
  assert.match(await text("leaders"), /RA Jadeja \(6.82/);
  await noOverflow();

  await cutoff(45);
  assert.match(await text("excluded"), /RA Jadeja \(44\)/);
  assert.equal(await page.locator("#two").isVisible(), false);
  assert.equal(await page.locator("#sensitivity").isVisible(), false);
  await cutoff(47);
  assert.match(await text("insight"), /No selected bowler/);
  assert.match(await text("reference"), /146.90/);
  assert.equal(await page.locator("#leaders").isVisible(), false);
  await page.click("#reset");
  await select("innings", "2");
  await page.click("#availability summary");
  await page.click("#usePair");
  assert.match(await text("leaders"), /RA Jadeja \(97.37/);
  assert.match(await text("reference"), /126.25/);
  await page.click("#clear");
  assert.equal(await page.locator("#first").inputValue(), "A Mishra");
  await page.click("#example");
  await page.click("#availability summary");
  await page.click("#clear");
  for (const name of ["AR Patel", "Harbhajan Singh"]) {
    await select("candidate", name);
    await page.click("#add");
  }
  assert.match(await text("leaders"), /Harbhajan Singh \(100\.00\)/);
  assert.match(await text("leaders"), /AR Patel \(100\.00\) Small sample/);
  assert.match(await text("leaders"), /AR Patel \(16\.67\) Small sample/);
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Passed offline at " + width + "px");
}

(async () => {
  const browser = await chromium.launch({channel: "chrome"});
  try {
    for (const width of [390, 1280]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
