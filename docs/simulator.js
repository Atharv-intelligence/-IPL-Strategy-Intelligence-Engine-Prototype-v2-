// Replay joint (team runs, legal delivery, team wicket) events from one IPL season.
const IPLSimulator = (() => {
  "use strict";
  const PRIOR = 120;
  const STREAM_SIZE = 1024;
  const FROM_ZERO = {runs: 0, wickets: 0, balls: 0};

  // Give each innings its own block of deterministic draws. A quicker chase
  // cannot shift the next trial's sequence when comparing two targets.
  function uniform(seed, index) {
    // Weyl sequence with the MurmurHash3 32-bit finalizer.
    let x = seed + Math.imul(index + 1, 0x9e3779b9);
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }

  function sampler(batting, bowling, league) {
    const count = rows => rows.reduce((sum, row) => sum + row[3], 0);
    const total = count(league);
    if (!total) throw new RangeError("Missing league deliveries for this innings and phase.");

    // Each side gets half the weight after adding PRIOR delivery events
    // distributed like the league. An empty team phase uses only the league.
    const batWeight = 0.5 / (count(batting) + PRIOR);
    const bowlWeight = 0.5 / (count(bowling) + PRIOR);
    const events = [];
    function add(rows, weight) {
      for (const [runs, legal, wicket, n] of rows) {
        events.push({runs, legal, wicket, mass: n * weight});
      }
    }
    add(batting, batWeight);
    add(bowling, bowlWeight);
    add(league, PRIOR * (batWeight + bowlWeight) / total);

    // Most common outcomes first for shorter searches in the simulation loop.
    events.sort((a, b) => b.mass - a.mass);
    let cumulative = 0;
    for (const event of events) {
      cumulative += event.mass;
      event.limit = cumulative;
    }
    events[events.length - 1].limit = 1;
    return draw => {
      for (const event of events) if (draw < event.limit) return event;
    };
  }

  function prepare(season, batter, bowler, inning) {
    const bat = season.teams[batter].bat[inning];
    const bowl = season.teams[bowler].bowl[inning];
    return [0, 1, 2].map(phase => sampler(
      bat[phase]?.events ?? [], bowl[phase]?.events ?? [],
      season.league[inning]?.[phase]?.events ?? []
    ));
  }

  // Completed legal balls determine the phase of the next delivery.
  const phaseIndex = balls => balls < 36 ? 0 : balls < 90 ? 1 : 2;

  function play(phases, target, seed, stream, record, initial = FROM_ZERO) {
    let {runs, wickets, balls} = initial;
    const overs = record ? [] : null;
    // The input score anchors the chart. Only subsequent deliveries are sampled.
    if (record && (runs || wickets || balls)) overs.push({runs, wickets, balls});
    const start = stream * STREAM_SIZE;
    for (let i = 0; i < STREAM_SIZE; i++) {
      const draw = uniform(seed, start + i);
      const event = phases[phaseIndex(balls)](draw);
      balls += event.legal;
      runs += event.runs;
      // Once the winning run scores, a later run-out cannot change the chase.
      if (runs < target) wickets += event.wicket;
      const done = balls === 120 || wickets === 10 || runs >= target;
      if (record && (done || (event.legal && balls % 6 === 0))) {
        overs.push({runs, wickets, balls});
      }
      if (done) return {runs, wickets, balls, overs};
    }
    throw new RangeError("Innings could not finish. Check the legal delivery counts.");
  }

  function checkTrials(trials) {
    if (!Number.isInteger(trials) || trials < 1 || trials > 50000) {
      throw new RangeError("Choose between 1 and 50,000 whole trials.");
    }
  }

  function simulate(season, first, second, {seed = 2025, trials = 5000, target = null, start} = {}) {
    if (!season?.teams || first === second ||
        !Object.hasOwn(season.teams, first) || !Object.hasOwn(season.teams, second)) {
      throw new RangeError("Choose two different teams from this season.");
    }
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError("Seed must be an unsigned 32-bit integer.");
    }
    checkTrials(trials);
    if (target !== null && (!Number.isSafeInteger(target) || target < 1)) {
      throw new RangeError("Set a positive whole number of runs to win.");
    }
    if (start !== undefined) {
      if (target === null) throw new RangeError("A chase in progress needs a fixed target.");
      if (!Number.isInteger(start?.runs) || start.runs < 0 || start.runs >= target ||
          !Number.isInteger(start.wickets) || start.wickets < 0 || start.wickets >= 10 ||
          !Number.isInteger(start.balls) || start.balls < 0 || start.balls >= 120) {
        throw new RangeError("Enter whole runs below the target, 0–9 wickets lost and 0–119 legal balls bowled.");
      }
    }

    const opening = target === null ? prepare(season, first, second, 0) : null;
    const chasing = prepare(season, second, first, 1);
    return runTrials(opening, chasing, seed, trials, target, start);
  }

  function runTrials(opening, chasing, seed, trials, target, start) {
    let firstWins = 0, secondWins = 0, ties = 0, sample;
    const totals = [];
    for (let trial = 0; trial < trials; trial++) {
      const card = opening ? play(opening, Infinity, seed, trial * 2, trial === 0) : null;
      if (card) totals.push(card.runs);
      const goal = target ?? (card.runs + 1);
      const chase = play(chasing, goal, seed, trial * 2 + 1, trial === 0, start);
      if (chase.runs >= goal) secondWins++;
      else if (chase.runs === goal - 1) ties++;
      else firstWins++;
      if (trial === 0) sample = [card, chase];
    }
    totals.sort((a, b) => a - b);
    const scores = opening ? [10, 50, 90].map(p => totals[Math.ceil(trials * p / 100) - 1]) : null;
    return {firstWins, secondWins, ties, scores, sample};
  }

  // For the historical replay, only second-innings events from overs 16–20
  // on earlier match dates are available. Both models restart at each score
  // with the same draws as the published 15-over backtest.
  function replayChase({history, overs, target, trials} = {}) {
    checkTrials(trials);
    if (!Number.isSafeInteger(target) || target < 1 ||
        !Array.isArray(overs) || overs.length < 2 || overs.length > 6) {
      throw new RangeError("Expected a target, a 15-over score and the chase through its finish.");
    }
    for (const rows of [history?.bat, history?.bowl, history?.league]) {
      if (!Array.isArray(rows) || rows.some(e => !Array.isArray(e) || e.length !== 4 ||
          !Number.isSafeInteger(e[0]) || e[0] < 0 || ![0, 1].includes(e[1]) ||
          ![0, 1].includes(e[2]) || !Number.isSafeInteger(e[3]) || e[3] < 1)) {
        throw new RangeError("Invalid historical delivery counts.");
      }
    }
    const {bat, bowl, league} = history;
    const teams = [null, null, sampler(bat, bowl, league)];
    const leagueOnly = [null, null, sampler([], [], league)];
    return overs.map(({runs, wickets, balls}, i) => {
      const previous = overs[i - 1] ?? FROM_ZERO;
      const finished = runs >= target || wickets === 10 || balls === 120;
      // A winning wide can end a chase at the same legal ball as the prior over.
      const overEnd = 90 + 6 * i;
      const onSchedule = finished ? balls >= previous.balls && balls <= overEnd : balls === overEnd;
      if (!Number.isSafeInteger(runs) || runs < previous.runs || !Number.isInteger(wickets) ||
          wickets < previous.wickets || wickets > 10 || !Number.isInteger(balls) || !onSchedule ||
          finished !== (i === overs.length - 1)) {
        throw new RangeError("Invalid sequence of chase scores.");
      }
      const start = {runs, wickets, balls};
      if (finished) return {...start, teamWins: null, leagueWins: null};
      const wins = phases => runTrials(null, phases, 2025, trials, target, start).secondWins;
      return {...start, teamWins: wins(teams), leagueWins: wins(leagueOnly)};
    });
  }

  return {simulate, phaseIndex, replayChase};
})();

if (typeof module !== "undefined" && module.exports) module.exports = IPLSimulator;
