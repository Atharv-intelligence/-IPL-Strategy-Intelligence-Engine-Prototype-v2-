// Optional end-to-end check. Run with Playwright and Chrome installed.
const assert = require("node:assert/strict");
const {resolve} = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

async function check(browser, width, demo) {
  const page = await browser.newPage({offline: true, viewport: {width, height: 900}});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(20000);
  await page.goto(demo);
  await page.evaluate(() => document.fonts.ready);
  assert.deepEqual(await page.evaluate(() => Array.from(document.fonts, face => face.status)), ["loaded", "loaded"]);
  const text = id => page.locator("#" + id).innerText();
  const select = (id, value) => page.selectOption("#" + id, value);
  const cutoff = value => page.locator("#minimum").fill(String(value));
  const noOverflow = async () => assert.ok(await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  ));
  const copyMatchup = async () => {
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
    await page.click("#copyMatchup");
    const field = page.locator("#matchupUrl");
    assert.ok(await field.isVisible());
    const url = new URL(await field.inputValue());
    assert.equal(url.origin + url.pathname, "https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/");
    await noOverflow();
    return url;
  };
  // Replay the public query against the same offline file, without a network or clipboard.
  const reopen = async url => {
    await page.goto(demo + url.search + url.hash);
    assert.ok(await page.locator("#matchupWarning").isHidden());
  };

  assert.match(await text("insight"), /32\.08/);
  assert.deepEqual(await page.locator(".score strong").allTextContents(), ["104.48", "136.56"]);
  assert.ok(await page.locator("#versus").isVisible());
  const compare = page.locator("#compareAt");
  assert.equal(await compare.isVisible(), false);
  const theme = page.locator("#themes summary");
  await theme.press("Enter");
  await page.locator('button[data-theme="sunset"]').press("Enter");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "sunset");
  assert.ok(await theme.evaluate(button => document.activeElement === button));
  await page.reload();
  assert.equal(await page.locator('#themes button[aria-pressed="true"]').textContent(), "Sunset");
  await theme.click();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".menu").isVisible(), false);
  await select("phase", "Death");
  assert.equal(await page.locator("#versus").isVisible(), false);
  assert.equal(await page.locator("#two").isVisible(), false);
  assert.match(await text("warning"), /Small sample/);
  assert.equal(await compare.innerText(), "Compare at 23 balls");
  await cutoff(26);
  for (const id of ["one", "two", "omission", "qualifiers", "evidence"]) {
    assert.equal(await page.locator("#" + id).isVisible(), false);
  }
  await page.click("#reset");
  await select("batter", "X Thalaivan Sargunam");
  assert.match(await text("tradeoff"), /minimum to 4/);
  await compare.click();
  assert.match(await text("insight"), /same rate/);
  assert.deepEqual(await page.locator(".score strong").allTextContents(), ["75.00", "75.00"]);
  await noOverflow();
  await page.click("#reset");
  await select("phase", "");
  await page.click("#refine summary");
  await select("venue", "Punjab Cricket Association IS Bindra Stadium, Mohali");
  await cutoff(5);
  await page.click("#refine summary");
  await page.click("#evidence summary");
  await noOverflow();
  if (width === 390) {
    const allOvers = await copyMatchup();
    assert.equal(allOvers.searchParams.get("log"), "1");
    await reopen(allOvers);
    assert.equal(await page.inputValue("#phase"), "");
    assert.equal(await page.inputValue("#venue"), "Punjab Cricket Association IS Bindra Stadium, Mohali");
    assert.ok(await page.locator("#log").isVisible());
  }
  await page.click("#reset");
  assert.match(await text("sensitivity"), /order holds/);
  await page.click("#omission summary");
  assert.equal(await page.locator("#omit option").count(), 34);
  await select("omit", "55");
  assert.match(await text("recalculated"), /24\.09 runs per 100 balls lower against RA Jadeja/);
  await select("omit", "388");
  assert.match(await text("recalculated"), /39\.71 runs per 100 balls lower against RA Jadeja/);
  assert.match(await text("insight"), /32\.08/);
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
  await select("first", "A Mishra");
  const reversed = await copyMatchup();
  assert.equal(reversed.hash, "#players");
  assert.deepEqual(reversed.searchParams.getAll("available").sort(), ["A Mishra", "PV Tambe", "RA Jadeja"]);
  await cutoff(29);
  assert.ok(await page.locator("#matchupUrl").isHidden());
  await reopen(reversed);
  assert.equal(await page.inputValue("#first"), "A Mishra");
  assert.equal(await page.inputValue("#second"), "RA Jadeja");
  assert.equal(await page.inputValue("#minimum"), "28");
  assert.match(await text("excluded"), /PV Tambe \(27\)/);
  assert.match(await text("leaders"), /2 of 3 qualify/);
  await page.click("#example");
  assert.match(await text("leaders"), /A Mishra \(117\.91/);
  assert.match(await text("leaders"), /A Mishra \(7\.46/);
  assert.match(await text("sensitivity"), /match 410 reverses/);
  await page.click("#availability summary");
  await select("candidate", "PP Chawla");
  await page.click("#add");
  assert.match(await text("leaders"), /PP Chawla \(8.33/);
  assert.equal(await page.locator("#list tbody tr").count(), 3);
  await page.getByRole("button", {name: "Remove PP Chawla"}).click();
  assert.match(await text("leaders"), /A Mishra \(7\.46/);
  await noOverflow();

  await cutoff(45);
  assert.match(await text("excluded"), /RA Jadeja \(44\)/);
  assert.equal(await page.locator("#omission").isVisible(), false);
  assert.equal(await page.locator("#two").isVisible(), false);
  assert.equal(await page.locator("#sensitivity").isVisible(), false);
  await cutoff(68);
  assert.match(await text("insight"), /No selected bowler/);
  assert.match(await text("reference"), /153\.48/);
  assert.equal(await page.locator("#leaders").isVisible(), false);
  const empty = await copyMatchup();
  assert.ok(!empty.searchParams.has("a") && !empty.searchParams.has("b"));
  await reopen(empty);
  assert.match(await text("insight"), /No selected bowler/);
  assert.ok(await page.locator("#one").isHidden());
  assert.equal(await compare.innerText(), "Compare at 44 balls");
  await compare.click();
  assert.match(await text("leaders"), /2 of 2 qualify/);
  assert.match(await text("reference"), /153\.48/);
  await page.click("#reset");
  await select("innings", "2");
  await page.click("#availability summary");
  await page.click("#usePair");
  assert.match(await text("leaders"), /RA Jadeja \(97.37/);
  await theme.click();
  await page.locator('button[data-theme="day"]').click();
  assert.equal(await page.locator("#innings").inputValue(), "2");
  assert.match(await text("leaders"), /RA Jadeja \(97.37/);
  await noOverflow();
  assert.match(await text("reference"), /126\.85/);
  await page.click("#clear");
  assert.equal(await page.locator("#first").inputValue(), "A Mishra");
  await page.click("#reset");
  await page.click("#availability summary");
  for (const name of ["RD Chahar", "AR Patel"]) {
    await select("candidate", name);
    await page.click("#add");
  }
  assert.match(await text("leaders"), /AR Patel \(100\.00\)/);
  assert.match(await text("leaders"), /RD Chahar \(100\.00\)/);
  assert.equal(await page.locator("#first").inputValue(), "AR Patel");
  await page.goto(demo + "?example=watson#omission");
  assert.equal(await page.locator("#omit").isVisible(), true);
  assert.equal(await page.locator("#omit").inputValue(), "410");
  assert.match(await text("recalculated"), /RA Jadeja · 40 off 37 · Strike rate 108\.11/);
  assert.match(await text("recalculated"), /9\.80 runs per 100 balls lower against RA Jadeja/);
  await select("omit", "261");
  assert.match(await text("recalculated"), /27\.54 runs per 100 balls lower against A Mishra/);
  await noOverflow();
  await select("omit", "533");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: {writeText: async value => { window.copied = value; }}
  }));
  await page.click("#copyMatchup");
  const watsonLink = new URL(await page.evaluate(() => window.copied));
  assert.equal(watsonLink.hash, "#omission");
  assert.equal(watsonLink.searchParams.get("omit"), "533");
  assert.match(await text("matchupStatus"), /copied/i);
  await select("omit", "410");
  assert.equal(await text("matchupStatus"), "");
  await reopen(watsonLink);
  assert.equal(await page.inputValue("#batter"), "SR Watson");
  assert.equal(await page.inputValue("#omit"), "533");
  assert.match(await text("omitContext"), /SR Watson · Middle overs/);
  assert.match(await text("originalResult"), /11\.64 fewer runs per 100 balls against A Mishra/);
  assert.match(await text("omittedFigures"), /RA Jadeja · 19 off 11/);
  assert.ok(await page.locator("#omit").isVisible());
  assert.match(await text("recalculated"), /RA Jadeja · 38 off 33 · Strike rate 115\.15/);

  await page.click("#reset");
  await select("innings", "2");
  await page.click("#refine summary");
  await select("season", "2016");
  await select("venue", "M Chinnaswamy Stadium");
  await cutoff(8);
  await page.click("#omission summary");
  assert.equal(await page.locator("#omit").inputValue(), "611");
  assert.equal((await text("recalculated")).match(/No balls left to compare/g).length, 2);
  await reopen(await copyMatchup());
  assert.equal(await page.inputValue("#season"), "2016");
  assert.equal(await page.inputValue("#venue"), "M Chinnaswamy Stadium");
  assert.equal(await page.inputValue("#innings"), "2");
  assert.equal(await page.inputValue("#omit"), "611");
  await page.click("#teamView");
  await page.locator("#teamLab").waitFor();
  assert.equal(await page.inputValue("#teamSeason"), "2025");
  assert.ok(await page.locator("#scenarioWarning").isHidden());
  if (width === 390) {
    for (const [key, value] of [["minimum", "50"], ["omit", "1473511"], ["a", "Unknown"], ["b", "A Mishra"],
                                ["available", "Unknown"], ["minimum", "201"]]) {
      const invalid = new URL(watsonLink);
      invalid.searchParams.set(key, value);
      await page.goto(demo + invalid.search + invalid.hash);
      assert.ok(await page.locator("#matchupWarning").isVisible());
      assert.equal(await page.inputValue("#batter"), "V Kohli");
      assert.match(await text("insight"), /32\.08/);
    }
  }
  await page.goto(demo + "?season=2025");
  assert.equal(await page.locator("#minimum").inputValue(), "24");
  assert.equal(await page.locator("#one").isVisible(), false);
  assert.equal(await compare.innerText(), "Compare at 20 balls");
  assert.match(await text("warning"), /Small sample/);
  await noOverflow();
  await select("phase", "");
  assert.equal(await page.locator("#minimum").inputValue(), "24");
  // The largest record is 23 balls, which would still leave only Chahal.
  await cutoff(23);
  assert.match(await text("insight"), /Only YS Chahal qualifies/);
  assert.equal(await compare.innerText(), "Compare at 20 balls");
  await compare.press("Enter");
  assert.equal(await page.locator("#minimum").inputValue(), "20");
  assert.equal(await page.locator("#season").inputValue(), "2025");
  assert.equal(await page.locator("#phase").inputValue(), "");
  assert.equal(await page.locator("#first").inputValue(), "YS Chahal");
  assert.equal(await page.locator("#second").inputValue(), "PWH de Silva");
  assert.ok(await page.locator("#first").evaluate(el => el === document.activeElement));
  assert.equal(await compare.isVisible(), false);
  assert.deepEqual(await page.locator(".score strong").allTextContents(), ["152.17", "135.00"]);
  assert.match(await text("warning"), /Small sample/);
  await noOverflow();

  await select("phase", "Middle");
  await cutoff(24);
  await select("batter", "SA Yadav");
  assert.match(await text("tradeoff"), /minimum to 17 balls to include 5 bowlers/);
  await compare.click();
  assert.equal(await page.locator("#list tbody tr").count(), 5);
  await select("batter", "Akash Madhwal");
  assert.equal(await compare.innerText(), "Compare at 1 ball");
  await select("batter", "BKG Mendis");
  assert.equal(await compare.isVisible(), false);
  assert.match(await text("tradeoff"), /1 ball from MJ Santner/);
  await select("batter", "X Thalaivan Sargunam");
  assert.equal(await compare.isVisible(), false);
  assert.equal(await page.locator("#warning").isVisible(), false);
  assert.match(await text("insight"), /No balls faced/);

  await select("batter", "V Kohli");
  await page.click("#availability summary");
  for (const name of ["RA Jadeja", "A Mishra", "MJ Santner"]) {
    await select("candidate", name);
    await page.click("#add");
    assert.equal(await compare.isVisible(), name === "MJ Santner");
  }
  assert.equal(await compare.innerText(), "Compare at 13 balls");
  await compare.click();
  assert.match(await text("excluded"), /A Mishra \(0\)/);
  assert.match(await text("leaders"), /2 of 3 qualify/);
  assert.match(await text("reference"), /132\.02/);
  await noOverflow();

  await page.goto(demo + "?season=2025&minimum=20");
  assert.equal(await text("matches"), "1,169");
  assert.equal(await text("years"), "2008–2025");
  assert.equal(await page.locator("#season option").count(), 19);
  assert.equal(await page.locator("#season").inputValue(), "2025");
  assert.equal(await page.locator("#minimum").inputValue(), "20");
  assert.match(await text("context"), /12 matches/);
  assert.deepEqual(await page.locator(".score strong").allTextContents(), ["135.00", "120.00"]);
  await page.click("#evidence summary");
  assert.match(await text("log"), /2025-06-03/);
  assert.match(await text("log"), /1473511/);
  await noOverflow();
  await page.click("#reset");
  assert.equal(await page.locator("#season").inputValue(), "");
  assert.match(await text("context"), /183 matches/);

  const contains = async (id, ...values) => {
    const content = await text(id);
    for (const value of values) assert.ok(content.includes(value), `Missing ${value} in ${id}: ${content}`);
  };
  const bengaluru = "Royal Challengers Bengaluru";
  const punjab = "Punjab Kings";
  await page.click("#teamView");
  await page.locator("#teamLab").waitFor();
  assert.equal(await page.locator("#playerLab").isVisible(), false);
  assert.equal(await page.locator("#teamSeason").inputValue(), "2025");
  assert.equal(await page.locator("#batFirst").inputValue(), bengaluru);
  assert.equal(await page.locator("#chasing").inputValue(), punjab);
  assert.equal(await page.locator(`#chasing option:enabled[value="${bengaluru}"]`).count(), 0);
  await contains("phasePlot", "9.35", "8.21", "9.63");
  await contains("planTitle", "16–20");
  await contains("planDetail", "9.52", "8.66");
  await select("bowlingPhase", "Powerplay");
  await page.click("#reviewBowlers");
  assert.equal(await page.locator("#bowlingPhase").inputValue(), "Death");
  await contains("bowlingContext", punjab, "First innings", "All opponents");
  await contains("economyLead", "Arshdeep Singh");
  await contains("economyDetail", "9.48", "62 balls in 6 matches");
  await contains("wicketDetail", "14.52");
  await noOverflow();
  if (width < 960) {
    await page.click('a[href="#simulator"]');
    assert.ok(await page.locator("#simulator").isVisible());
    await page.click('a[href="#teamSetup"]');
  }
  await page.click("#teamEvidence summary");
  await contains("phaseTable", "449", "288", "345", "252");
  await noOverflow();
  await page.click("#inningsTwo");
  await contains("phasePlot", "8.69", "8.19");
  const runRates = await text("phasePlot");
  await select("phaseMetric", "wickets");
  assert.notEqual(await text("phasePlot"), runRates);
  await select("phaseMetric", "dots");
  assert.match(await text("phasePlot"), /%/);

  // Changing the chart must not resample the match or reverse the batting order.
  await contains("outcome", "2,250", "2,690", "60");
  await contains("rangeSummary", "154", "187", "215");
  await contains("rangeCheck", "40 of 61");
  assert.ok(await page.locator("#rangeCheck").isVisible());
  await contains("sampleLegend", "175/7", "180/3");
  await page.click("#overLog summary");
  await contains("scoreTable", "175/7", "180/3");
  await noOverflow();
  await page.click("#targetChase");
  assert.ok(await page.locator("#rangeCheck").isHidden());
  const target = page.locator("#targetRuns");
  assert.equal(await target.inputValue(), "191");
  await contains("outcome", "2,462", "2,441", "97");
  await contains("rangeSummary", "Target 181", "Target 191", "Target 201");
  for (const invalid of ["", "0", "191.5", "401"]) {
    await target.fill(invalid);
    assert.equal(await page.locator("#simError").isVisible(), true);
    assert.equal(await page.locator("#simulation").isVisible(), false);
    assert.ok(await page.locator("#copyScenario").isDisabled());
  }
  await target.fill("180");
  assert.equal(await page.locator("#simError").isVisible(), false);
  assert.equal(await page.locator("#simulation").isVisible(), true);
  await contains("outcome", "3,456");
  await target.fill("200");
  await contains("outcome", "1,658");
  const initialSeed = await text("seedLabel");
  await page.click("#rerun");
  assert.notEqual(await text("seedLabel"), initialSeed);
  await page.click("#swapTeams");
  assert.equal(await page.locator("#batFirst").inputValue(), punjab);
  assert.equal(await page.locator("#chasing").inputValue(), bengaluru);
  await select("teamSeason", "2019");
  assert.equal(await page.locator("#batFirst").inputValue(), "Kings XI Punjab");
  assert.equal(await page.locator("#chasing").inputValue(), "Royal Challengers Bangalore");
  await contains("teamContext", "2019");
  await select("batFirst", "Mumbai Indians");
  await select("chasing", "Chennai Super Kings");
  await contains("simCaption", "CSK chasing 200 against MI");
  // No access to the system clipboard is needed for either path.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#inningsOne");
  await page.click("#copyScenario");
  const fallback = page.locator("#scenarioUrl");
  assert.ok(await fallback.isVisible());
  const shared = new URL(await fallback.inputValue());
  assert.equal(shared.origin + shared.pathname, "https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/");
  assert.equal(shared.hash, "#teams");
  assert.equal(shared.searchParams.has("minimum"), false);
  const snapshot = async () => Promise.all(["teamContext", "phasePlot", "simCaption", "seedLabel", "outcome", "sampleLegend"].map(text));
  const expected = await snapshot();
  await noOverflow();
  await page.click("#inningsTwo");
  assert.ok(await fallback.isHidden());
  await page.goto(demo + shared.search + shared.hash);
  assert.deepEqual(await snapshot(), expected);
  assert.equal(await page.locator("#phaseMetric").inputValue(), "dots");
  assert.equal(await target.inputValue(), "200");
  await select("teamSeason", "2008");
  assert.equal(await page.locator(`#batFirst option[value="${punjab}"]`).count(), 0);
  assert.notEqual(await page.locator("#batFirst").inputValue(), await page.locator("#chasing").inputValue());
  await noOverflow();
  await page.click("#resetTeams");
  assert.equal(await text("seedLabel"), initialSeed);
  assert.equal(await target.isVisible(), false);
  await contains("outcome", "2,250", "2,690", "60");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: {writeText: async value => { window.copied = value; }}
  }));
  await page.click("#copyScenario");
  await contains("copyStatus", "copied");
  const fullLink = new URL(await page.evaluate(() => window.copied));
  assert.equal(fullLink.searchParams.has("target"), false);
  await page.click("#rerun");
  assert.equal(await text("copyStatus"), "");
  await page.click("#playerView");
  await page.locator("#playerLab").waitFor();
  assert.match(await text("insight"), /32\.08/);
  await page.goto(demo + "?season=2025&target=191#teams");
  await contains("outcome", "2,441");
  await contains("teamContext", "Second innings");
  await page.click("#replayFinal");
  await contains("limitsTitle", "3 Jun 2025");
  await contains("requiredRate", "PBKS need 72 from 30 balls", "14.40 per over");
  await contains("simCaption", "119/4 after 15.0 overs");
  await contains("outcome", "4,573 wins", "73 ties", "354 wins");
  await contains("rangeSummary", "26.7%", "7.1%", "1.1%");
  await contains("sampleLegend", "Actual 184/7", "Simulated 180/8");
  await contains("defenceRecord", "RCB defending", "16–20", "11.28", "184 legal balls");
  await contains("reviewDefence", "over 16");
  await page.click("#reviewChases");
  await page.waitForURL("**#chaseCheck");
  await contains("replaySummary", "26 of 55 targets");
  assert.equal(await page.inputValue("#replayMatch"), "1473511");
  await contains("replayTeamPct", "5.80%");
  await page.click('#chaseCheck a[href="#simulator"]');
  await contains("outcome", "354 wins");
  await page.click("#overLog summary");
  await contains("scoreTable", "119/4", "136/4", "144/6", "149/7", "162/7", "184/7");
  assert.equal(await page.locator("#scoreTable tbody tr").count(), 6);
  assert.deepEqual(await page.locator("#scorePlot text").allTextContents(),
    ["200", "150", "100", "15", "16", "17", "18", "19", "20"]);
  await noOverflow();
  await page.click("#inningsOne");
  await select("bowlingPhase", "Powerplay");
  await page.click("#reviewDefence");
  await contains("bowlingContext", bengaluru, "Second innings");
  assert.equal(await page.locator("#bowlingPhase").inputValue(), "Death");
  await contains("economyLead", "Yash Dayal");
  await contains("outcome", "354 wins");
  const runs = page.locator("#chaseRuns");
  const wickets = page.locator("#chaseWickets");
  const overs = page.locator("#chaseOvers");
  for (const [field, bad, good] of [
    [runs, ["", "-1", "119.5", "191"], "119"],
    [wickets, ["-1", "10", "1.5"], "4"],
    [overs, ["", "15.6", "1.20", "20", "19.9", "abc"], "15.0"],
  ]) {
    for (const value of bad) {
      await field.fill(value);
      assert.ok(await page.locator("#simError").isVisible());
      assert.ok(await page.locator("#simulation").isHidden());
      assert.ok(await page.locator("#copyScenario").isDisabled());
      assert.equal(await text("requiredRate"), "");
    }
    await field.fill(good);
    await contains("outcome", "354 wins");
  }
  await overs.fill("15.2");
  assert.ok(await page.locator("#overLimits").isHidden());
  await contains("requiredRate", "72 from 28 balls", "15.43");
  assert.ok(await page.locator("#finalContext").isHidden());
  assert.equal(await page.locator("#scorePlot polyline").count(), 1);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copyScenario");
  const partial = new URL(await fallback.inputValue());
  assert.equal(partial.hash, "#simulator");
  assert.equal(partial.searchParams.get("balls"), "92");
  const expectedChase = await snapshot();
  await page.goto(demo + partial.search + partial.hash);
  assert.deepEqual(await snapshot(), expectedChase);
  assert.equal(await overs.inputValue(), "15.2");
  await overs.fill("6");
  await page.click("#reviewDefence");
  assert.equal(await page.locator("#bowlingPhase").inputValue(), "Middle");
  await runs.fill("190");
  await wickets.fill("9");
  await overs.fill("19.5");
  await contains("requiredRate", "1 from 1 ball", "6.00");
  assert.doesNotMatch(await text("rangeSummary"), /Target 181/);
  await contains("reviewDefence", "over 20");
  await noOverflow();
  await page.click("#freshChase");
  await contains("outcome", "2,441");
  assert.ok(await page.locator("#nextOver").isHidden());
  await page.click("#fullMatch");
  await contains("outcome", "2,690");
  for (const query of ["target=191&balls=90", "runs=119&wickets=4&balls=90",
                        "target=191&runs=119&wickets=4&balls=90&balls=30"]) {
    await page.goto(demo + "?" + query + "#simulator");
    assert.ok(await page.locator("#scenarioWarning").isVisible());
  }
  await page.goto(demo + "?target=191&runs=119&wickets=4&balls=120#simulator");
  assert.ok(await page.locator("#simError").isVisible());
  await page.goto(demo + "?season=2025&target=191&runs=119&wickets=4&balls=90#simulator");
  await contains("sampleLegend", "Actual 184/7", "Simulated 180/8");
  await page.click("#resetTeams");
  await page.click("#targetChase");
  await contains("outcome", "2,441");
  await page.goto(demo + "?season=2019#teams");
  assert.ok(await page.locator("#rangeCheck").isHidden());
  await contains("teamContext", "2019");
  await page.goto(demo + "?target=abc#teams");
  assert.ok(await page.locator("#simError").isVisible());
  assert.ok(await page.locator("#simulation").isHidden());
  await page.goto(demo + "?seed=4294967296#teams");
  assert.ok(await page.locator("#scenarioWarning").isVisible());
  await contains("outcome", "2,250", "2,690", "60");
  await page.goto(demo + "?first=Punjab+Kings&second=Punjab+Kings#teams");
  assert.ok(await page.locator("#scenarioWarning").isVisible());

  // The choice affects one complete over, and survives a shared scenario.
  await page.click("#tryCaptain");
  const picker = page.locator("#overBowler");
  const alternative = page.locator("#compareBowler");
  await contains("overTitle", "RCB", "over 20", "Death");
  assert.equal(await picker.inputValue(), "B Kumar");
  assert.deepEqual(await picker.locator("option").allTextContents(),
    ["Team mix", "B Kumar", "JR Hazlewood", "Yash Dayal"]);
  await contains("overDelta", "57.36%", "53.32%", "-4.04 percentage points");
  await contains("outcome", "2,666 wins", "364 ties", "1,970 wins");
  assert.deepEqual(await alternative.locator("option").allTextContents(),
    ["Team mix", "JR Hazlewood", "Yash Dayal"]);
  await select("compareBowler", "Yash Dayal");
  await contains("overDelta", "B Kumar", "Yash Dayal", "-4.64 percentage points", "232 fewer wins");
  await contains("overNoise", "0.87 points");
  await contains("outcome", "2,666 wins", "364 ties", "1,970 wins");
  await page.click("#swapBowlers");
  await contains("overPoints", "+4.64 percentage points");
  await contains("outcome", "2,898 wins");
  await page.getByRole("checkbox", {name: "B Kumar"}).uncheck();
  assert.equal(await alternative.inputValue(), "");
  assert.equal(await picker.inputValue(), "Yash Dayal");
  await contains("overDelta", "Team mix", "+0.60 percentage points");
  await page.click("#tryCaptain");
  await page.click("#overCompare summary");
  await page.locator("#overTable tbody").waitFor();
  await contains("overTable", "57.36%", "53.32%", "54.88%", "57.96%");
  await noOverflow();
  await page.locator("#overTable button").filter({hasText: "JR Hazlewood"}).click();
  await contains("overEvidence", "47 legal balls", "5 matches");
  await contains("outcome", "2,744 wins", "342 ties", "1,914 wins");
  await select("overBowler", "Yash Dayal");
  await contains("overNoise", "simulation noise");
  await contains("outcome", "2,898 wins", "326 ties", "1,776 wins");
  await page.click("#overInputs summary");
  await contains("inputSample", "Yash Dayal", "37 deliveries", "35 legal balls", "5 matches");
  await contains("inputBlend", "50.0%", "30.9%", "19.1%", "over 20");
  assert.ok(await page.locator("#inputAudit").isHidden());
  await noOverflow();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copyScenario");
  const captain = new URL(await fallback.inputValue());
  assert.equal(captain.searchParams.get("bowler"), "Yash Dayal");
  assert.ok(!captain.searchParams.has("compareBowler"));
  assert.equal(captain.hash, "#simulator");
  const sameScore = await snapshot();
  await page.goto(demo + captain.search + captain.hash);
  assert.deepEqual(await snapshot(), sameScore);
  assert.equal(await picker.inputValue(), "Yash Dayal");
  await select("overBowler", "");
  assert.ok(await page.locator("#overDelta").isHidden());
  assert.ok(await alternative.isHidden());
  assert.ok(await page.locator("#overInputs").isHidden());
  await contains("outcome", "2,868 wins", "343 ties", "1,789 wins");
  await select("overBowler", "Yash Dayal");
  await page.getByRole("checkbox", {name: "Yash Dayal"}).uncheck();
  assert.equal(await picker.inputValue(), "");
  assert.equal(await picker.locator("option").count(), 3);
  await contains("outcome", "2,868 wins");
  await overs.fill("15.2");
  await contains("overTitle", "over 17");
  await contains("overHint", "finishes over 16");
  await select("overBowler", "B Kumar");
  await overs.fill("19.1");
  assert.ok(await picker.isDisabled());
  await contains("overHint", "No full over");
  await overs.fill("5.5");
  await contains("overTitle", "over 7", "Middle");
  assert.equal(await picker.inputValue(), "");
  await select("overBowler", "KH Pandya");
  await page.click("#swapTeams");
  assert.equal(await picker.inputValue(), "");
  await page.click("#fullMatch");
  assert.ok(await page.locator("#overChoice").isHidden());
  if (width === 390) {
    for (const query of ["target=191&bowler=Unknown", "bowler=B+Kumar", "target=191&bowler=KH+Pandya",
                         "target=191&bowler=B+Kumar&bowler=B+Kumar", "target=191&bowler=B+Kumar&runs=170&wickets=4&balls=115",
                         "target=191&bowler=B+Kumar&out=B+Kumar&phase=Powerplay"]) {
      await page.goto(demo + "?" + query + "#simulator");
      assert.ok(await page.locator("#scenarioWarning").isVisible());
      await contains("outcome", "2,690 wins");
    }
    await page.goto(demo + "?season=2022&target=181&first=Sunrisers+Hyderabad&second=Punjab+Kings&runs=150&wickets=7&balls=114#simulator");
    assert.ok(await picker.isDisabled());
    await contains("overHint", "No available bowler");
  }

  await page.goto(demo + "?season=2025&innings=2&phase=Death#bowling");
  await contains("bowlingContext", bengaluru, "Second innings", "All opponents");
  await contains("economyLead", "Yash Dayal");
  await contains("economyDetail", "10.97", "35 balls in 5 matches");
  await contains("wicketLead", "JR Hazlewood");
  await contains("wicketDetail", "10.64", "47 balls in 5 matches");
  const row = name => page.locator("#bowlerRows tr").filter({hasText: name});
  for (const value of ["64 runs", "3 wkts", "17.1%", "6 dots"]) {
    assert.ok((await row("Yash Dayal").innerText()).includes(value));
  }
  assert.match(await row("KH Pandya").innerText(), /Small sample/);
  assert.equal(await row("KH Pandya").locator("input").count(), 0);
  const option = name => page.getByRole("checkbox", {name});
  const original = await text("outcome");
  await contains("bowlingImpact", "4 of 7");
  await page.click("#bowlingCheck summary");
  await contains("spellCounts", "3 of 7", "2 of 7");
  assert.equal(await page.inputValue("#spellMatch"), "1473479");
  await contains("spellFixture", "Rajasthan Royals", "1473479");
  await page.click("#replaySpell");
  await page.waitForURL("**#chaseCheck");
  assert.equal(await page.inputValue("#replayMatch"), "1473479");
  await contains("replaySituation", "148/4", "15 overs");
  assert.equal(await text("outcome"), original);
  await contains("spellEconomy", "B Kumar", "changed");
  await contains("spellWickets", "B Kumar", "changed");
  await contains("spellRows", "42 balls", "22 runs", "11.71", "7.14", "14.06", "5.71", "12.41", "6.90");
  assert.ok(await page.locator("#spellTable").evaluate(t => t.scrollWidth <= t.parentElement.clientWidth + 1));
  await select("spellMatch", "1473489");
  await contains("spellWarning", "Yash Dayal");
  await contains("spellRows", "23 balls");
  await select("spellMatch", "1473511");
  await contains("spellEconomy", "JR Hazlewood");
  await contains("spellWickets", "JR Hazlewood", "unchanged");
  await contains("spellRows", "8.74", "14.29");
  assert.ok(await page.locator("#spellWarning").isHidden());
  await contains("economyLead", "Yash Dayal");
  assert.equal(await text("outcome"), original);
  await option("JR Hazlewood").uncheck();
  await contains("bowlingImpact", "1 of 6");
  assert.equal(await page.locator("#spellMatch option").count(), 6);
  await contains("wicketLead", "Yash Dayal");
  await select("phaseMetric", "dots");
  assert.equal(await option("JR Hazlewood").isChecked(), false);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copyBowling");
  const bowlingLink = new URL(await page.locator("#bowlingUrl").inputValue());
  assert.equal(bowlingLink.hash, "#bowling");
  assert.deepEqual(bowlingLink.searchParams.getAll("out"), ["JR Hazlewood"]);
  assert.equal(bowlingLink.searchParams.get("omitMatch"), "1473511");
  await option("B Kumar").uncheck();
  assert.ok(await page.locator("#bowlingUrl").isHidden());
  assert.ok(await page.locator("#bowlingLeaders").isHidden());
  assert.ok(await page.locator("#bowlingCheck").isHidden());
  await contains("bowlingWarning", "1 of 8");
  assert.equal(await text("outcome"), original);
  await page.goto(demo + bowlingLink.search + bowlingLink.hash);
  assert.ok(await page.locator("#spellMatch").isVisible());
  assert.equal(await page.inputValue("#spellMatch"), "1473511");
  await contains("bowlingImpact", "1 of 6");
  assert.equal(await option("JR Hazlewood").isChecked(), false);
  await contains("wicketLead", "Yash Dayal");
  await select("bowlingPhase", "Middle");
  assert.ok(await page.locator("#spellMatch").isHidden());
  assert.ok(await option("JR Hazlewood").isChecked());
  await select("batFirst", "Rajasthan Royals");
  await contains("wicketLead", "PWH de Silva", "K Kartikeya");
  await contains("wicketDetail", "5.56", "2 tied");
  await page.click("#bowlingCheck summary");
  await contains("spellCounts", "Wicket-rate leaders changed in 3 of 4");
  await select("bowlingPhase", "Death");
  assert.ok(await page.locator("#bowlingLeaders").isHidden());
  await contains("bowlingWarning", "1 of");
  await select("teamSeason", "2022");
  await select("batFirst", "Sunrisers Hyderabad");
  await contains("bowlingWarning", "0 of");
  await select("teamSeason", "2012");
  await select("batFirst", "Deccan Chargers");
  assert.match(await row("JP Duminy").innerText(), /0 balls.*1 match\s+—\s+1 run/);
  await noOverflow();
  await page.goto(demo + "?second=Lucknow+Super+Giants&first=Mumbai+Indians&phase=Powerplay#bowling");
  await contains("wicketLead", "No credited wickets");
  await page.click("#bowlingCheck summary");
  await contains("spellWickets", "No credited wickets");
  await contains("spellCounts", "Wicket-rate leaders changed in 0 of 4");
  await page.click("#bowlSecond");
  await contains("bowlingContext", "Mumbai Indians", "Second innings");
  assert.equal(await page.locator("#inningsTwo").getAttribute("aria-pressed"), "true");
  for (const invalid of ["phase=NoSuchPhase", "phase=Death&phase=Middle", "out=Unknown", "omitMatch=1",
                         "innings=2&omitMatch=1473479&omitMatch=1473479", "innings=2&out=JR+Hazlewood&omitMatch=1473445"]) {
    await page.goto(demo + "?" + invalid + "#bowling");
    assert.ok(await page.locator("#bowlingLinkWarning").isVisible());
    await contains("bowlingContext", punjab, "First innings");
  }
  await page.goto(demo + "#teams");
  await page.locator("#teamLab").waitFor();
  await contains("phasePlot", "9.35", "8.21", "9.63");
  await noOverflow();
  await page.goto(demo + "#chaseCheck");
  await page.reload();
  await page.locator("#chaseCheck").waitFor();
  assert.equal(await page.locator("#replayMatch option").count(), 55);
  assert.equal(await page.inputValue("#replayMatch"), "1473510");
  await contains("replayScores", "0.0833", "0.0789", "0.2600");
  await contains("replayState", "147/3", "204", "Target reached", "207/5");
  await contains("replayRates", "17.12%", "30.84%", "34 of 67");
  await contains("replayImpact", "+0.0044", "+0.0006");
  const over = n => page.locator('#replayOvers button[value="' + n + '"]');
  await page.click("#decisionTitle");
  // The details toggle queues the first simulation after the click.
  await page.locator("#decisionSelect option:enabled").first().waitFor({state: "attached"});
  assert.equal(await page.locator("#decisionSelect option:enabled").count(), 15);
  await contains("decisionCoverage", "29 of 223", "15 matches");
  await contains("defenceVerdict", "team mix", "improved 7", "worsened 7", "1 unchanged");
  await contains("defenceTeam", "0.1024");
  await contains("defencePlayer", "0.1043");
  await select("decisionSelect", "1473511");
  await contains("decisionTitle", "Over 16", "JR Hazlewood");
  await contains("decisionState", "PBKS 119/4", "72 needed off 30");
  await contains("decisionFinish", "17 runs", "RCB won by 6 runs");
  await contains("decisionTeam", "93.30%");
  await contains("decisionPick", "93.74%");
  await contains("decisionReason", "35 legal balls", "4 earlier matches", "counted");
  await over(16).click();
  await contains("decisionTitle", "B Kumar");
  await contains("decisionReason", "earlier over already counts");
  assert.equal(await page.inputValue("#decisionSelect"), "");
  await select("replayMatch", "1473506");
  await contains("decisionReason", "WG Jacks", "yet to bowl");
  assert.ok(await page.locator("#tryActual").isHidden());
  await select("decisionSelect", "1473479");
  await contains("decisionTitle", "Over 18", "B Kumar");
  assert.equal(await over(17).getAttribute("aria-pressed"), "true");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copyReplay");
  const bowlerLink = new URL(await page.inputValue("#replayUrl"));
  assert.equal(bowlerLink.search + bowlerLink.hash, "?replay=1473479&over=17#bowlerCheck");
  await page.goto(demo + bowlerLink.search + bowlerLink.hash);
  await page.locator("#decisionSelect").waitFor();
  await contains("decisionTeam", "78.66%");
  await contains("decisionPick", "77.82%");
  await page.click("#tryActual");
  assert.equal(await picker.inputValue(), "B Kumar");
  await contains("overPoints", "-0.84 percentage points");
  assert.equal(await page.getAttribute("#earlierDates", "aria-pressed"), "true");
  await page.click("#overInputs summary");
  await page.click("#reviewDecision");
  await contains("decisionTitle", "Over 18", "B Kumar");
  await over(18).click();
  await contains("decisionReason", "JR Hazlewood", "23 legal balls", "Below the minimum");
  assert.ok(await page.locator("#decisionResult").isHidden());
  assert.ok(await page.locator("#tryActual").isHidden());
  await noOverflow();
  await page.goto(demo + "#chaseCheck");
  await page.locator("#replayMatch").waitFor();
  await contains("replaySituation", "147/3", "15 overs");
  await contains("replayNeed", "57 needed from 30");
  assert.equal(await page.locator("#replayOvers button").count(), 4);
  await over(18).press("Enter");
  await contains("replayTeamPct", "27.30%");
  await contains("replayFinish", "207/5", "Target reached");
  await select("replayMatch", "1473469");
  await contains("replayState", "Regulation tie", "188/4");
  await contains("replayFinish", "Regulation tie");
  await select("replayMatch", "1473468");
  assert.equal(await page.locator("#replayOvers button").count(), 1);
  await contains("replayFinish", "95/10", "15.1", "M Jansen");
  await select("replayMatch", "1473450");
  await contains("replayTeamTrials", "5,000 of 5,000");
  await contains("replayHistory", "no deliveries", "league record");
  await select("replayMatch", "1473511");
  await contains("replayState", "119/4", "Target missed", "184/7");
  await contains("replayRates", "5.80%", "3.76%", "35 of 68");
  await contains("replayImpact", "+0.0044", "+0.0044 with");
  await page.click("#replaySwing");
  await contains("replaySituation", "189/7", "19 overs");
  await contains("replayNeed", "17 needed from 6");
  await contains("replayTeamPct", "12.86%");
  await contains("replayLeaguePct", "11.60%");
  await contains("replayChange", "JR Hazlewood", "1 run, 2 wickets", "fell 56.58");
  await contains("replayFinish", "194/9", "Yash Dayal");
  await contains("replayHistory", "40 standard games", "RR batting 122", "RCB bowling 98");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copyReplay");
  assert.ok(await page.locator("#replayUrl").isVisible());
  const replay = new URL(await page.inputValue("#replayUrl"));
  assert.equal(replay.href, "https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?replay=1473479&over=19#chaseCheck");
  await noOverflow();
  await over(18).click();
  assert.equal(await page.inputValue("#replayUrl"), "");
  await contains("replayTeamPct", "69.44%");
  await contains("replayChange", "B Kumar", "22 runs", "rose 51.16");
  await contains("replayState", "148/4");
  await contains("replayRates", "34.18%");
  await page.goto(demo + replay.search + replay.hash);
  assert.equal(await over(19).getAttribute("aria-pressed"), "true");
  await contains("replayTeamTrials", "643 of 5,000");
  await page.click("#tryReplay");
  await contains("simCaption", "RR chasing 206", "189/7 after 19.0");
  await contains("reviewDefence", "RCB", "over 20");
  const choices = () => picker.locator("option").allTextContents();
  assert.deepEqual(await choices(), ["Team mix", "Yash Dayal"]);
  await contains("limitsList", "JR Hazlewood", "Last over · At limit", "Yash Dayal", "2 left");
  await select("overBowler", "Yash Dayal");
  assert.ok(await alternative.isHidden());
  assert.ok(await page.locator("#swapBowlers").isHidden());
  await page.click("#tryDefence");
  await contains("requiredRate", "RR need 18 from 12");
  await contains("limitsTitle", "24 Apr 2025");
  await contains("limitsList", "B Kumar", "4/4", "Last over · At limit", "3/4", "2/4");
  assert.deepEqual(await choices(), ["Team mix", "JR Hazlewood", "Yash Dayal"]);
  assert.deepEqual(await alternative.locator("option").allTextContents(), ["Team mix", "Yash Dayal"]);
  assert.equal(await alternative.inputValue(), "Yash Dayal");
  await contains("overDelta", "24.14%", "24.38%", "+0.24 percentage points", "12 more wins", "0.65 points");
  await contains("pickSample", "47 legal balls", "5 matches");
  await contains("referenceSample", "35 legal balls", "5 matches");
  await select("compareBowler", "");
  await contains("overDelta", "24.82%", "24.38%", "-0.44 percentage points");
  await select("compareBowler", "Yash Dayal");
  await page.click("#overInputs summary");
  await contains("pairedCounts", "JR Hazlewood in 542 pairs", "Yash Dayal in 530");
  await contains("inputSample", "JR Hazlewood", "49 deliveries");
  await contains("inputBlend", "22.5%", "over 19");
  await contains("auditCommand", "python -m analytics.bowling_check --match 1473479 --after 18");
  const records = () => page.locator("#overInputs tbody td").allTextContents();
  assert.deepEqual(await records(), ["89", "5", "90", "5"]);
  await page.click("#overCompare summary");
  await page.locator("#overTable tbody").waitFor();
  assert.doesNotMatch(await text("overTable"), /B Kumar/);
  await select("overBowler", "Yash Dayal");
  await contains("overEstimate", "24.14%");
  assert.equal(await alternative.inputValue(), "JR Hazlewood");
  await contains("overDelta", "-0.24 percentage points", "12 fewer wins", "simulation noise");
  await contains("pairedCounts", "Yash Dayal in 530 pairs", "JR Hazlewood in 542");
  assert.deepEqual(await records(), ["64", "3", "67", "4"]);
  await contains("inputBlend", "19.1%", "30.9%");
  await noOverflow();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copyScenario");
  const linked = new URL(await fallback.inputValue());
  assert.equal(linked.searchParams.get("fixture"), "1473479");
  assert.equal(linked.searchParams.get("after"), "18");
  assert.equal(linked.searchParams.get("compareBowler"), "JR Hazlewood");
  await page.click("#copyBowling");
  const compareLink = new URL(await page.inputValue("#bowlingUrl"));
  assert.equal(compareLink.hash, "#bowling");
  assert.equal(compareLink.search, linked.search);
  assert.equal(linked.hash, "#simulator");
  await page.goto(demo + linked.search + linked.hash);
  await contains("overEstimate", "24.14%");
  await contains("overDelta", "-0.24 percentage points", "0.65 points");
  await page.click("#rerun");
  assert.equal(await alternative.inputValue(), "JR Hazlewood");
  assert.deepEqual(await choices(), ["Team mix", "JR Hazlewood", "Yash Dayal"]);
  await page.getByRole("checkbox", {name: "Yash Dayal"}).uncheck();
  assert.deepEqual(await choices(), ["Team mix", "JR Hazlewood"]);
  assert.equal(await picker.inputValue(), "");
  assert.equal(await alternative.inputValue(), "");
  await page.click("#customChase");
  assert.deepEqual(await choices(), ["Team mix", "B Kumar", "JR Hazlewood"]);
  assert.ok(await page.locator("#overLimits").isHidden());
  assert.ok(await page.locator("#historyBasis").isHidden());
  // Reproduce the replay before adding a bowler. At this date Rajasthan's
  // opponents have no available death bowler with enough earlier history.
  await page.goto(demo + "?replay=1473479&over=18#chaseCheck");
  await page.click("#tryEarlier");
  await contains("basisNote", "40 standard games before 24 Apr 2025");
  await contains("outcome", "1,250 wins", "278 ties", "3,472 wins");
  await contains("defenceRecord", "11.74", "94 legal balls", "Earlier dates");
  await contains("limitsList", "B Kumar", "4/4", "Last over · At limit");
  await contains("shortRecords", "JR Hazlewood (23 balls, 3 matches)", "Yash Dayal (11 balls, 2 matches)");
  assert.deepEqual(await choices(), ["Team mix"]);
  assert.ok(await picker.isDisabled());
  await page.click("#wholeSeason");
  await contains("basisNote", "Includes this match");
  await select("overBowler", "JR Hazlewood");
  await select("compareBowler", "Yash Dayal");
  await page.click("#earlierDates");
  assert.ok(await page.locator("#overDelta").isHidden());
  assert.equal(await picker.inputValue(), "");
  assert.equal(await alternative.inputValue(), "");
  await noOverflow();

  await page.click("#earlierExample");
  await contains("basisNote", "68 standard games before 3 Jun 2025");
  await contains("finalContext", "earlier dates only");
  assert.deepEqual(await choices(), ["Team mix", "B Kumar", "JR Hazlewood", "Yash Dayal"]);
  await contains("defenceRecord", "10.95", "154 legal balls");
  await contains("overDelta", "93.74%", "92.60%", "+1.14 percentage points", "57 more wins", "0.32 points");
  await contains("pickSample", "35 legal balls", "4 matches");
  await contains("referenceSample", "29 legal balls", "4 matches");
  await contains("rangeSummary", "22.2%", "5.3%", "0.7%");
  await page.click("#overInputs summary");
  await contains("auditCommand", "--match 1473511 --after 15 --earlier");
  await contains("inputSample", "36 deliveries");
  await contains("pairedCounts", "160 pairs", "103");
  await page.click("#overCompare summary");
  await page.locator("#overTable tbody").waitFor();
  await contains("overTable", "93.30%", "92.70%", "93.74%", "92.60%");
  await noOverflow();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {value: undefined}));
  await page.click("#copyScenario");
  const earlier = new URL(await fallback.inputValue());
  assert.equal(earlier.searchParams.get("history"), "earlier");
  await page.goto(demo + earlier.search + earlier.hash);
  await contains("overDelta", "93.74%", "92.60%");
  await page.click("#wholeSeason");
  await contains("overDelta", "90.44%", "91.10%", "-0.66 percentage points");
  await contains("finalContext", "including this final");
  await page.click("#earlierDates");
  await page.click("#swapBowlers");
  await contains("overDelta", "-1.14 percentage points", "57 fewer wins");
  await page.click("#rerun");
  assert.equal(await page.getAttribute("#earlierDates", "aria-pressed"), "true");
  await page.fill("#chaseRuns", "118");
  assert.ok(await page.locator("#historyBasis").isHidden());
  await contains("overHint", "Custom chase", "Full season");
  if (width === 390) {
    await page.goto(demo + "?fixture=1473479&after=17#simulator");
    assert.deepEqual(await choices(), ["Team mix", "B Kumar", "Yash Dayal"]);
    await page.click("#swapTeams");
    assert.ok(await page.locator("#overLimits").isHidden());
    await page.goto(demo + "?fixture=1473457&after=15#simulator");
    await contains("limitsList", "Yet to bowl");
    await contains("overHint", "No one qualifies");
    assert.ok(await picker.isDisabled());
    assert.ok(await page.locator("#overCompare").isHidden());
    await page.click("#freshChase");
    assert.ok(await page.locator("#overLimits").isHidden());
    for (const invalid of ["fixture=1473479&after=18&bowler=B+Kumar", "fixture=1473479&after=18&runs=165",
                           "fixture=1473479&after=18&history=earlier&bowler=JR+Hazlewood",
                           "fixture=1473511&after=15&history=earlier&history=earlier",
                           "fixture=1473511&after=15&history=unknown", "target=191&history=earlier",
                           "fixture=1473479&after=18&compareBowler=Yash+Dayal",
                           "fixture=1473479&after=18&bowler=Yash+Dayal&compareBowler=B+Kumar",
                           "fixture=1473479&after=18&bowler=Yash+Dayal&compareBowler=Yash+Dayal",
                           "fixture=1473479&after=18&bowler=Yash+Dayal&compareBowler=JR+Hazlewood&out=JR+Hazlewood",
                           "fixture=1473479&after=18&bowler=Yash+Dayal&compareBowler=&compareBowler=JR+Hazlewood",
                           "fixture=1473479&after=17&after=18", "fixture=1473479&fixture=1473511&after=18",
                           "fixture=1473468&after=16", "fixture=1473479", "after=16", "fixture=0&after=15"]) {
      await page.goto(demo + "?" + invalid + "#simulator");
      assert.ok(await page.locator("#scenarioWarning").isVisible());
      assert.ok(await page.locator("#overLimits").isHidden());
    }
    for (const invalid of ["replay=0", "replay=1473468&over=16", "replay=1473479&over=NaN",
                           "replay=1473479&replay=1473511", "over=18", "replay=1473479&over=18&over=19"]) {
      await page.goto(demo + "?" + invalid + "#chaseCheck");
      assert.ok(await page.locator("#replayWarning").isVisible());
      assert.equal(await page.inputValue("#replayMatch"), "1473510");
      assert.equal(await over(15).getAttribute("aria-pressed"), "true");
    }
    await over(16).click();
    assert.ok(await page.locator("#replayWarning").isHidden());
  }
  await noOverflow();
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Passed offline at " + width + "px");
}

async function restrictedStorage(browser, demo) {
  const page = await browser.newPage({offline: true, reducedMotion: "reduce"});
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {get() { throw new Error("Storage disabled"); }});
  });
  await page.goto(demo);
  await page.click("#themes summary");
  await page.click('button[data-theme="day"]');
  assert.equal(await page.locator("html").getAttribute("data-theme"), "day");
  assert.match(await page.locator("#insight").innerText(), /32\.08/);
  assert.equal(await page.locator(".fill").first().evaluate(el => getComputedStyle(el).animationName), "none");
  await page.click("#guide");
  assert.ok(await page.locator("#method p").first().isVisible());
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel: "chrome"});
  const demo = pathToFileURL(resolve(process.argv[2] || resolve(__dirname, "../docs/index.html"))).href;
  try {
    for (const width of [320, 390, 1280]) await check(browser, width, demo);
    await restrictedStorage(browser, demo);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
