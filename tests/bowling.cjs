const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {eligible, leaders, sensitivity} = require("../docs/bowling.js");

function bowler(name, games) {
  const sum = i => games.reduce((total, game) => total + game[i], 0);
  return {name, games, matches: games.length, balls: sum(1), runs: sum(2), wickets: sum(3)};
}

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
  const script = readFileSync(resolve(__dirname, "../docs/team-data.js"), "utf8");
  const seasons = JSON.parse(script.slice(script.indexOf("{"), script.lastIndexOf("}") + 1));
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
