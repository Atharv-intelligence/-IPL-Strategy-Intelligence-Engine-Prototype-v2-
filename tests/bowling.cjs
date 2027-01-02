const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {eligible, leaders, sensitivity, usageAt, backtest} = require("../docs/bowling.js");
const {simulateReplay} = require("../docs/simulator.js");
const {csv} = require("../analytics/bowler_backtest.cjs");

const script = readFileSync(resolve(__dirname, "../docs/team-data.js"), "utf8");
const seasons = JSON.parse(script.slice(script.indexOf("{"), script.lastIndexOf("}") + 1));

function bowler(name, games) {
  const sum = i => games.reduce((total, game) => total + game[i], 0);
  return {name, games, matches: games.length, balls: sum(1), runs: sum(2), wickets: sum(3)};
}

test("usage counts split overs for both bowlers and never reads the next over", () => {
  const openingBowlers = Array.from("ABCDEABCDEABCD", name => [name]);
  const row = {openingBowlers, overs: [{bowlers: ["E", "A"]}, {bowlers: ["B"]}]};
  const before = structuredClone(row);
  const expected = [
    {name: "A", overs: 4, previous: true, canBowl: false},
    {name: "B", overs: 3, previous: false, canBowl: true},
    {name: "C", overs: 3, previous: false, canBowl: true},
    {name: "D", overs: 3, previous: false, canBowl: true},
    {name: "E", overs: 3, previous: true, canBowl: false},
  ];
  assert.deepEqual(usageAt(row, 15), expected);
  assert.deepEqual(row, before);
  Object.defineProperty(row.overs, 1, {get() { assert.fail("read a later over"); }});
  assert.deepEqual(usageAt(row, 15), expected);
});

test("usage rejects a finished chase, invalid checkpoint or incomplete history", () => {
  const row = {openingBowlers: Array.from("ABCDEABCDEABCD", name => [name]),
    overs: [{bowlers: ["E"]}, {bowlers: ["A"]}]};
  for (const over of [14, 15.2, "15", 16, 20]) assert.throws(() => usageAt(row, over), RangeError);
  assert.throws(() => usageAt(null, 15), RangeError);
  assert.throws(() => usageAt({...row, openingBowlers: []}, 15), RangeError);
  for (const bowlers of [null, [], ["A", "A"], [" "]]) {
    assert.throws(() => usageAt({...row, overs: [{bowlers}, {}]}, 15), RangeError);
  }
});

test("reconcile all replay choices and check actual next bowlers against the over limits", () => {
  const rows = seasons[2025].chaseReplay;
  const counts = {checkpoints: 0, qualifying: 0, unseen: 0, blocked: 0, available: 0};
  for (const row of rows) {
    const pool = seasons[2025].teams[row.first].bowlers[1][2].filter(eligible);
    for (let i = 0; i < row.overs.length - 1; i++) {
      const usage = usageAt(row, 15 + i);
      counts.checkpoints++;
      counts.qualifying += pool.length;
      for (const player of pool) {
        const seen = usage.find(p => p.name === player.name);
        if (!seen) counts.unseen++;
        else if (!seen.canBowl) counts.blocked++;
        else counts.available++;
      }
      for (const name of row.overs[i + 1].bowlers) {
        const seen = usage.find(p => p.name === name);
        if (seen) assert.ok(seen.canBowl, `${row.match_id} over ${16 + i} by ${name}`);
      }
    }
  }
  assert.deepEqual(counts, {checkpoints: 223, qualifying: 603, unseen: 73, blocked: 212, available: 318});
  const row = rows.find(r => r.match_id === 1473479);
  assert.deepEqual(usageAt(row, 18), [
    {name: "B Kumar", overs: 4, previous: true, canBowl: false},
    {name: "Yash Dayal", overs: 2, previous: false, canBowl: true},
    {name: "JR Hazlewood", overs: 3, previous: false, canBowl: true},
    {name: "R Shepherd", overs: 1, previous: false, canBowl: true},
    {name: "Suyash Sharma", overs: 4, previous: false, canBowl: false},
    {name: "KH Pandya", overs: 4, previous: false, canBowl: false},
  ]);
});

test("both sample cutoffs are inclusive and rates are compared before rounding", () => {
  assert.ok(eligible({balls: 24, matches: 3}));
  assert.ok(!eligible({balls: 23, matches: 4}));
  assert.ok(!eligible({balls: 30, matches: 2}));
  // Both economies display as 6.12.
  const a = {name: "A", balls: 51, runs: 52, wickets: 0};
  const b = {name: "B", balls: 52, runs: 53, wickets: 0};
  assert.equal(leaders([a]), null);
  assert.deepEqual(leaders([a, b]), {runs: [b], wickets: []});
});

test("score each 2025 defence once, at its first eligible actual bowler", () => {
  const rows = seasons[2025].chaseReplay;
  const original = structuredClone(rows);
  const {decisions, scored, teamBrier, bowlerBrier, better, equal} = backtest(rows, simulateReplay);
  const published = readFileSync(resolve(__dirname, "../docs/bowler-replay.csv"), "utf8");
  assert.equal(csv(decisions), published.replaceAll("\r\n", "\n"));
  const counts = {};
  for (const d of decisions) counts[d.status] = (counts[d.status] ?? 0) + 1;
  assert.deepEqual(counts, {sample: 185, unseen: 9, scored: 15, later: 14});
  assert.equal(decisions.length, 223);
  assert.equal(scored.length, 15);
  assert.equal(new Set(scored.map(d => d.matchId)).size, 15);
  assert.deepEqual([better, equal], [7, 1]);
  assert.ok(Math.abs(teamBrier - 0.102350968) < 1e-12);
  assert.ok(Math.abs(bowlerBrier - 0.10433329866666666) < 1e-12);
  const april = decisions.filter(d => d.matchId === 1473479);
  assert.deepEqual(april.map(d => d.status), ["sample", "sample", "scored", "sample", "sample"]);
  assert.deepEqual(april[2], {
    matchId: 1473479, date: "2025-04-24", after: 17, bowler: "B Kumar", balls: 24, matches: 3,
    status: "scored", defended: 1, teamWins: 3933, bowlerWins: 3891, trials: 5000,
    teamLoss: (3933 / 5000 - 1) ** 2, bowlerLoss: (3891 / 5000 - 1) ** 2,
  });
  assert.equal(april[3].bowler, "JR Hazlewood");
  assert.equal(april[3].balls, 23);
  assert.equal(april[3].bowlerWins, undefined);
  const final = decisions.filter(d => d.matchId === 1473511);
  assert.deepEqual(final.map(d => d.status), ["scored", "later", "later", "later", "later"]);
  assert.deepEqual(final.map(d => d.bowlerWins), [4687, 4211, 4655, 4961, 4995]);
  assert.deepEqual(rows, original);
});

test("a split final over uses its first bowler and a regulation tie is not a defence", () => {
  const start = {runs: 145, wickets: 9, balls: 90, bowlers: ["E"]};
  const row = {
    match_id: 1, date: "2025-04-01", target: 150, history: {}, result: "tie",
    openingBowlers: Array.from("ABCDEABCDEABCD", name => [name]),
    overs: [start, {bowlers: ["A", "B"], get runs() { assert.fail("inspected the finish"); }}],
    priorBowlers: [{name: "A", balls: 24, matches: 3}],
  };
  const simulate = (snapshot, after, options) => {
    assert.deepEqual(snapshot, {target: 150, history: {}, priorBowlers: row.priorBowlers, overs: [start]});
    assert.equal(after, 15);
    assert.deepEqual(options, {seed: 2025, trials: 5000, bowler: "A"});
    return {firstWins: 1000, comparison: {baselineWins: 2500}};
  };
  const report = backtest([row], simulate);
  assert.equal(report.scored[0].defended, 0);
  assert.equal(report.teamBrier, 0.5 ** 2);
  assert.equal(report.bowlerBrier, 0.2 ** 2);
  assert.throws(() => backtest([row, row], simulate), RangeError);
  assert.throws(() => backtest([{...row, result: "no result"}], simulate), RangeError);
});

test("blocked or unseen bowlers and thin samples produce no scored matches", () => {
  const row = {
    match_id: 1, result: "second", openingBowlers: Array.from("ABCDEABCDEABCD", name => [name]),
    overs: ["E", "E", "F", "A", "B", "A"].map(name => ({bowlers: [name]})),
    priorBowlers: [{name: "A", balls: 23, matches: 4}, {name: "B", balls: 30, matches: 2}],
  };
  const report = backtest([row], () => assert.fail("simulated an ineligible bowler"));
  assert.deepEqual(report.decisions.map(d => d.status), ["limit", "unseen", "sample", "sample", "limit"]);
  assert.deepEqual([report.scored, report.teamBrier, report.bowlerBrier], [[], null, null]);
  row.overs.at(-1).bowlers = [];
  assert.throws(() => backtest([row], simulateReplay), RangeError);
});

test("leaving out a shared match removes both spells and keeps the shortlist fixed", () => {
  const pool = [
    bowler("A", [[10, 12, 2, 2], [2, 6, 9, 0], [3, 6, 9, 0]]),
    bowler("B", [[10, 12, 12, 0], [2, 6, 6, 1], [4, 6, 6, 0]]),
  ];
  const original = structuredClone(pool);
  const checks = sensitivity(pool);
  assert.deepEqual(checks.map(c => c.id), [2, 3, 4, 10]);
  const shared = checks.at(-1);
  assert.deepEqual(shared.rows.map(r => [r.name, r.matches, r.balls, r.runs, r.wickets]),
    [["A", 2, 12, 18, 0], ["B", 2, 12, 12, 1]]);
  assert.deepEqual(shared.leaders, {runs: [shared.rows[1]], wickets: [shared.rows[1]]});
  assert.deepEqual([shared.runsChanged, shared.wicketsChanged], [true, true]);
  assert.equal(checks[1].rows[1].matches, 3); // B did not bowl in match 3.
  assert.deepEqual([checks[1].runsChanged, checks[1].wicketsChanged], [false, false]);
  assert.deepEqual(pool, original);
});

test("ties retain input order and losing the last credited wickets removes the lead", () => {
  const pool = [
    bowler("Z", [[1, 12, 12, 2], [2, 6, 3, 0], [3, 6, 9, 0]]),
    bowler("A", [[1, 12, 12, 3], [2, 12, 12, 0], [3, 12, 12, 0]]),
  ];
  assert.deepEqual(leaders(pool), {runs: pool, wickets: pool});
  const [noWickets, brokenTie] = sensitivity(pool);
  assert.deepEqual(noWickets.leaders.wickets, []);
  assert.deepEqual([noWickets.runsChanged, noWickets.wicketsChanged], [false, true]);
  assert.deepEqual([brokenTie.runsChanged, brokenTie.wicketsChanged], [true, true]);
});

test("no comparison is possible when only illegal balls remain for one bowler", () => {
  const [check] = sensitivity([
    bowler("A", [[1, 24, 20, 0], [2, 0, 1, 1], [3, 0, 1, 0]]),
    bowler("B", [[1, 12, 12, 0], [2, 6, 6, 0], [3, 6, 6, 0]]),
  ]);
  assert.equal(check.rows[0].balls, 0);
  assert.deepEqual([check.leaders, check.runsChanged, check.wicketsChanged], [null, null, null]);
});

test("recount every remaining spell in the published shortlist checks", () => {
  let total = 0;
  for (const season of Object.values(seasons)) {
    for (const [side, team] of Object.entries(season.teams)) {
      for (const phase of team.bowlers.flat()) {
        const pool = phase.filter(eligible);
        if (pool.length < 2) continue;
        const checks = sensitivity(pool);
        const matchIds = new Set(pool.flatMap(p => p.games.map(g => g[0])));
        assert.deepEqual(new Set(checks.map(c => c.id)), matchIds);
        for (const c of checks) {
          total++;
          assert.ok(season.fixtures[c.id].includes(side));
          // Recount from retained games independently of the subtraction code.
          const expected = pool.map(p => bowler(p.name, p.games.filter(g => g[0] !== c.id)));
          const totals = p => [p.name, p.matches, p.balls, p.runs, p.wickets];
          assert.deepEqual(c.rows.map(totals), expected.map(totals));
          if (expected.some(p => !p.balls)) {
            assert.equal(c.leaders, null);
            continue;
          }
          for (const [key, best] of [["runs", Math.min], ["wickets", Math.max]]) {
            const ratio = p => p[key] / p.balls;
            const top = best(...expected.map(ratio));
            const names = expected.filter(p => ratio(p) === top && (key === "runs" || top > 0));
            assert.deepEqual(c.leaders[key].map(p => p.name), names.map(p => p.name));
          }
        }
      }
    }
  }
  assert.equal(total, 6646);
});
