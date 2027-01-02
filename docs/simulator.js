// Replay joint (team runs, legal delivery, team wicket) events from one IPL season.
const IPLSimulator = (() => {
  "use strict";
  const PRIOR = 120;
  const PLAYER_PRIOR = 60;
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

  const count = rows => rows.reduce((sum, row) => sum + row[3], 0);
  const individualWeight = n => 0.5 / (n + PLAYER_PRIOR);

  // Use the same delivery counts and weights for the explanation and the draw.
  // A scoreboard event can include runs or a wicket outside the bowler's figures.
  function bowlerInputs(events) {
    const deliveries = count(events);
    const direct = deliveries * individualWeight(deliveries);
    return {
      deliveries, direct, defence: 0.5 - direct, batting: 0.5, prior: PLAYER_PRIOR,
      runs: events.reduce((sum, [runs, , , n]) => sum + runs * n, 0),
      wickets: events.reduce((sum, [, , wicket, n]) => sum + wicket * n, 0),
    };
  }

  function sampler(batting, bowling, league, player = []) {
    const total = count(league);
    if (!total) throw new RangeError("Missing league deliveries for this innings and phase.");

    // Each side gets half the weight after adding PRIOR delivery events
    // distributed like the league. An empty team phase uses only the league.
    const batWeight = 0.5 / (count(batting) + PRIOR);
    // For a chosen over, blend the bowler's delivery history with 60
    // events from the usual smoothed defence. The batting half stays fixed.
    const playerWeight = individualWeight(count(player));
    const bowlWeight = PLAYER_PRIOR * playerWeight / (count(bowling) + PRIOR);
    const events = [];
    function add(rows, weight) {
      for (const [runs, legal, wicket, n] of rows) {
        events.push({runs, legal, wicket, mass: n * weight});
      }
    }
    add(batting, batWeight);
    add(bowling, bowlWeight);
    add(league, PRIOR * (batWeight + bowlWeight) / total);
    add(player, playerWeight);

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

  // A captain cannot replace the bowler partway through an ordinary over.
  function nextOver(season, defending, balls) {
    if (!Number.isInteger(balls) || balls < 0 || balls > 120) throw new RangeError("Invalid legal ball count.");
    const from = 6 * Math.ceil(balls / 6);
    if (from >= 120) return null;
    const phase = phaseIndex(from);
    const records = season.teams[defending].bowlers?.[1]?.[phase] ?? [];
    return {from, number: from / 6 + 1, phase, records};
  }

  function checkEvents(rows) {
    if (!Array.isArray(rows) || rows.some(e => !Array.isArray(e) || e.length !== 4 ||
        !Number.isSafeInteger(e[0]) || e[0] < 0 || ![0, 1].includes(e[1]) ||
        ![0, 1].includes(e[2]) || !Number.isSafeInteger(e[3]) || e[3] < 1)) {
      throw new RangeError("Invalid historical delivery counts.");
    }
  }

  function playerEvents(records, bowler) {
    const player = Array.isArray(records) && records.find(p => p.name === bowler);
    if (!player?.balls) throw new RangeError("Choose a defending bowler with a record for the next full over.");
    checkEvents(player.events);
    if (!player.events.length ||
        player.events.reduce((n, e) => n + e[1] * e[3], 0) !== player.balls) {
      throw new RangeError("Bowler deliveries disagree with legal balls.");
    }
    return player.events;
  }

  function overPlan(season, first, second, start, bowler) {
    const over = nextOver(season, first, start?.balls ?? 0);
    const events = playerEvents(over?.records, bowler);
    const {from, phase} = over;
    const sample = sampler(season.teams[second].bat[1][phase].events,
      season.teams[first].bowl[1][phase].events, season.league[1][phase].events, events);
    return {from, sample};
  }

  function play(phases, target, seed, stream, record, initial = FROM_ZERO, plan) {
    let {runs, wickets, balls} = initial;
    const overs = record ? [] : null;
    // The input score anchors the chart. Only subsequent deliveries are sampled.
    if (record && (runs || wickets || balls)) overs.push({runs, wickets, balls});
    const start = stream * STREAM_SIZE;
    for (let i = 0; i < STREAM_SIZE; i++) {
      const draw = uniform(seed, start + i);
      const useBowler = plan && balls >= plan.from && balls < plan.from + 6;
      const event = (useBowler ? plan.sample : phases[phaseIndex(balls)])(draw);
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

  function checkScenario(seed, trials, target, start, bowler, compareBowler) {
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

    if (bowler !== null && target === null) throw new RangeError("Choose a bowler in chase mode.");
    if (compareBowler !== null && (bowler === null || bowler === compareBowler)) {
      throw new RangeError("Choose two different bowlers to compare.");
    }
  }

  function simulate(season, first, second, {
    seed = 2025, trials = 5000, target = null, start, bowler = null, compareBowler = null,
  } = {}) {
    if (!season?.teams || first === second ||
        !Object.hasOwn(season.teams, first) || !Object.hasOwn(season.teams, second)) {
      throw new RangeError("Choose two different teams from this season.");
    }
    checkScenario(seed, trials, target, start, bowler, compareBowler);
    const plan = bowler === null ? null : overPlan(season, first, second, start, bowler);
    const reference = compareBowler === null ? null : overPlan(season, first, second, start, compareBowler);
    const opening = target === null ? prepare(season, first, second, 0) : null;
    const chasing = prepare(season, second, first, 1);
    return runTrials(opening, chasing, seed, trials, target, start, plan, reference);
  }

  function runTrials(opening, chasing, seed, trials, target, start, plan, reference) {
    let firstWins = 0, secondWins = 0, ties = 0, sample;
    let baselineWins = 0, selectedOnly = 0, referenceOnly = 0;
    const totals = [];
    for (let trial = 0; trial < trials; trial++) {
      const card = opening ? play(opening, Infinity, seed, trial * 2, trial === 0) : null;
      if (card) totals.push(card.runs);
      const goal = target ?? (card.runs + 1);
      const chase = play(chasing, goal, seed, trial * 2 + 1, trial === 0, start, plan);
      if (plan) {
        // Use the same per-trial draws for the other bowler or the team mix.
        // A tie counts as neither a defensive win nor a successful chase.
        const baseline = play(chasing, goal, seed, trial * 2 + 1, false, start, reference);
        const defended = baseline.runs < goal - 1;
        if (defended) baselineWins++;
        if (defended && chase.runs >= goal - 1) referenceOnly++;
        if (!defended && chase.runs < goal - 1) selectedOnly++;
      }
      if (chase.runs >= goal) secondWins++;
      else if (chase.runs === goal - 1) ties++;
      else firstWins++;
      if (trial === 0) sample = [card, chase];
    }
    totals.sort((a, b) => a - b);
    const scores = opening ? [10, 50, 90].map(p => totals[Math.ceil(trials * p / 100) - 1]) : null;
    const result = {firstWins, secondWins, ties, scores, sample};
    if (plan) {
      // Per-pair difference D is -1, 0 or 1, so sum(D²) = changed.
      const changed = selectedOnly + referenceOnly;
      const delta = (firstWins - baselineWins) / trials;
      const se = trials > 1 ? Math.sqrt(Math.max(0, changed / trials - delta * delta) / (trials - 1)) : null;
      result.comparison = {baselineWins, delta, se};
      if (reference) Object.assign(result.comparison, {selectedOnly, referenceOnly});
    }
    return result;
  }

  function replayHistory(history) {
    for (const rows of [history?.bat, history?.bowl, history?.league]) checkEvents(rows);
    return history;
  }

  // Read just the requested checkpoint. Even a hypothetical target must start
  // from a chase that was still live, using only earlier dates for every draw.
  function simulateReplay(row, after, {
    seed = 2025, trials = 5000, target = row?.target, bowler = null, compareBowler = null,
  } = {}) {
    if (!Number.isInteger(after) || after < 15 || after > 19 || !Array.isArray(row?.overs)) {
      throw new RangeError("Choose a completed over from 15 to 19.");
    }
    const start = row.overs[after - 15];
    if (start?.balls !== after * 6 || !Number.isSafeInteger(row.target) || start.runs >= row.target) {
      throw new RangeError("Choose an over-end score before the chase finished.");
    }
    checkScenario(seed, trials, target, start, bowler, compareBowler);
    const {bat, bowl, league} = replayHistory(row.history);
    const teams = [null, null, sampler(bat, bowl, league)];
    const plan = name => name === null ? null : {
      from: start.balls, sample: sampler(bat, bowl, league, playerEvents(row.priorBowlers, name)),
    };
    return runTrials(null, teams, seed, trials, target, start, plan(bowler), plan(compareBowler));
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
    const {bat, bowl, league} = replayHistory(history);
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

  return {simulate, simulateReplay, phaseIndex, replayChase, nextOver, bowlerInputs};
})();

if (typeof module !== "undefined" && module.exports) module.exports = IPLSimulator;
