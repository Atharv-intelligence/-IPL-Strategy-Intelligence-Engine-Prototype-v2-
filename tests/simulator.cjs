// Run with node --test tests/simulator.cjs. No browser or packages required.
const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {simulate, replayChase} = require("../docs/simulator.js");

const phases = events => [0, 1, 2].map(() => ({events}));
function fixture(events = [[1, 1, 0, 1]]) {
  // Empty team phases fall back to the corresponding league events.
  const role = () => [phases([]), phases([])];
  const team = () => ({bat: role(), bowl: role()});
  return {teams: {A: team(), B: team()}, league: [phases(events), phases(events)]};
}

test("full match uses all three phase boundaries and stops a successful chase", () => {
  const data = fixture([[2, 1, 0, 1]]);
  data.league[0] = [1, 2, 3].map(runs => ({events: [[runs, 1, 0, 1]]}));
  const result = simulate(data, "A", "B", {trials: 3});
  const [first, second] = result.sample;
  assert.deepEqual(result.scores, [234, 234, 234]);
  assert.deepEqual(first.overs[5], {runs: 36, wickets: 0, balls: 36});
  assert.deepEqual(first.overs[14], {runs: 144, wickets: 0, balls: 90});
  assert.deepEqual(first.overs[19], {runs: 234, wickets: 0, balls: 120});
  assert.deepEqual(second.overs.at(-1), {runs: 236, wickets: 0, balls: 118});
  assert.equal(result.secondWins, 3);
});

test("the target is the winning score and a tie gets no Super Over", () => {
  const data = fixture();
  data.league[0] = []; // A fixed chase never samples the first innings.
  for (const [target, outcome] of [[120, "secondWins"], [121, "ties"], [122, "firstWins"]]) {
    const result = simulate(data, "A", "B", {target, trials: 5});
    assert.equal(result[outcome], 5);
    assert.equal(result.sample[0], null);
    assert.equal(result.scores, null);
    assert.equal(result.sample[1].balls, 120);
    assert.equal(result.sample[1].overs.length, 20);
  }
  assert.equal(simulate(fixture(), "A", "B", {trials: 1}).ties, 1);
});

test("a joint extra and wicket does not consume a legal ball, and ten wickets end play", () => {
  const data = fixture([[1, 0, 1, 1]]);
  const {sample, ties} = simulate(data, "A", "B", {trials: 1});
  const last = {runs: 10, wickets: 10, balls: 0};
  assert.deepEqual(sample[0], {...last, overs: [last]});
  assert.deepEqual(sample[1], sample[0]);
  assert.equal(ties, 1);
  const chase = simulate(data, "A", "B", {trials: 1, target: 1});
  assert.deepEqual(chase.sample[1].overs, [{runs: 1, wickets: 0, balls: 0}]);
});

test("a winning wide just after a completed over has its own final snapshot", () => {
  const data = fixture([[1, 1, 0, 1], [1, 0, 0, 1]]);
  const result = simulate(data, "A", "B", {seed: 2, target: 9, trials: 1});
  assert.deepEqual(result.sample[1].overs, [
    {runs: 8, wickets: 0, balls: 6}, {runs: 9, wickets: 0, balls: 6},
  ]);
});

test("a chase resumes at the supplied legal ball and crosses both phase boundaries", () => {
  const data = fixture();
  data.league[1] = [1, 2, 3].map(runs => ({events: [[runs, 1, 0, 1]]}));
  const start = Object.freeze({runs: 50, wickets: 2, balls: 35});
  const result = simulate(data, "A", "B", {target: 300, start, trials: 3});
  assert.equal(result.firstWins, 3);
  assert.equal(result.sample[0], null);
  const {overs} = result.sample[1];
  assert.equal(overs.length, 16);
  assert.deepEqual(overs[0], start);
  assert.notEqual(overs[0], start);
  assert.deepEqual(overs[1], {runs: 51, wickets: 2, balls: 36});
  assert.deepEqual(overs[2], {runs: 63, wickets: 2, balls: 42});
  assert.deepEqual(overs[10], {runs: 159, wickets: 2, balls: 90});
  assert.deepEqual(overs[11], {runs: 177, wickets: 2, balls: 96});
  assert.deepEqual(overs.at(-1), {runs: 249, wickets: 2, balls: 120});
  const death = {runs: 159, wickets: 2, balls: 90};
  const chase = simulate(data, "A", "B", {target: 161, start: death, trials: 1});
  assert.deepEqual(chase.sample[1].overs, [death, {runs: 162, wickets: 2, balls: 91}]);
});

test("one ball or one wicket left can end the chase, including on an extra", () => {
  const start = {runs: 189, wickets: 9, balls: 119};
  const last = target => simulate(fixture(), "A", "B", {target, start, trials: 2});
  assert.equal(last(190).secondWins, 2);
  assert.equal(last(191).ties, 2);
  assert.equal(last(192).firstWins, 2);
  const extra = fixture([[1, 0, 1, 1]]);
  const stopped = simulate(extra, "A", "B", {target: 191, start, trials: 2});
  assert.deepEqual(stopped.sample[1].overs, [start, {runs: 190, wickets: 10, balls: 119}]);
  assert.equal(stopped.ties, 2);
  const early = {runs: 1, wickets: 1, balls: 0};
  const won = simulate(extra, "A", "B", {target: 2, start: early, trials: 1});
  assert.deepEqual(won.sample[1].overs, [early, {runs: 2, wickets: 1, balls: 0}]);
});

test("an explicit fresh chase preserves the original sample and partial chases pair draws", () => {
  const data = fixture([[0, 1, 1, 5], [0, 1, 0, 25], [1, 1, 0, 48], [4, 1, 0, 22]]);
  const chase = (target, start) => simulate(data, "A", "B", {target, start, trials: 500});
  assert.deepEqual(chase(155, {runs: 0, wickets: 0, balls: 0}), chase(155));
  const start = {runs: 120, wickets: 5, balls: 90};
  const lower = chase(155, start), higher = chase(156, start);
  assert.deepEqual(chase(155, start), lower);
  assert.ok(higher.ties > 0 && higher.firstWins > 0 && higher.secondWins > 0);
  assert.equal(lower.secondWins, higher.secondWins + higher.ties);
});

test("reject incomplete, non-integer and finished starting states", () => {
  const data = fixture();
  const fresh = {runs: 0, wickets: 0, balls: 0};
  assert.throws(() => simulate(data, "A", "B", {start: fresh}), /fixed target/);
  const chase = start => simulate(data, "A", "B", {target: 191, start, trials: 1});
  assert.throws(() => chase(null), RangeError);
  for (const [key, limit] of [["runs", 191], ["wickets", 10], ["balls", 120]]) {
    for (const value of [undefined, NaN, "1", -1, 0.5, limit, limit + 1]) {
      assert.throws(() => chase({...fresh, [key]: value}), RangeError);
    }
  }
});

test("batting and bowling receive equal weight after separate league smoothing", () => {
  const data = fixture([[0, 1, 1, 100]]);
  data.teams.B.bat[1] = phases([[1, 1, 1, 120]]);
  data.teams.A.bowl[1] = phases([[1, 1, 1, 360]]);
  // Every draw costs a wicket. A chase needs six scoring draws out of ten.
  // P(run) = (120/240 + 360/480)/2. Compare with the exact binomial tail.
  const trials = 10000;
  function checkRate(p) {
    const expected = [210, 120, 45, 10, 1].reduce(
      (sum, ways, i) => sum + ways * p ** (6 + i) * (1 - p) ** (4 - i), 0
    );
    const result = simulate(data, "A", "B", {trials, target: 6});
    assert.ok(Math.abs(result.secondWins / trials - expected) < 0.015);
  }
  checkRate(0.625);
  data.teams.A.bowl[1] = phases([]);
  checkRate(0.25);
  assert.equal(simulate(data, "B", "A", {trials: 10, target: 1}).ties, 10);
});

test("a seed reproduces the sample and counts, with matched draws across targets", () => {
  const data = fixture([[0, 1, 1, 5], [0, 1, 0, 25], [1, 1, 0, 48], [4, 1, 0, 22]]);
  const result = simulate(data, "A", "B");
  assert.equal(result.firstWins + result.secondWins + result.ties, 5000);
  assert.deepEqual(simulate(data, "A", "B", {seed: 2025, trials: 5000}), result);
  assert.deepEqual(simulate(data, "A", "B", {trials: 1}).sample, result.sample);
  assert.notDeepEqual(simulate(data, "A", "B", {seed: 0, trials: 1}).sample, result.sample);
  assert.ok(result.scores[0] < result.scores[1] && result.scores[1] < result.scores[2]);
  const chase = target => simulate(data, "A", "B", {target, trials: 500});
  const lower = chase(155), higher = chase(156);
  assert.equal(lower.secondWins, higher.secondWins + higher.ties);
});

test("reject invalid teams, malformed options, missing league data and endless extras", () => {
  const data = fixture();
  for (const other of ["A", "C", "toString"]) {
    assert.throws(() => simulate(data, "A", other), RangeError);
  }
  for (const options of [{seed: -1}, {seed: 2 ** 32}, {trials: 0}, {trials: 50001},
                         {target: 0}, {target: 2.5}, {target: NaN}]) {
    assert.throws(() => simulate(data, "A", "B", options), RangeError);
  }
  assert.throws(() => simulate(fixture([]), "A", "B"), /Missing league/);
  assert.throws(() => simulate(fixture([[1, 0, 0, 1]]), "A", "B"), /could not finish/);
});

test("replay uses the score so far and earlier records, independent of how the chase ends", () => {
  const history = {
    bat: [[4, 1, 0, 40]], bowl: [[0, 1, 1, 20]],
    league: [[1, 1, 0, 5], [4, 1, 0, 2], [0, 1, 1, 1]],
  };
  const row = {history, target: 170, trials: 500, overs: [
    {runs: 120, wickets: 4, balls: 90},
    {runs: 132, wickets: 5, balls: 96, bowlers: ["X"]},
    {runs: 171, wickets: 5, balls: 102},
  ]};
  const original = structuredClone(row);
  const points = replayChase(row);
  assert.deepEqual(row, original);
  assert.deepEqual(replayChase(row), points);
  const alternate = {...row, result: "first", team_wins: 0, league_wins: 0, overs: [
    ...row.overs.slice(0, 2), {runs: 133, wickets: 10, balls: 101},
  ]};
  assert.deepEqual(replayChase(alternate).slice(0, 2), points.slice(0, 2));
  assert.ok(!Object.hasOwn(points[1], "bowlers"));
  assert.deepEqual(points.at(-1), {...row.overs.at(-1), teamWins: null, leagueWins: null});
});

test("a winning extra may finish the replay without advancing the legal ball count", () => {
  const history = {bat: [], bowl: [], league: [[1, 1, 0, 3]]};
  const overs = [{runs: 149, wickets: 3, balls: 90}, {runs: 150, wickets: 3, balls: 90}];
  assert.deepEqual(replayChase({history, target: 150, trials: 2, overs}), [
    {...overs[0], teamWins: 2, leagueWins: 2},
    {...overs[1], teamWins: null, leagueWins: null},
  ]);
});

test("reject malformed replay histories, skipped overs and play after the result", () => {
  const history = {bat: [], bowl: [], league: [[1, 1, 0, 3]]};
  const start = {runs: 110, wickets: 3, balls: 90};
  const end = {runs: 120, wickets: 3, balls: 94};
  const row = {history, target: 120, trials: 5, overs: [start, end]};
  for (const bad of [
    {trials: 0}, {target: 1.5}, {history: null}, {history: {...history, league: []}},
    {history: {...history, bat: [[1, 2, 0, 5]]}}, {history: {...history, bowl: [[1, 1, 0, -1]]}},
    {overs: [start]}, {overs: [start, {...start, balls: 96}]},
    {overs: [start, {...end, balls: 97}]}, {overs: [start, end, end]},
    {overs: [{...start, wickets: 10}, end]}, {overs: [start, {...end, wickets: 2}]},
  ]) assert.throws(() => replayChase({...row, ...bad}), RangeError);
});

test("both models reproduce the 55 published replays and match the simulator at all 223 active scores", () => {
  const script = readFileSync(require.resolve("../docs/team-data.js"), "utf8");
  const seasons = JSON.parse(script.slice(script.indexOf("{"), script.lastIndexOf("}") + 1));
  const rows = seasons["2025"].chaseReplay;
  assert.equal(rows.length, 55);
  let active = 0;
  const changes = [];
  for (const row of rows) {
    const points = replayChase(row);
    // Construct regular season inputs for the main simulation API. Other phases
    // keep the fixture default so an incorrect phase would sample different data.
    const league = fixture(), teams = fixture();
    league.league[1][2].events = teams.league[1][2].events = row.history.league;
    teams.teams.B.bat[1][2].events = row.history.bat;
    teams.teams.A.bowl[1][2].events = row.history.bowl;
    for (const [i, p] of points.slice(0, -1).entries()) {
      active++;
      if (i) changes.push([row.match_id, p.balls / 6, p.teamWins - points[i - 1].teamWins]);
      assert.equal(p.balls, 90 + 6 * i);
      const options = {start: row.overs[i], target: row.target, trials: row.trials, seed: 2025};
      assert.equal(p.teamWins, simulate(teams, "A", "B", options).secondWins);
      assert.equal(p.leagueWins, simulate(league, "A", "B", options).secondWins);
    }
    assert.deepEqual(points[0], {
      runs: row.runs, wickets: row.wickets, balls: 90,
      teamWins: row.team_wins, leagueWins: row.league_wins,
    }, String(row.match_id));
    assert.deepEqual(points.at(-1), {
      runs: row.end_runs, wickets: row.end_wickets, balls: row.end_balls,
      teamWins: null, leagueWins: null,
    }, String(row.match_id));
    if (row.match_id === 1473511) {
      assert.deepEqual(points.map(p => p.teamWins), [290, 613, 261, 20, 5, null]);
      assert.deepEqual(points.map(p => p.leagueWins), [188, 484, 215, 11, 4, null]);
    }
  }
  assert.equal(active, 223);
  assert.equal(changes.length, 168);
  changes.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]));
  assert.deepEqual(changes[0], [1473479, 19, -2829]); // −56.58 percentage points
});
