// Run with node --test tests/next_over.cjs. All examples use bundled records.
const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {simulate, nextOver, bowlerInputs} = require("../docs/simulator");
const {eligible} = require("../docs/bowling");

const data = readFileSync(require.resolve("../docs/team-data.js"), "utf8");
const seasons = JSON.parse(data.slice(data.indexOf("{"), data.lastIndexOf("}") + 1));
const season = seasons["2025"];
const rcb = "Royal Challengers Bengaluru", punjab = "Punjab Kings";
const finalOver = {target: 191, start: {runs: 178, wickets: 5, balls: 114}};
const run = opts => simulate(season, rcb, punjab, {...finalOver, ...opts});

test("delivery weights use all deliveries and preserve scoreboard outcomes", () => {
  const dayal = season.teams[rcb].bowlers[1][2].find(p => p.name === "Yash Dayal");
  assert.deepEqual([dayal.balls, dayal.runs, dayal.wickets], [35, 64, 3]);
  const sample = bowlerInputs(dayal.events);
  assert.deepEqual([sample.deliveries, sample.runs, sample.wickets, sample.prior], [37, 67, 4, 60]);
  assert.ok(Math.abs(sample.direct - 0.5 * 37 / 97) < 1e-12);
  assert.ok(Math.abs(sample.defence - 0.5 * 60 / 97) < 1e-12);
  assert.equal(sample.batting, 0.5);
  for (const year of Object.values(seasons)) {
    for (const team of Object.values(year.teams)) {
      for (const p of team.bowlers[1].flat()) {
        const weights = bowlerInputs(p.events);
        assert.equal(weights.batting + (weights.defence + weights.direct), 1);
        assert.ok(weights.direct > 0 && weights.direct < 0.5);
        assert.ok(weights.deliveries >= p.balls);
        assert.ok(weights.runs >= p.runs && weights.wickets >= p.wickets);
      }
    }
  }
});

test("the defending side supplies the options for the next complete over", () => {
  for (const [balls, number, phase] of [
    [0, 1, 0], [30, 6, 0], [31, 7, 1], [36, 7, 1], [84, 15, 1], [89, 16, 2],
    [90, 16, 2], [91, 17, 2], [113, 20, 2], [114, 20, 2],
  ]) {
    const pick = nextOver(season, rcb, balls);
    assert.equal(pick.number, number);
    assert.equal(pick.from, (number - 1) * 6);
    assert.equal(pick.phase, phase);
    assert.equal(pick.records, season.teams[rcb].bowlers[1][phase]);
  }
  for (const n of [115, 119, 120]) assert.equal(nextOver(season, rcb, n), null);
  assert.deepEqual(nextOver(season, rcb, 114).records.filter(eligible).map(p => p.name),
    ["B Kumar", "JR Hazlewood", "Yash Dayal"]);
  const bowler = "B Kumar";
  for (const opts of [
    {bowler: "Unknown"}, {bowler: "Arshdeep Singh"}, {bowler, target: null, start: undefined},
    {bowler, start: {runs: 70, wickets: 2, balls: 118}},
  ]) assert.throws(() => run(opts), RangeError);
});

test("only the chosen over uses individual events, even across a wide or phase boundary", () => {
  // All regular deliveries are dots. The only non-dots are extras from the
  // assigned bowler. Every run must therefore appear within the chosen over.
  const grid = () => [[], Array.from({length: 3}, () => ({events: [[0, 1, 0, 100]]}))];
  const bowler = "Q";
  const player = {name: bowler, balls: 24, matches: 4, events: [[0, 1, 0, 24], [1, 0, 0, 80]]};
  const model = {league: grid(), teams: {
    A: {bowl: grid(), bowlers: [[], [[], [], [player]]]}, B: {bat: grid()},
  }};
  const start = {runs: 100, wickets: 1, balls: 89};
  let observedExtras = false;
  for (let seed = 0; seed < 25; seed++) {
    const {sample, comparison} = simulate(model, "A", "B", {target: 400, start, seed, trials: 1, bowler});
    const points = sample[1].overs;
    assert.deepEqual(points.map(p => p.balls), [89, 90, 96, 102, 108, 114, 120]);
    assert.equal(points[1].runs, 100);
    if (points[2].runs > 100) observedExtras = true;
    for (const p of points.slice(3)) assert.equal(p.runs, points[2].runs);
    assert.equal(comparison.se, null);
  }
  assert.ok(observedExtras);
  const invalid = {...model.teams.A.bowlers[1][2][0], balls: 23};
  model.teams.A.bowlers[1][2] = [invalid];
  assert.throws(() => simulate(model, "A", "B", {target: 200, start, bowler}), RangeError);
});

test("a chase that ends before the decision retains the original result", () => {
  const model = structuredClone(season);
  const two = [[2, 1, 0, 100]];
  for (const grid of [model.league, model.teams[rcb].bowl, model.teams[punjab].bat]) {
    grid[1][1].events = two;
  }
  const result = simulate(model, rcb, punjab, {
    start: {runs: 100, wickets: 2, balls: 89}, target: 101, trials: 12, bowler: "JR Hazlewood",
  });
  assert.equal(result.secondWins, 12);
  assert.equal(result.sample[1].balls, 90);
  assert.deepEqual(result.comparison, {baselineWins: 0, delta: 0, se: 0});
});

test("RCB defending 13 off six reproduces the table and paired change", () => {
  const baseline = run({});
  assert.deepEqual([baseline.firstWins, baseline.ties, baseline.secondWins], [2868, 343, 1789]);
  for (const [bowler, wins, ties, losses] of [
    ["B Kumar", 2666, 364, 1970], ["JR Hazlewood", 2744, 342, 1914], ["Yash Dayal", 2898, 326, 1776],
  ]) {
    const r = run({bowler});
    assert.deepEqual(r, run({bowler}));
    assert.deepEqual([r.firstWins, r.ties, r.secondWins], [wins, ties, losses]);
    assert.equal(r.comparison.baselineWins, baseline.firstWins);
    assert.equal(r.comparison.delta, (wins - baseline.firstWins) / 5000);
    assert.ok(r.comparison.se > 0 && r.comparison.se < 0.01);
  }
  assert.deepEqual(run({}), baseline);
});

test("direct comparisons need two distinct defending records for the same over", () => {
  const bowler = "Yash Dayal", compareBowler = "B Kumar";
  for (const options of [
    {compareBowler}, {bowler, compareBowler: bowler}, {bowler, compareBowler: "Unknown"},
    {bowler, compareBowler: "Arshdeep Singh"}, {bowler, compareBowler, target: null, start: undefined},
    {bowler, compareBowler, start: {runs: 178, wickets: 5, balls: 115}},
  ]) assert.throws(() => run(options), RangeError);
  assert.deepEqual(run({bowler, compareBowler: null}), run({bowler}));
});

test("Rajasthan needing 18 off 12 compares paired defences symmetrically", () => {
  const match = season.chaseReplay.find(r => r.match_id === 1473479);
  const {runs, wickets, balls} = match.overs[3];
  assert.deepEqual([runs, wickets, balls, match.target], [188, 5, 108, 206]);
  const compare = (bowler, compareBowler) => simulate(season, match.first, match.second, {
    target: match.target, start: {runs, wickets, balls}, bowler, compareBowler,
  });
  const a = "JR Hazlewood", b = "Yash Dayal";
  const forward = compare(a, b), reverse = compare(b, a);
  assert.deepEqual(forward, compare(a, b));
  for (const [result, bowler, other, wins, only, opposite] of [
    [forward, a, reverse, 1219, 542, 530], [reverse, b, forward, 1207, 530, 542],
  ]) {
    const {comparison, ...selected} = result;
    const solo = compare(bowler);
    assert.deepEqual({...selected, comparison: solo.comparison}, solo);
    assert.equal(result.firstWins, wins);
    assert.equal(comparison.baselineWins, other.firstWins);
    assert.equal(comparison.selectedOnly, only);
    assert.equal(comparison.referenceOnly, opposite);
    const mean = (only - opposite) / 5000;
    assert.equal(comparison.delta, mean);
    // Calculate sample error from the three observed paired differences.
    const ss = only * (1 - mean) ** 2 + opposite * (-1 - mean) ** 2 +
      (5000 - only - opposite) * mean ** 2;
    assert.ok(Math.abs(comparison.se - Math.sqrt(ss / (4999 * 5000))) < 1e-12);
  }
});

test("last-over comparison keeps a regulation tie separate from a successful defence", () => {
  const bowler = "Yash Dayal", compareBowler = "B Kumar";
  const {firstWins, comparison} = run({bowler, compareBowler});
  assert.equal(firstWins, 2898);
  assert.equal(comparison.baselineWins, 2666);
  assert.deepEqual([comparison.selectedOnly, comparison.referenceOnly], [1065, 833]);
  assert.equal(comparison.delta, 0.0464);
  const one = {trials: 1, seed: 17};
  assert.equal(run({...one, bowler: compareBowler}).ties, 1);
  assert.deepEqual(run({...one, bowler, compareBowler}).comparison,
    {baselineWins: 0, delta: 1, se: null, selectedOnly: 1, referenceOnly: 0});
});

// Independent enumerator for the last over: calculate the probability of
// defending outright by summing every possible next delivery, with memoisation.
function exactDefence(player) {
  const total = rows => rows.reduce((n, e) => n + e[3], 0);
  const probabilities = new Map();
  function add(rows, weight) {
    for (const [runs, legal, wicket, count] of rows) {
      const key = [runs, legal, wicket].join(",");
      probabilities.set(key, (probabilities.get(key) ?? 0) + weight * count / total(rows));
    }
  }
  function smooth(rows, weight) {
    add(rows, weight * total(rows) / (total(rows) + 120));
    add(season.league[1][2].events, weight * 120 / (total(rows) + 120));
  }
  smooth(season.teams[punjab].bat[1][2].events, 0.5);
  const events = player?.events ?? [];
  const fraction = total(events) / (total(events) + 60);
  add(events, 0.5 * fraction);
  smooth(season.teams[rcb].bowl[1][2].events, 0.5 * (1 - fraction));
  const outcomes = Array.from(probabilities, ([key, p]) => [...key.split(",").map(Number), p]);
  const cache = new Map();
  function solve(need, balls, wickets) {
    if (need <= 1) return 0; // A regulation tie is not a win.
    if (!balls || !wickets) return 1;
    const key = [need, balls, wickets].join(",");
    if (!cache.has(key)) {
      let sum = 0;
      for (const [runs, legal, wicket, p] of outcomes) {
        sum += p * solve(need - runs, balls - legal, wickets - wicket);
      }
      cache.set(key, sum);
    }
    return cache.get(key);
  }
  return solve(13, 6, 5);
}

test("50,000 trials agree with exact enumeration within one percentage point", () => {
  const options = nextOver(season, rcb, 114).records.filter(eligible);
  for (const player of [null, ...options]) {
    const exact = exactDefence(player);
    const actual = run({trials: 50000, bowler: player?.name}).firstWins / 50000;
    assert.ok(Math.abs(exact - actual) < 0.01, [player?.name, exact, actual].join(" "));
  }
});
