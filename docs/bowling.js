// Bowling comparisons and observed workloads in replayed chases.
const IPLBowling = (() => {
  "use strict";
  const eligible = p => p.balls >= 24 && p.matches >= 3;

  function usageAt(row, over) {
    if (!Number.isInteger(over) || over < 15 || over > 19 ||
        !Array.isArray(row?.openingBowlers) || row.openingBowlers.length !== 14 ||
        !Array.isArray(row.overs) || row.overs.length > 6 || over - 15 >= row.overs.length - 1) {
      throw new RangeError("Choose a completed over from 15 to 19 before the chase ends.");
    }
    const usage = new Map();
    for (let n = 1; n <= over; n++) {
      const names = n < 15 ? row.openingBowlers[n - 1] : row.overs[n - 15]?.bowlers;
      if (!Array.isArray(names) || !names.length || new Set(names).size !== names.length ||
          [...names].some(name => typeof name !== "string" || !name.trim())) {
        throw new RangeError(`Invalid bowling record for over ${n}.`);
      }
      // Both participants in a split over use a quota slot.
      for (const name of names) {
        const overs = (usage.get(name)?.overs ?? 0) + 1;
        const previous = n === over;
        usage.set(name, {name, overs, previous, canBowl: overs < 4 && !previous});
      }
    }
    return [...usage.values()];
  }

  function leaders(pool) {
    if (pool.length < 2 || pool.some(p => !p.balls)) return null;
    function best(key, direction) {
      // Use integer cross-products. Rounded display rates can hide differences.
      const gap = (a, b) => a[key] * b.balls - b[key] * a.balls;
      const top = pool.reduce((a, b) => direction * gap(a, b) > 0 ? a : b);
      return pool.filter(p => gap(p, top) === 0);
    }
    return {
      runs: best("runs", -1),
      wickets: pool.some(p => p.wickets) ? best("wickets", 1) : [],
    };
  }

  function without(p, id) {
    const game = p.games.find(g => g[0] === id);
    const [, balls, runs, wickets] = game || [id, 0, 0, 0];
    return {
      name: p.name, matches: p.matches - (game ? 1 : 0),
      balls: p.balls - balls, runs: p.runs - runs, wickets: p.wickets - wickets,
      game,
    };
  }

  function sensitivity(pool) {
    const original = leaders(pool);
    if (!original) return [];
    const ids = new Set(pool.flatMap(p => p.games.map(g => g[0])));
    return [...ids].sort((a, b) => a - b).map(id => {
      // Freeze the original shortlist, even if a spell takes a bowler below
      // the screen. Removing him would also change the question being tested.
      const rows = pool.map(p => without(p, id));
      const after = leaders(rows);
      // Both lists preserve the original pool order, including exact ties.
      const changed = key => after && (after[key].length !== original[key].length ||
        after[key].some((p, i) => p.name !== original[key][i].name));
      return {id, rows, leaders: after, runsChanged: changed("runs"), wicketsChanged: changed("wickets")};
    });
  }

  // The first delivery identifies the actual bowler, even for a split over
  // or a chase that ended before the next legal ball. No later score is used.
  function backtest(rows, simulateReplay) {
    const trials = 5000;
    const decisions = [], ids = new Set();
    for (const row of rows) {
      const {match_id: matchId, date, target, history, priorBowlers, overs, result} = row;
      if (ids.has(matchId)) throw new RangeError("Each chase must appear only once.");
      ids.add(matchId);
      if (!["first", "second", "tie"].includes(result)) throw new RangeError("Invalid regulation result.");
      const defended = Number(result === "first");
      let counted = false;
      for (let i = 0; i < overs.length - 1; i++) {
        const after = 15 + i;
        const bowler = overs[i + 1].bowlers?.[0];
        if (typeof bowler !== "string" || !bowler.trim()) throw new RangeError("Missing next bowler.");
        const spell = usageAt(row, after).find(p => p.name === bowler);
        const player = priorBowlers.find(p => p.name === bowler);
        const balls = player?.balls ?? 0, matches = player?.matches ?? 0;
        const status = !spell ? "unseen" : !spell.canBowl ? "limit" :
          !player || !eligible(player) ? "sample" : counted ? "later" : "scored";
        const entry = {matchId, date, after, bowler, balls, matches, status, defended};
        decisions.push(entry);
        if (status !== "scored" && status !== "later") continue;

        // Both models get the same checkpoint and draws. Neither sees the
        // outcome, the rest of the innings or any full-season profiles.
        const snapshot = {target, history, priorBowlers, overs: overs.slice(0, i + 1)};
        const run = simulateReplay(snapshot, after, {seed: 2025, trials, bowler});
        const teamWins = run.comparison.baselineWins, bowlerWins = run.firstWins;
        const loss = wins => (wins / trials - defended) ** 2;
        Object.assign(entry, {teamWins, bowlerWins, trials, teamLoss: loss(teamWins), bowlerLoss: loss(bowlerWins)});
        counted = true;
      }
    }

    // Give each match one vote at the earliest qualifying decision.
    const scored = decisions.filter(d => d.status === "scored");
    const mean = key => scored.length ? scored.reduce((sum, d) => sum + d[key], 0) / scored.length : null;
    return {
      decisions, scored, teamBrier: mean("teamLoss"), bowlerBrier: mean("bowlerLoss"),
      better: scored.filter(d => d.bowlerLoss < d.teamLoss).length,
      equal: scored.filter(d => d.bowlerLoss === d.teamLoss).length,
    };
  }

  return {eligible, leaders, sensitivity, usageAt, backtest};
})();

if (typeof module !== "undefined" && module.exports) module.exports = IPLBowling;
