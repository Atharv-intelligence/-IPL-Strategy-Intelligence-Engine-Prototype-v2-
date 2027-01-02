(function teamDashboard() {
  "use strict";
  const el = id => document.getElementById(id);
  const phases = ["Powerplay", "Middle", "Death"];
  const windows = ["1–6", "7–15", "16–20"];
  const trials = 5000;
  const first = el("batFirst"), second = el("chasing"), year = el("teamSeason");
  const target = el("targetRuns");
  const picker = el("overBowler"), alternative = el("compareBowler");
  const current = el("chaseRuns"), lost = el("chaseWickets"), played = el("chaseOvers");
  const final = teamSeasons["2025"].finalChase;
  const phase = el("bowlingPhase");
  const {eligible, leaders, sensitivity} = IPLBowling;
  const spellCheck = el("bowlingCheck"), fixture = el("spellMatch");
  const shortDate = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", timeZone: "UTC"});
  const omitted = new Set();
  const copy = el("copyScenario");
  const seasons = Object.keys(teamSeasons).sort().reverse();
  const season = () => teamSeasons[year.value];
  const code = name => name === "Punjab Kings" ? "PBKS" : name === "Kings XI Punjab" ? "KXIP"
    : name.split(" ").map(word => word[0]).join("");
  let inning = 0, fixed = false, seed = 2025;
  let loadedChase = null, earlier = false;

  function choose(select, names, value) {
    select.replaceChildren(...names.map(name => new Option(name, name)));
    if (names.includes(value)) select.value = value;
  }

  function populate(a, b, exclusions = [], requested = "", compare = "") {
    const names = Object.keys(season().teams);
    // Keep the franchise selected across a rename without pooling its records.
    const renames = [
      ["Royal Challengers Bangalore", "Royal Challengers Bengaluru"],
      ["Delhi Daredevils", "Delhi Capitals"],
      ["Kings XI Punjab", "Punjab Kings"],
      ["Rising Pune Supergiants", "Rising Pune Supergiant"],
    ];
    const bySeason = name => names.includes(name) ? name :
      renames.find(pair => pair.includes(name))?.find(alias => names.includes(alias));
    a = bySeason(a);
    b = bySeason(b);
    if (!names.includes(a)) a = names.find(name => name !== b);
    if (!names.includes(b) || b === a) b = names.find(name => name !== a);
    choose(first, names.filter(name => name !== b), a);
    choose(second, names.filter(name => name !== a), b);
    spellCheck.open = false;
    omitted.clear();
    for (const name of exclusions) omitted.add(name);
    renderPhases();
    run(requested, compare);
  }

  const rate = (p, key = "runs") => p.balls ? (key === "runs" ? 6 : 100) * p[key] / p.balls : null;
  const small = p => p.balls < 60 || p.matches < 3;

  function plan(rows, batter, bowler) {
    const supported = rows.filter(r => !small(r.bat) && !small(r.bowl));
    const title = el("planTitle"), detail = el("planDetail");
    const review = el("reviewBowlers");
    review.textContent = `Review ${bowler} bowlers ↓`;
    review.onclick = null;
    if (!supported.length) {
      title.textContent = "Too little history to rank the phases";
      detail.textContent = "Check the totals or try a different season.";
      return;
    }
    const gap = r => (rate(r.bat) + rate(r.bowl)) / 2 - rate(r.league);
    const best = supported.sort((a, b) => gap(b) - gap(a))[0];
    const {bat, bowl, index, league} = best;
    review.textContent = `Review ${bowler} bowlers in overs ${windows[index]} ↓`;
    review.onclick = () => {
      if (phase.value !== best.name) {
        phase.value = best.name;
        phase.onchange();
      }
    };
    const edge = gap(best);
    title.textContent = edge > 0
      ? `Where ${batter} could press · Overs ${windows[index]}`
      : `Smallest scoring gap for ${batter} · Overs ${windows[index]}`;
    detail.textContent = `${batter} scored ${rate(bat).toFixed(2)} per over and ${bowler} conceded ${rate(bowl).toFixed(2)}. ` +
      `Their average was ${Math.abs(edge).toFixed(2)} runs per over ${edge < 0 ? "below" : "above"} the league. ` +
      `${batter} lost ${rate(bat, "wickets").toFixed(2)} wickets per 100 legal balls, compared with ` +
      `${rate(league, "wickets").toFixed(2)} across the league. Sample covers ${bat.matches} batting and ${bowl.matches} bowling matches.`;
  }

  function renderPhases() {
    clearShare();
    const {teams, league} = season();
    const [a, b] = inning ? [second.value, first.value] : [first.value, second.value];
    const bat = code(a), bowl = code(b);
    for (const [i, id] of ["inningsOne", "inningsTwo"].entries()) {
      el(id).textContent = `${code(i ? second.value : first.value)} batting`;
      el(id).setAttribute("aria-pressed", i === inning);
    }
    el("teamContext").textContent = `${year.value} · ${inning ? "Second" : "First"} innings · All opponents`;
    const rows = phases.map((name, index) => ({
      name, index, bat: teams[a].bat[inning][index], bowl: teams[b].bowl[inning][index],
      league: league[inning][index],
    }));
    const key = el("phaseMetric").value;
    const value = p => rate(p, key);
    const metric = p => p.balls ? value(p).toFixed(key === "dots" ? 1 : 2) + (key === "dots" ? "%" : "") : "—";
    const scale = Math.max(1, ...rows.flatMap(r => [value(r.bat), value(r.bowl), value(r.league)])) * 1.05;
    const width = p => 100 * value(p) / scale;
    const bar = (label, p, baseline, cls) => `<div class="phase-row ${cls}">
      <span>${label}</span><div class="rail"><i style="width:${width(p)}%"></i>
      <b style="left:${width(baseline)}%"></b></div><strong>${metric(p)}</strong></div>`;
    el("phasePlot").innerHTML = rows.map(r => `<div class="phase">
      <div class="line"><strong>${r.name} <span>· ${windows[r.index]}</span></strong>
      <span>League ${metric(r.league)}</span></div>
      ${bar(bat + " batting", r.bat, r.league, inning ? "side-b" : "side-a")}
      ${bar(bowl + " bowling", r.bowl, r.league, inning ? "side-a" : "side-b")}
      ${small(r.bat) || small(r.bowl) ? '<small class="small">Small sample · excluded from phase ranking</small>' : ""}
    </div>`).join("");
    const row = (label, p) => `<tr><th scope="row">${label}</th><td>${p.matches}</td><td>${p.balls}</td>
      <td>${p.runs}</td><td>${p.wickets}</td><td>${p.dots}</td></tr>`;
    el("phaseTable").innerHTML = `<thead><tr><th>Phase</th><th>Matches</th><th>Balls</th>
      <th>Runs</th><th>Wkts</th><th>Dots</th></tr></thead><tbody>` +
      rows.map(r => row(`${r.name} · ${bat} bat`, r.bat) + row(`${r.name} · ${bowl} bowl`, r.bowl)
        + row(`${r.name} · League`, r.league)).join("") + "</tbody>";
    plan(rows, bat, bowl);
    renderBowling(b, teams[b].bowlers[inning][phases.indexOf(phase.value)]);
  }

  function showSpells({id, rows, leaders, runsChanged, wicketsChanged}, opponent) {
    const replay = el("replaySpell");
    replay.hidden = !teamSeasons["2025"].chaseReplay.some(r => r.match_id === id);
    replay.onclick = () => {
      el("replayMatch").value = id;
      el("replayMatch").onchange();
    };
    el("spellFixture").textContent = `vs ${opponent} · Match ${id}`;
    function describe(key, title, changed) {
      const label = document.createElement("strong");
      const top = leaders?.[key];
      label.textContent = !top ? "Too few balls to compare" : top.length ?
        top.map(p => p.name).join(" · ") + (top.length > 1 ? " (tied)" : "") : "No credited wickets";
      const status = !top ? "" : changed ? " · changed" : " · unchanged";
      el(key === "runs" ? "spellEconomy" : "spellWickets").replaceChildren(title + " · ", label, status);
    }
    describe("runs", "Lowest economy", runsChanged);
    describe("wickets", "Highest wicket rate", wicketsChanged);
    const short = rows.filter(p => !eligible(p)).map(p => p.name);
    el("spellWarning").hidden = !short.length;
    el("spellWarning").textContent = "Below the original sample cutoff after removal · " + short.join(", ");

    const body = el("spellRows");
    body.replaceChildren();
    const count = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
    function entry(cell, value, detail) {
      cell.textContent = value;
      const note = document.createElement("small");
      note.textContent = detail;
      cell.append(note);
    }
    for (const p of rows) {
      const row = body.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      row.append(heading);
      entry(heading, p.name, `${count(p.balls, "ball")} · ${p.matches} matches`);
      const removed = row.insertCell();
      if (p.game) {
        const [, balls, runs, wickets] = p.game;
        entry(removed, count(balls, "ball"), `${count(runs, "run")} · ${count(wickets, "wkt")}`);
      } else removed.textContent = "None";
      for (const key of ["runs", "wickets"]) {
        const cell = row.insertCell();
        entry(cell, p.balls ? rate(p, key).toFixed(2) : "—", count(p[key], key === "runs" ? "run" : "wkt"));
        if (leaders?.[key].includes(p)) cell.className = key === "runs" ? "best-run" : "best-wicket";
      }
    }
  }

  function reviewMatches(pool) {
    const previous = spellCheck.open && fixture.value;
    const checks = sensitivity(pool);
    const valid = checks.filter(c => c.leaders);
    const changes = valid.filter(c => c.runsChanged || c.wicketsChanged);
    const both = changes.find(c => c.runsChanged && c.wicketsChanged);
    const skipped = checks.length - valid.length;
    el("bowlingImpact").textContent = (valid.length ?
      `Leaders change in ${changes.length} of ${valid.length} checks` : "Too few balls left") +
      (skipped ? ` · ${skipped} inconclusive` : "");
    el("spellCounts").textContent = valid.length ?
      `Economy leaders changed in ${valid.filter(c => c.runsChanged).length} of ${valid.length} checks. ` +
      `Wicket-rate leaders changed in ${valid.filter(c => c.wicketsChanged).length} of ${valid.length}.` : "";
    const side = inning ? first.value : second.value;
    const {fixtures} = season();
    const opponent = id => fixtures[id][1] === side ? fixtures[id][2] : fixtures[id][1];
    fixture.replaceChildren(...checks.map(c => {
      const day = shortDate.format(new Date(fixtures[c.id][0]));
      const impact = !c.leaders ? "Too few balls" : c.runsChanged && c.wicketsChanged ? "Both leads change"
        : c.runsChanged ? "Economy lead changes" : c.wicketsChanged ? "Wicket lead changes" : "Same leaders";
      return new Option(`${day} vs ${code(opponent(c.id))} · ${impact}`, c.id);
    }));
    const chosen = checks.find(c => String(c.id) === previous) || both || changes[0] || checks[0];
    fixture.value = String(chosen.id);
    fixture.onchange = () => {
      clearShare();
      const chosen = checks[fixture.selectedIndex];
      showSpells(chosen, opponent(chosen.id));
    };
    showSpells(chosen, opponent(chosen.id));
    spellCheck.hidden = false;
  }

  function compareOptions(records) {
    const pool = records.filter(p => eligible(p) && !omitted.has(p.name));
    const warning = el("bowlingWarning");
    warning.hidden = pool.length >= 2;
    el("bowlingLeaders").hidden = !warning.hidden;
    if (pool.length < 2) {
      spellCheck.hidden = true;
      spellCheck.open = false;
      fixture.replaceChildren();
      warning.textContent = records.length
        ? `Selected bowlers meeting both cutoffs · ${pool.length} of ${records.length}. A comparison needs at least two.`
        : "No deliveries recorded for this phase.";
      return;
    }
    function card(id, rows, key, units) {
      const none = !rows.length;
      el(id + "Lead").textContent = none ? "No credited wickets" : rows.map(p => p.name).join(" · ");
      el(id + "Detail").textContent = none ? "No difference in this sample" :
        `${rate(rows[0], key).toFixed(2)} ${units} · ` + (rows.length > 1 ? `${rows.length} tied` :
          `${rows[0].balls} balls in ${rows[0].matches} matches`);
    }
    const best = leaders(pool);
    card("economy", best.runs, "runs", "runs per over");
    card("wicket", best.wickets, "wickets", "per 100 balls");
    // An older cached season file may only have aggregate records.
    if (season().fixtures && pool.every(p => p.games)) reviewMatches(pool);
    else spellCheck.hidden = true;
  }

  function renderBowling(side, records) {
    el("bowlingContext").textContent = `${side} · ${year.value} · ${inning ? "Second" : "First"} innings · All opponents`;
    for (const [i, id] of ["bowlFirst", "bowlSecond"].entries()) {
      el(id).textContent = code(i ? first.value : second.value) + " bowling";
      el(id).setAttribute("aria-pressed", i === inning);
    }
    const body = el("bowlerRows");
    body.replaceChildren();
    for (const p of records) {
      const row = body.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      row.append(heading);
      if (eligible(p)) {
        const label = document.createElement("label");
        const check = document.createElement("input");
        check.type = "checkbox";
        check.checked = !omitted.has(p.name);
        check.onchange = () => {
          if (check.checked) omitted.delete(p.name);
          else omitted.add(p.name);
          clearShare();
          compareOptions(records);
          if (fixed && inning === 1) run();
        };
        label.append(check, p.name);
        heading.append(label);
      } else {
        heading.textContent = p.name;
        const flag = document.createElement("small");
        flag.className = "small";
        flag.textContent = "Small sample";
        heading.append(flag);
      }
      const sample = document.createElement("small");
      sample.textContent = `${p.balls} ${p.balls === 1 ? "ball" : "balls"} · ${p.matches} ${p.matches === 1 ? "match" : "matches"}`;
      heading.append(sample);
      for (const [key, unit] of [["runs", "runs"], ["wickets", "wkts"], ["dots", "dots"]]) {
        const cell = row.insertCell();
        cell.textContent = !p.balls ? "—" : key === "dots" ? rate(p, key).toFixed(1) + "%" : rate(p, key).toFixed(2);
        const total = document.createElement("small");
        total.textContent = p[key] + " " + (p[key] === 1 ? unit.slice(0, -1) : unit);
        cell.append(total);
      }
    }
    compareOptions(records);
  }

  const overs = balls => `${Math.floor(balls / 6)}.${balls % 6}`;

  function setStart({runs = 0, wickets = 0, balls = 0} = {}) {
    current.value = runs;
    lost.value = wickets;
    played.value = overs(balls);
  }

  function readChase() {
    if (!fixed) return {};
    if (!target.validity.valid) return {error: "Enter a whole target from 1 to 400."};
    if (!current.validity.valid || current.valueAsNumber >= target.valueAsNumber) {
      return {error: "Enter a whole score from zero to one run below the target."};
    }
    if (!lost.validity.valid) return {error: "Enter 0 to 9 wickets lost. Ten wickets ends the innings."};
    // Cricket notation counts balls after the separator, never tenths of an over.
    const match = /^([01]?\d)(?:[.,]([0-5]))?$/.exec(played.value.trim());
    if (!match) return {error: "Enter 0 to 19.5 overs. Use 16.0 after 15.5."};
    const balls = Number(match[1]) * 6 + Number(match[2] ?? 0);
    const runs = current.valueAsNumber, wickets = lost.valueAsNumber;
    return runs || wickets || balls ? {start: {runs, wickets, balls}} : {};
  }

  function finalScorecard(start, goal) {
    if (!start || season().finalChase !== final || first.value !== final.first ||
        second.value !== final.second || goal !== final.target) return null;
    const checkpoint = final.overs[0];
    return start.balls === checkpoint.balls && start.runs === checkpoint.runs &&
      start.wickets === checkpoint.wickets ? {overs: final.overs, ...final.overs.at(-1)} : null;
  }

  function sampleCard([opening, chase], a, b, goal, start) {
    const actual = finalScorecard(start, goal);
    el("finalContext").hidden = !actual;
    if (actual) el("finalContext").textContent =
      "2025 final · The chart compares one simulated finish with the actual chase. " +
      (earlier ? "The simulation uses earlier dates only." : "The simulation uses the whole season, including this final.");
    const score = s => `${s.runs}/${s.wickets}`;
    const legend = (name, s, cls) => `<span class="${cls}">${name} ${score(s)} (${overs(s.balls)})</span>`;
    el("sampleTitle").textContent = actual ? "Last five overs" : opening ? "One simulated match" : "One simulated chase";
    el("sampleTarget").textContent = `Target ${goal}`;
    el("sampleLegend").innerHTML = actual
      ? legend("Actual", actual, "side-a") + legend("Simulated", chase, "side-b")
      : (opening ? legend(a, opening, "side-a") : "") + legend(b, chase, "side-b");
    const from = start?.balls ?? 0;
    const floor = Math.floor((start?.runs ?? 0) / 20) * 20;
    const scale = Math.ceil(Math.max(goal, chase.runs) / 20) * 20;
    const x = balls => 30 + (balls - from) * 360 / (120 - from);
    const y = runs => 112 - 100 * (runs - floor) / (scale - floor);
    const path = (s, colour) => {
      const points = start ? s.overs : [{balls: 0, runs: 0}, ...s.overs];
      return `<polyline fill="none" stroke="var(--${colour})" stroke-width="2.75"
        stroke-linejoin="round" points="${points.map(p => `${x(p.balls)},${y(p.runs)}`).join(" ")}"/>
        <circle cx="${x(s.balls)}" cy="${y(s.runs)}" r="3" fill="var(--${colour})"/>`;
    };
    // Zoom to the remaining overs. Keep labels apart for partial starts.
    const ticks = [from, ...(from >= 90 ? [96, 102, 108, 114] : [36, 90])
      .filter(ball => x(ball) >= 74), 120];
    el("scorePlot").innerHTML = `<svg viewBox="0 0 410 140" role="img" aria-label="Cumulative runs by over. Scores are listed below.">
      ${[scale, (scale + floor) / 2, floor].map(n => `<path d="M30 ${y(n)}h360" stroke="var(--line)"/>
      <text x="24" y="${y(n) + 4}" text-anchor="end">${n}</text>`).join("")}
      ${ticks.map(n => `<text x="${x(n)}" y="132" text-anchor="middle">${n % 6 ? overs(n) : n / 6}</text>
      <path d="M${x(n)} 12v100" stroke="var(--line)" stroke-dasharray="3 4"/>`).join("")}
      ${opening ? path(opening, "a") : `<path d="M30 ${y(goal)}h360" stroke="var(--muted)" stroke-dasharray="5 3"/>`}
      ${actual ? path(actual, "a") : ""}
      ${path(chase, "b")}</svg>`;
    const cards = [opening || actual, chase].filter(Boolean);
    const cells = s => s ? `<td>${overs(s.balls)}</td><td>${score(s)}</td>` : "<td>—</td><td>—</td>";
    el("scoreTable").innerHTML = `<thead><tr>${cards.length === 2 ? `<th>Overs</th><th>${actual ? "Actual" : a}</th>` : ""}
      <th>Overs</th><th>${actual ? "Simulated" : b}</th></tr></thead><tbody>` +
      Array.from({length: Math.max(...cards.map(s => s.overs.length))}, (_, i) =>
        `<tr>${cards.map(s => cells(s.overs[i])).join("")}</tr>`).join("") + "</tbody>";
  }

  function excluded(name, index) {
    return inning === 1 && phase.value === phases[index] && omitted.has(name);
  }

  // Workloads always stop at the selected score, regardless of the sample dates.
  function matchOptions(players, completed) {
    const usage = IPLBowling.usageAt(loadedChase, completed);
    const date = shortDate.format(new Date(loadedChase.date));
    el("earlierDates").setAttribute("aria-pressed", earlier);
    el("wholeSeason").setAttribute("aria-pressed", !earlier);
    el("basisNote").textContent = earlier
      ? `Bowler, team and league records from ${loadedChase.prior} standard games before ${date} 2025. Editing the score returns to full season.`
      : "Includes this match and any later games. Choose Earlier dates to exclude them.";
    const short = el("shortRecords");
    const missing = [];
    if (earlier) {
      for (const {name, canBowl} of usage) {
        if (!canBowl || excluded(name, 2)) continue;
        const p = loadedChase.priorBowlers.find(record => record.name === name);
        if (p && eligible(p)) continue;
        missing.push(`${name} (${p?.balls ?? 0} balls, ${p?.matches ?? 0} ${p?.matches === 1 ? "match" : "matches"})`);
      }
    }
    short.hidden = !missing.length;
    short.textContent = missing.length ? "Overs left but too little earlier history · " + missing.join(" · ") : "";
    el("limitsTitle").textContent = `${date} 2025 · Overs used`;
    const list = el("limitsList");
    list.replaceChildren();
    return players.filter(player => {
      const spell = usage.find(p => p.name === player.name);
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = player.name;
      const quota = document.createElement("span");
      quota.className = "quota";
      const used = spell?.overs ?? 0;
      quota.textContent = `${used}/4 `;
      for (let i = 0; i < 4; i++) {
        const mark = document.createElement("i");
        if (i < used) mark.className = "used";
        quota.append(mark);
      }
      const reason = document.createElement("span");
      reason.textContent = !spell ? "Yet to bowl" : spell.canBowl ? `${4 - used} left` :
        [spell.previous && "Last over", used >= 4 && "At limit"].filter(Boolean).join(" · ");
      if (spell?.canBowl) item.className = "can-bowl";
      item.append(name, quota, reason);
      list.append(item);
      return spell?.canBowl;
    });
  }

  function chooseBowler(start, requested, compare) {
    el("overChoice").hidden = !fixed;
    el("overLimits").hidden = !loadedChase;
    el("overTable").replaceChildren();
    if (!fixed) {
      picker.replaceChildren();
      alternative.replaceChildren();
      return null;
    }
    const balls = start?.balls ?? 0;
    const over = IPLSimulator.nextOver(season(), first.value, balls);
    const side = code(first.value);
    const records = earlier ? loadedChase.priorBowlers : over?.records;
    const pool = over ? records.filter(p => eligible(p) && !excluded(p.name, over.phase)) : [];
    const players = loadedChase ? matchOptions(pool, balls / 6) : pool;
    const key = [year.value, first.value, over?.number].join("/");
    const sameOver = picker.dataset.key === key;
    const selected = requested ?? (sameOver ? picker.value : "");
    const against = compare ?? (sameOver ? alternative.value : "");
    picker.dataset.key = key;
    picker.replaceChildren(new Option("Team mix", ""), ...players.map(p => new Option(p.name, p.name)));
    const player = players.find(p => p.name === selected);
    if (player) picker.value = player.name;
    const others = player ? players.filter(p => p !== player) : [];
    alternative.replaceChildren(new Option("Team mix", ""), ...others.map(p => new Option(p.name, p.name)));
    const reference = others.find(p => p.name === against);
    if (reference) alternative.value = reference.name;
    el("compareLabel").hidden = !others.length;
    el("swapBowlers").hidden = !reference;
    // Picking the other side of a pair reverses the comparison in one step.
    picker.onchange = () => run(picker.value,
      picker.value && picker.value === alternative.value ? player.name : alternative.value);
    picker.disabled = el("overCompare").hidden = !players.length;
    el("earlierExample").hidden = !earlier || players.length >= 2;
    el("overTitle").textContent = over ? `${side} · ${phases[over.phase]} · over ${over.number}` : "Final over in progress";
    const hint = el("overHint");
    if (!over) {
      hint.textContent = "No full over remains. The current over continues with the team mix.";
    } else if (loadedChase) {
      const rule = "Minimum of 24 legal balls across 3 matches in this phase " +
        (earlier ? "before match day." : "in the full season.");
      hint.textContent = players.length
        ? "Pick a bowler already used in this chase who sat out the last over and has overs left. " + rule
        : "No one qualifies. Using the team mix. " + rule;
    } else {
      const prefix = balls % 6 ? `The team mix finishes over ${over.number - 1}. ` : "";
      hint.textContent = prefix + (players.length
        ? "Custom chase · Full season · Check the previous bowler and overs left. Minimum of 24 legal balls across 3 matches in this phase."
        : `No available bowler meets the 24-ball and 3-match minimum. Using the team mix.`);
    }
    return {over, players, player, reference};
  }

  function explainOver(player, over, inputs) {
    el("inputSample").textContent = `${player.name} · ${year.value} · ${phases[over.phase]} overs defending · ` +
      `${inputs.deliveries} deliveries, ${player.balls} legal balls across ${player.matches} matches.`;
    el("chargedRuns").textContent = player.runs;
    el("creditedWickets").textContent = player.wickets;
    el("teamRuns").textContent = inputs.runs;
    el("teamWickets").textContent = inputs.wickets;
    const bar = el("inputWeights"), legend = el("inputBlend");
    bar.replaceChildren();
    legend.replaceChildren();
    for (const [label, weight, colour] of [
      [code(second.value) + " batting", inputs.batting, "side-b"],
      [code(first.value) + " bowling", inputs.defence, "defence"],
      [player.name, inputs.direct, "side-a"],
    ]) {
      const segment = document.createElement("span");
      segment.className = colour;
      segment.style.width = (100 * weight) + "%";
      bar.append(segment);
      const entry = document.createElement("strong");
      entry.className = colour;
      const value = document.createElement("span");
      value.textContent = (100 * weight).toFixed(1) + "%";
      entry.append(label, value);
      legend.append(entry);
    }
    legend.append(`These are weights for each delivery in over ${over.number}. The team records include league data. ` +
      "The bowler also contributes to the team record." +
      (over.number < 20 ? " The team mix resumes after this over." : ""));
    el("inputAudit").hidden = !loadedChase;
    el("auditCommand").textContent = loadedChase
      ? `python -m analytics.bowling_check --match ${loadedChase.match_id} --after ${over.number - 1}` + (earlier ? " --earlier" : "") : "";
  }

  function showBowlerComparison(choice, result, goal, simulate) {
    const {player, players, reference} = choice;
    const side = code(first.value);
    const share = n => (100 * n / trials).toFixed(2) + "%";
    el("overDelta").hidden = el("overInputs").hidden = !player;
    if (player) {
      const inputs = IPLSimulator.bowlerInputs(player.events);
      explainOver(player, choice.over, inputs);
      const {baselineWins, delta, se, selectedOnly, referenceOnly} = result.comparison;
      el("referenceName").textContent = reference?.name ?? "Team mix";
      el("overShift").textContent = `${side} simulated win share`;
      el("overBaseline").textContent = share(baselineWins);
      el("overName").textContent = player.name;
      el("overEstimate").textContent = share(result.firstWins);
      el("overPoints").textContent = `${delta > 0 ? "+" : ""}${(100 * delta).toFixed(2)} percentage points`;
      const sample = p => `${p.balls} legal balls in ${p.matches} matches · ` +
        `${rate(p).toFixed(2)} economy · ${p.wickets} credited wicket${p.wickets === 1 ? "" : "s"}`;
      el("pickSample").textContent = reference ? sample(player) : "";
      el("referenceSample").textContent = reference ? sample(reference) : "";
      const paired = el("pairedCounts");
      paired.hidden = !reference;
      if (reference) {
        const difference = result.firstWins - baselineWins;
        const wins = Math.abs(difference).toLocaleString("en-GB");
        const summary = difference === 0 ? "the same number of wins" :
          `${wins} ${difference > 0 ? "more" : "fewer"} win${Math.abs(difference) === 1 ? "" : "s"}`;
        el("overEvidence").textContent = `${side} had ${summary} with ${player.name} in ${trials.toLocaleString("en-GB")} paired trials.`;
        paired.textContent = `With the same draws, ${side} won only with ${player.name} in ${selectedOnly} pairs ` +
          `and only with ${reference.name} in ${referenceOnly}. In the remaining pairs, both choices won or neither did. ` +
          "The difference in these counts determines the change in win share.";
      } else {
        el("overEvidence").textContent = sample(player);
      }
      el("overNoise").textContent = (reference ? "" : `${inputs.deliveries} deliveries blended with ${inputs.prior} team events. `) +
        `Standard error of the change · ${(100 * se).toFixed(2)} points. ` +
        (Math.abs(delta) <= 2 * se ? "This gap may be simulation noise." : "Limited player history adds uncertainty.");
    }

    // Only sample the other options if the user opens the comparison.
    const details = el("overCompare");
    function compare() {
      if (!details.open || details.hidden) return;
      const table = el("overTable");
      table.innerHTML = `<thead><tr><th>Bowler</th><th>${side}</th><th>Tie</th><th>${code(second.value)}</th></tr></thead>`;
      const body = table.createTBody();
      for (const p of [null, ...players]) {
        const name = p?.name ?? "";
        const active = name === picker.value;
        const counts = active ? result : simulate(goal, name || null);
        const row = body.insertRow();
        if (active) row.setAttribute("aria-current", "true");
        const th = document.createElement("th");
        th.scope = "row";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "link";
        button.textContent = name || "Team mix";
        button.onclick = () => {
          picker.value = name;
          picker.onchange();
          picker.focus({preventScroll: true});
        };
        th.append(button);
        if (p) {
          const sample = document.createElement("small");
          sample.textContent = `${p.balls} balls · ${p.matches} matches`;
          th.append(sample);
        }
        row.append(th);
        for (const n of [counts.firstWins, counts.ties, counts.secondWins]) row.insertCell().textContent = share(n);
      }
    }
    details.ontoggle = compare;
    compare();
  }

  function nextOver(start, defending) {
    el("nextOver").hidden = !start;
    if (!start) return;
    const over = IPLSimulator.nextOver(season(), first.value, start.balls);
    const index = over?.phase ?? IPLSimulator.phaseIndex(start.balls);
    const record = earlier ? {
      runs: loadedChase.history.bowl.reduce((n, [runs, , , count]) => n + runs * count, 0),
      balls: loadedChase.history.bowl.reduce((n, [, legal, , count]) => n + legal * count, 0),
    } : season().teams[first.value].bowl[1][index];
    const history = record.balls
      ? `${rate(record).toFixed(2)} runs conceded per over across ${record.balls} legal balls`
      : "No legal balls recorded";
    el("defenceRecord").textContent = `${defending} defending · Overs ${windows[index]} · ${history}` +
      (earlier ? " · Earlier dates" : small(record) ? " · Small sample" : "");
    const review = el("reviewDefence");
    review.textContent = `Review ${defending} bowlers for over ${over?.number ?? 20}${loadedChase ? " · Full season" : ""} ↓`;
    review.onclick = () => {
      if (phase.value !== phases[index]) { spellCheck.open = false; omitted.clear(); }
      phase.value = phases[index];
      showInning(1);
    };
  }

  // Compute the matched comparison once, only if someone opens the test.
  function decisionPanel(rows, chooseMatch) {
    const panel = el("bowlerCheck"), select = el("decisionSelect");
    let audit;
    function initialise() {
      audit = IPLBowling.backtest(rows, IPLSimulator.simulateReplay);
      const {scored, decisions, teamBrier, bowlerBrier, better, equal} = audit;
      const placeholder = new Option("Choose a matched game", "");
      placeholder.disabled = true;
      select.replaceChildren(placeholder, ...scored.map(d => new Option(
        `${shortDate.format(new Date(d.date))} · ${d.bowler} · Over ${d.after + 1}`, d.matchId
      )));
      select.disabled = !scored.length;
      select.onchange = () => chooseMatch(scored.find(d => String(d.matchId) === select.value));
      el("defenceTeam").textContent = teamBrier?.toFixed(4) ?? "—";
      el("defencePlayer").textContent = bowlerBrier?.toFixed(4) ?? "—";
      const verdict = teamBrier < bowlerBrier ? "The team mix had lower average error." :
        teamBrier > bowlerBrier ? "Including the bowler reduced average error." : "Both had the same average error.";
      el("defenceVerdict").textContent = scored.length
        ? verdict + ` Adding the bowler improved ${better} estimates, worsened ${scored.length - better - equal} and left ${equal} unchanged.`
        : "No recorded bowler qualified.";
      const total = decisions.filter(d => d.trials).length;
      el("decisionCoverage").textContent = `The actual bowler qualified at ${total} of ${decisions.length} scores. ` +
        `We counted the first qualifying over in each of ${scored.length} matches. This small test cannot tell us who should have bowled.`;
    }

    return (row, i, loadScore) => {
      const over = 16 + i, name = row.overs[i + 1].bowlers[0];
      el("decisionTitle").textContent = `Check the actual bowler · Over ${over} · ${name}`;
      function display() {
        if (!panel.open) return;
        if (!audit) initialise();
        const d = audit.decisions.find(item => item.matchId === row.match_id && item.after === over - 1);
        const point = row.overs[i], next = row.overs[i + 1];
        const side = code(row.first), other = code(row.second);
        const runs = next.runs - point.runs, wickets = next.wickets - point.wickets;
        const margin = row.target - 1 - row.end_runs;
        const outcome = {
          first: `${side} won by ${margin} run${margin === 1 ? "" : "s"}`,
          second: other + " won", tie: "Regulation tie",
        }[row.result];
        select.value = d.status === "scored" ? String(d.matchId) : "";
        el("decisionState").textContent = `${other} ${point.runs}/${point.wickets} · ${row.target - point.runs} needed off ${120 - point.balls}`;
        el("decisionFinish").textContent = `Over ${over} · ${runs} run${runs === 1 ? "" : "s"}, ${wickets} wicket${wickets === 1 ? "" : "s"}. ${outcome}.`;
        el("decisionResult").hidden = el("tryActual").hidden = !d.trials;
        if (d.trials) {
          const pct = wins => (100 * wins / d.trials).toFixed(2) + "%";
          el("decisionSide").textContent = `${side} simulated win share before over ${over}`;
          el("decisionTeam").textContent = pct(d.teamWins);
          el("decisionBowler").textContent = d.bowler;
          el("decisionPick").textContent = pct(d.bowlerWins);
          el("tryActual").onclick = () => loadScore({history: "earlier", bowler: d.bowler});
        }
        const reason = {
          scored: "First eligible decision, counted in the test.",
          later: "An earlier over already counts for this match.",
          sample: "Below the minimum of 24 legal balls across 3 matches.",
          unseen: "This bowler had yet to bowl in the chase, so the picker could not confirm availability.",
          limit: "This bowler had reached an over limit.",
        };
        el("decisionReason").textContent = `${name} · ${d.balls} legal balls in ${d.matches} earlier ${d.matches === 1 ? "match" : "matches"}. ` + reason[d.status];
      }
      panel.ontoggle = () => {
        el("replayUrl").hidden = true;
        el("replayUrl").value = el("replayStatus").textContent = "";
        display();
      };
      display();
    };
  }

  function renderTimeline(row, selectedOver, showDecision) {
    const points = IPLSimulator.replayChase(row);
    const finish = points.pop();
    const chart = el("replayOvers");
    const share = el("replayUrl"), status = el("replayStatus");
    const pct = n => (100 * n / row.trials).toFixed(2) + "%";
    const score = p => `${p.runs}/${p.wickets}`;
    const bowling = i => row.overs[i].bowlers.join(" & ");
    const result = {first: "Target missed", second: "Target reached", tie: "Regulation tie"}[row.result];
    const label = code(row.second);
    el("replayTeams").textContent = `${row.second} chasing ${row.target} against ${row.first}`;
    el("replayFinish").textContent = `Actual finish · ${label} ${score(finish)} in ${overs(finish.balls)} overs · ${result}. Last bowler · ${row.overs.at(-1).bowlers.at(-1)}.`;
    el("replayHistory").textContent = `Each over uses the real score and ${row.trials.toLocaleString("en-GB")} trials per model based on ${row.prior} standard games on earlier dates. ` +
      "The models hold scoring patterns fixed as the required rate changes. Even 0% and 100% describe these trials only.";
    const eventCount = events => events.reduce((n, e) => n + e[3], 0);
    const bat = eventCount(row.history.bat), bowl = eventCount(row.history.bowl);
    el("replayHistory").textContent += ` Earlier death-over deliveries · ${label} batting ${bat}, ${code(row.first)} bowling ${bowl}, league ${eventCount(row.history.league)}.` +
      (!bat || !bowl ? " A side with no deliveries uses the league record." : "");

    function select(i) {
      const point = points[i], over = point.balls / 6;
      const need = row.target - point.runs, left = 120 - point.balls;
      for (const button of chart.children) button.setAttribute("aria-pressed", button.value === String(over));
      el("replaySituation").textContent = `${label} ${score(point)} · ${over} overs`;
      el("replayNeed").textContent = `${need} needed from ${left} balls · ${(6 * need / left).toFixed(2)} per over`;
      for (const [model, wins] of [["Team", point.teamWins], ["League", point.leagueWins]]) {
        el("replay" + model + "Pct").textContent = pct(wins);
        el("replay" + model + "Trials").textContent = `${wins.toLocaleString("en-GB")} of ${row.trials.toLocaleString("en-GB")}`;
      }
      let change = points.length === 1 ? "The chase ended before another full over could be replayed." :
        "Choose a later over to see how the scoring and wickets changed the estimates.";
      if (i) {
        const prev = points[i - 1], runs = point.runs - prev.runs, wickets = point.wickets - prev.wickets;
        const delta = 100 * (point.teamWins - prev.teamWins) / row.trials;
        const move = delta ? `${delta > 0 ? "rose" : "fell"} ${Math.abs(delta).toFixed(2)} percentage points` : "held steady";
        change = `Over ${over} · ${bowling(i)} · ${runs} run${runs === 1 ? "" : "s"}, ${wickets} wicket${wickets === 1 ? "" : "s"}. Team win share ${move}.`;
      }
      el("replayChange").textContent = change;
      status.textContent = share.value = "";
      share.hidden = el("replayWarning").hidden = true;
      el("copyReplay").onclick = () => {
        const link = new URL("https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/#chaseCheck");
        if (el("bowlerCheck").open) link.hash = "bowlerCheck";
        link.search = new URLSearchParams({replay: row.match_id, over});
        copyPublicLink(link.href, share, status, "Replay link copied.", "Select and copy this replay link.");
      };
      function loadScore(options) {
        restore(new URLSearchParams({fixture: row.match_id, after: over, ...options}));
        const simulator = el("simulator");
        simulator.tabIndex = -1;
        simulator.focus({preventScroll: true});
        simulator.scrollIntoView();
      }
      el("tryReplay").onclick = () => loadScore({});
      el("tryEarlier").onclick = () => loadScore({history: "earlier"});
      showDecision(row, i, loadScore);
    }

    // A completed chase has no remaining deliveries to simulate. Keep the
    // observed result separate from the selectable pairs of model estimates.
    chart.replaceChildren(...points.map((point, i) => {
      const over = point.balls / 6;
      const button = document.createElement("button");
      button.type = "button";
      button.value = over;
      button.setAttribute("aria-label", `After ${over} overs, ${score(point)}. Team plus league ${pct(point.teamWins)}, league only ${pct(point.leagueWins)}`);
      const bars = document.createElement("span");
      for (const [colour, wins] of [["a", point.teamWins], ["b", point.leagueWins]]) {
        const bar = document.createElement("i");
        bar.className = "side-" + colour;
        bar.style.height = pct(wins);
        bars.append(bar);
      }
      const caption = document.createElement("b");
      caption.textContent = over;
      button.append(bars, caption);
      button.onclick = () => select(i);
      return button;
    }));
    select(selectedOver - 15);
  }

  // These results always use earlier dates in 2025, independent of the
  // editable full-season scenario. Give each real match equal weight.
  function showReplay(rows) {
    if (!rows?.length || !el("chaseCheck")) return;
    const matches = el("replayMatch");
    const showDecision = decisionPanel(rows, decision => {
      matches.value = decision.matchId;
      inspect(decision.after);
    });
    const loss = (r, p) => (p - Number(r.result === "second")) ** 2;
    const team = r => loss(r, r.team_wins / r.trials);
    const league = r => loss(r, r.league_wins / r.trials);
    const mean = fn => rows.reduce((sum, r) => sum + fn(r), 0) / rows.length;
    const scores = {
      teamScore: mean(team), leagueScore: mean(league),
      priorScore: mean(r => loss(r, r.prior_wins / r.prior)),
    };
    for (const [id, score] of Object.entries(scores)) {
      el(id).textContent = score.toFixed(4);
      el(id).parentElement.toggleAttribute("data-best", score === Math.min(...Object.values(scores)));
    }
    const gap = scores.teamScore - scores.leagueScore;
    const verdict = gap > 0 ? "League only scored better." : gap < 0 ? "Adding team history scored better." : "Both simulations scored equally.";
    const hits = rows.filter(r => r.result === "second").length;
    el("replayCount").textContent = `2025 · ${rows.length} chases`;
    el("replaySummary").textContent = `${verdict} Teams reached ${hits} of ${rows.length} targets. Both simulations used the real score after 15 overs and records from earlier dates. One season gives limited evidence.`;
    const difference = r => team(r) - league(r);
    const largest = rows.reduce((a, b) => Math.abs(difference(a)) >= Math.abs(difference(b)) ? a : b);
    matches.replaceChildren(...rows.map(r => new Option(
      `${shortDate.format(new Date(r.date))} · ${code(r.second)} chasing vs ${code(r.first)}`, r.match_id
    )));
    const params = new URLSearchParams(location.search);
    const match = params.get("replay");
    const over = params.get("over") ?? "15";
    const chosen = rows.find(r => String(r.match_id) === match);
    const invalid = (match !== null || params.has("over")) &&
      (!chosen || params.getAll("replay").length !== 1 || params.getAll("over").length > 1 ||
       !chosen.overs.slice(0, -1).some(p => String(p.balls / 6) === over));
    matches.value = String((invalid || !chosen ? largest : chosen).match_id);
    const signed = n => (n > 0 ? "+" : "") + n.toFixed(4);
    function inspect(selectedOver = 15) {
      const r = rows[matches.selectedIndex];
      renderTimeline(r, selectedOver, showDecision);
      const result = {first: "Target missed", second: "Target reached", tie: "Regulation tie"}[r.result];
      const pct = n => (100 * n / r.trials).toFixed(2) + "%";
      el("replayState").textContent = `${r.second} ${r.runs}/${r.wickets} chasing ${r.target} against ${r.first}. ${result} at ${r.end_runs}/${r.end_wickets} in ${overs(r.end_balls)} overs.`;
      el("replayRates").textContent = `Target reached in ${pct(r.team_wins)} of team trials and ${pct(r.league_wins)} of league trials (${r.trials.toLocaleString("en-GB")} each). Earlier chases won · ${r.prior_wins} of ${r.prior}.`;
      const without = (gap * rows.length - difference(r)) / (rows.length - 1);
      el("replayImpact").textContent = `Team minus league error · ${signed(gap)} overall, ${signed(without)} with this result left out.`;
    }
    matches.onchange = () => inspect();
    el("replaySwing").onclick = () => {
      matches.value = "1473479";
      inspect(19);
    };
    el("reviewChases").onclick = () => {
      const {start} = readChase();
      // When a full-season scenario matches an actual checkpoint, open
      // the earlier-date replay at exactly that score.
      if (!start || year.value !== "2025") return;
      const row = rows.find(r => r.first === first.value && r.second === second.value && r.target === target.valueAsNumber &&
        r.overs.slice(0, -1).some(p => p.runs === start.runs && p.wickets === start.wickets && p.balls === start.balls));
      if (row) {
        matches.value = row.match_id;
        inspect(start.balls / 6);
      }
    };
    el("reviewDecision").onclick = () => {
      el("bowlerCheck").open = true;
      el("reviewChases").onclick();
    };
    if (location.hash === "#bowlerCheck") el("bowlerCheck").open = true;
    inspect(invalid ? 15 : Number(over));
    el("replayWarning").hidden = !invalid;
    el("chaseCheck").hidden = false;
  }

  function run(requested, compare) {
    clearShare();
    if (!loadedChase) earlier = false;
    el("historyBasis").hidden = !loadedChase;
    const {start, error} = readChase();
    const valid = !error;
    el("simError").textContent = error ?? "";
    el("simError").hidden = valid;
    el("simulation").hidden = !valid;
    el("rangeCheck").hidden = fixed || year.value !== "2025";
    if (el("reviewChases")) el("reviewChases").hidden = !fixed || el("chaseCheck").hidden;
    copy.disabled = el("rerun").disabled = !valid;
    el("freshChase").hidden = !fixed || (valid && !start);
    el("requiredRate").textContent = "";
    if (!valid) return;
    const goal = fixed ? target.valueAsNumber : null;
    const a = code(first.value), b = code(second.value);
    if (fixed) {
      const needed = goal - (start?.runs ?? 0), left = 120 - (start?.balls ?? 0);
      el("requiredRate").textContent = `${b} need ${needed} from ${left} ${left === 1 ? "ball" : "balls"} · ` +
        `${(6 * needed / left).toFixed(2)} per over`;
    }
    const choice = chooseBowler(start, requested, compare);
    const simulate = (target, bowler = choice?.player?.name ?? null, compareBowler = null) => {
      const options = {seed, trials, target, bowler, compareBowler};
      return earlier ? IPLSimulator.simulateReplay(loadedChase, start.balls / 6, options)
        : IPLSimulator.simulate(season(), first.value, second.value, {...options, start});
    };
    const result = simulate(goal, choice?.player?.name, choice?.reference?.name);
    if (choice) showBowlerComparison(choice, result, goal, simulate);
    const pct = count => (100 * count / trials).toFixed(1) + "%";
    const shares = [[a, result.firstWins, "side-a"], ["Tie", result.ties, "tied"], [b, result.secondWins, "side-b"]];
    el("seedLabel").textContent = `Seed ${seed}`;
    const state = start ? `${start.runs}/${start.wickets} after ${overs(start.balls)} overs` : "20 overs";
    el("simCaption").textContent = fixed ? `${b} chasing ${goal} against ${a} · ${state}` : `${a} batting first · ${b} chasing · 20 overs`;
    if (choice?.player) el("simCaption").textContent += ` · ${choice.player.name} bowls over ${choice.over.number}`;
    if (earlier) el("simCaption").textContent += " · Earlier dates";
    el("outcome").innerHTML = `<div class="shares">` + shares.map(([team, count, cls]) =>
      `<div class="${cls}">${team}<strong>${pct(count)}</strong>${count.toLocaleString("en-GB")} ${team === "Tie" ? "ties" : "wins"}</div>`
    ).join("") + `</div><div class="split-bar" aria-hidden="true">` + shares.map(([, count, cls]) =>
      `<i class="${cls}" style="width:${100 * count / trials}%"></i>`).join("") + "</div>";
    if (fixed) {
      const goals = [goal - 10, goal, goal + 10].filter(n => n > (start?.runs ?? 0) && n <= 400);
      el("rangeSummary").innerHTML = `<span>${b} chase wins by target</span><div class="thresholds">` +
        goals.map(n => `<span>Target ${n}<strong>${pct((n === goal ? result : simulate(n)).secondWins)}</strong></span>`).join("") + "</div>";
    } else {
      const [lo, mid, hi] = result.scores;
      el("rangeSummary").innerHTML = `<span>${a} median score <strong>${mid}</strong></span>
        <span>Middle 80% <strong>${lo}–${hi}</strong></span>`;
    }
    nextOver(start, a);
    sampleCard(result.sample, a, b, goal ?? result.sample[0].runs + 1, start);
  }

  function mode(chase) {
    fixed = chase;
    el("targetControls").hidden = !fixed;
    el("targetChase").setAttribute("aria-pressed", fixed);
    el("fullMatch").setAttribute("aria-pressed", !fixed);
  }

  function clearShare() {
    el("scenarioUrl").hidden = el("bowlingUrl").hidden = el("scenarioWarning").hidden = true;
    el("bowlingLinkWarning").hidden = true;
    el("copyStatus").textContent = el("bowlingStatus").textContent = "";
    el("scenarioUrl").value = el("bowlingUrl").value = "";
  }

  async function share(bowling) {
    const link = el(bowling ? "bowlingUrl" : "scenarioUrl");
    const status = el(bowling ? "bowlingStatus" : "copyStatus");
    // Use only public settings, even when running from a local file or iframe.
    const url = new URL("https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/#teams");
    url.search = new URLSearchParams({
      season: year.value, first: first.value, second: second.value,
      seed, innings: inning + 1, metric: el("phaseMetric").value, phase: phase.value,
    });
    for (const name of omitted) url.searchParams.append("out", name);
    if (spellCheck.open && !spellCheck.hidden) url.searchParams.set("omitMatch", fixture.value);
    if (bowling) url.hash = "bowling";
    const {start, error} = readChase();
    if (loadedChase) {
      url.searchParams.set("fixture", loadedChase.match_id);
      url.searchParams.set("after", start.balls / 6);
      if (earlier) url.searchParams.set("history", "earlier");
      for (const key of ["season", "first", "second"]) url.searchParams.delete(key);
      if (!bowling) url.hash = "simulator";
    } else if (fixed && !error) url.searchParams.set("target", target.valueAsNumber);
    if (fixed && !error && picker.value) {
      url.searchParams.set("bowler", picker.value);
      if (alternative.value) url.searchParams.set("compareBowler", alternative.value);
      if (!bowling) url.hash = "simulator";
    }
    if (start && !loadedChase) {
      for (const [key, value] of Object.entries(start)) url.searchParams.set(key, value);
      if (!bowling) url.hash = "simulator";
    }
    return copyPublicLink(url.href, link, status, bowling ? "Bowling link copied." : "Scenario link copied.",
      bowling ? "Copy this link to reopen the comparison." : "Copy this link to replay the scenario.");
  }

  async function copyPublicLink(href, link, status, success, fallback) {
    link.hidden = true;
    link.value = href;
    try {
      await navigator.clipboard.writeText(href);
      if (link.value === href) status.textContent = success;
    } catch {
      if (link.value !== href) return; // Controls changed while copying.
      status.textContent = fallback;
      link.hidden = false;
      link.select();
    }
  }
  copy.onclick = () => share(false);
  el("copyBowling").onclick = () => share(true);
  spellCheck.ontoggle = () => {
    if (el("scenarioUrl").value || el("bowlingUrl").value) clearShare();
  };

  // A fixture link has a single source for the score and bowling history.
  // Never apply one match's limits to a different score or a finished chase.
  function loadCheckpoint(params) {
    const row = teamSeasons["2025"].chaseReplay?.find(r => String(r.match_id) === params.get("fixture"));
    const after = params.get("after");
    if (!row?.openingBowlers || !/^1[5-9]$/.test(after) || Number(after) - 15 >= row.overs.length - 1) return null;
    const {runs, wickets, balls} = row.overs[Number(after) - 15];
    const score = {season: 2025, first: row.first, second: row.second, target: row.target, runs, wickets, balls};
    if (Object.keys(score).some(key => params.has(key))) return null;
    for (const [key, value] of Object.entries(score)) params.set(key, value);
    return row;
  }

  function restore(params = new URLSearchParams()) {
    const linked = params.has("fixture") || params.has("after");
    loadedChase = linked ? loadCheckpoint(params) : null;
    const selected = params.get("season") ?? "2025";
    const a = params.get("first"), b = params.get("second");
    const teams = seasons.includes(selected) && teamSeasons[selected].teams;
    const goal = params.get("target");
    const number = params.get("seed") ?? "2025";
    const chart = params.get("innings") ?? (goal === null ? "1" : "2");
    const metric = params.get("metric") ?? "runs";
    const windowName = params.get("phase") ?? "Death";
    const exclusions = params.getAll("out");
    const stateKeys = ["runs", "wickets", "balls"];
    const resumed = stateKeys.some(key => params.has(key));
    const bowler = params.get("bowler");
    const compare = params.get("compareBowler");
    const keys = ["season", "first", "second", "seed", "innings", "metric", "target", "phase", "omitMatch",
      "bowler", "compareBowler", "fixture", "after", "history", ...stateKeys];
    if (!teams || (linked && !loadedChase) || keys.some(key => params.getAll(key).length > 1)
        || (params.has("history") && (!loadedChase || params.get("history") !== "earlier"))
        || (resumed && (goal === null || !stateKeys.every(key => /^\d{1,3}$/.test(params.get(key)))))
        || !phases.includes(windowName)
        || ((a !== null || b !== null) && (a === b || !Object.hasOwn(teams, a) || !Object.hasOwn(teams, b)))
        || !/^\d{1,10}$/.test(number) || Number(number) > 0xffffffff
        || !["1", "2"].includes(chart) || !["runs", "wickets", "dots"].includes(metric)) {
      restore();
      el("scenarioWarning").hidden = el("bowlingLinkWarning").hidden = false;
      return;
    }
    earlier = params.has("history");
    seed = Number(number);
    inning = Number(chart) - 1;
    phase.value = windowName;
    mode(goal !== null);
    setStart(resumed ? Object.fromEntries(stateKeys.map(key => [key, Number(params.get(key))])) : {});
    // An invalid target leaves the chase visibly incomplete until corrected.
    target.value = goal === null ? "191" : /^\d{1,3}$/.test(goal) ? goal : "";
    el("phaseMetric").value = metric;
    el("teamEvidence").open = el("overLog").open = false;
    choose(year, seasons, selected);
    populate(a ?? "Royal Challengers Bengaluru", b ?? "Punjab Kings", exclusions, bowler ?? "", compare ?? "");
    const options = teams[inning ? first.value : second.value].bowlers[inning][phases.indexOf(windowName)];
    const game = params.get("omitMatch");
    if ((bowler !== null && (!bowler || !fixed || readChase().error || picker.value !== bowler))
        || (compare !== null && (!compare || !bowler || alternative.value !== compare))
        || omitted.size !== exclusions.length || exclusions.some(name => !options.some(p => eligible(p) && p.name === name))
        || (game !== null && (spellCheck.hidden || ![...fixture.options].some(o => o.value === game)))) {
      restore();
      el("scenarioWarning").hidden = el("bowlingLinkWarning").hidden = false;
    } else if (game !== null) {
      fixture.value = game;
      fixture.onchange();
      spellCheck.open = true;
    }
  }

  for (const field of [year, first, second]) field.onchange = () => {
    loadedChase = null;
    populate(first.value, second.value);
  };
  el("swapTeams").onclick = () => { loadedChase = null; populate(second.value, first.value); };
  el("resetTeams").onclick = () => restore();
  el("phaseMetric").onchange = renderPhases;
  phase.onchange = () => { spellCheck.open = false; omitted.clear(); renderPhases(); if (fixed) run(); };
  function showInning(i) {
    if (i !== inning) { spellCheck.open = false; omitted.clear(); }
    inning = i;
    renderPhases();
    if (fixed) run();
  }
  for (const [i, id] of ["inningsOne", "inningsTwo"].entries()) {
    el(id).onclick = el(i ? "bowlSecond" : "bowlFirst").onclick = () => showInning(i);
  }
  el("fullMatch").onclick = () => { loadedChase = null; mode(false); run(); };
  el("targetChase").onclick = () => { mode(true); showInning(1); };
  el("earlierDates").onclick = () => { earlier = true; run(); };
  el("wholeSeason").onclick = () => { earlier = false; run(); };
  el("earlierExample").onclick = () => {
    restore(new URLSearchParams({
      fixture: final.matchId, after: 15, history: "earlier", bowler: "JR Hazlewood", compareBowler: "Yash Dayal",
    }));
    picker.focus({preventScroll: true});
    el("requiredRate").scrollIntoView({block: "start"});
  };
  alternative.onchange = () => run();
  el("swapBowlers").onclick = () => run(alternative.value, picker.value);
  function customChase() {
    loadedChase = null;
    run();
  }
  for (const field of [target, current, lost, played]) field.oninput = customChase;
  el("customChase").onclick = () => { customChase(); picker.focus(); };
  el("freshChase").onclick = () => { loadedChase = null; setStart(); run("", ""); };
  el("tryCaptain").onclick = () => restore(new URLSearchParams({
    season: "2025", first: final.first, second: final.second, target: 191,
    runs: 178, wickets: 5, balls: 114, bowler: "B Kumar",
  }));
  el("tryDefence").onclick = () => restore(new URLSearchParams({
    fixture: 1473479, after: 18, bowler: "JR Hazlewood", compareBowler: "Yash Dayal",
  }));
  el("replayFinal").onclick = () => restore(new URLSearchParams({fixture: final.matchId, after: 15}));
  el("rerun").onclick = () => { seed = (seed + 1) >>> 0; run(); };

  // Streamlit includes the dashboard by itself. The public and offline pages
  // retain both views so switching modes preserves each set of selections.
  function showView() {
    const sections = ["#simulator", "#bowling", "#chaseCheck", "#bowlerCheck"];
    const teams = !el("playerLab") || ["#teams", "#teamMethod", "#teamSetup", ...sections].includes(location.hash);
    el("teamLab").hidden = !teams;
    if (teams && !year.options.length) {
      showReplay(teamSeasons["2025"].chaseReplay);
      const query = new URLSearchParams(location.search);
      // Player links use the same phase and innings keys with different options.
      restore(query.has("batter") ? undefined : query);
    }
    if (!el("playerLab")) return;
    el("playerLab").hidden = el("playerTitle").hidden = teams;
    el("teamTitle").hidden = !teams;
    for (const id of ["teamView", "teamNav", "playerView", "playerNav"]) {
      if (id.startsWith("team") === teams) el(id).setAttribute("aria-current", "page");
      else el(id).removeAttribute("aria-current");
    }
    el("guide").href = teams ? "#teamMethod" : "#method";
    if (location.hash === "#teamMethod") el("teamMethod").open = true;
    if (location.hash === "#bowlerCheck") el("bowlerCheck").open = true;
    if (sections.includes(location.hash)) el(location.hash.slice(1))?.scrollIntoView();
  }
  // In Streamlit's srcdoc iframe, fragment links otherwise load the host app
  // inside itself. Keep focus and the current simulation in this dashboard.
  if (!el("playerLab")) {
    for (const anchor of document.querySelectorAll('#teamLab a[href^="#"]')) {
      anchor.addEventListener("click", event => {
        event.preventDefault();
        const section = el(anchor.hash.slice(1));
        section.tabIndex = -1;
        section.focus({preventScroll: true});
        section.scrollIntoView();
      });
    }
  }
  window.addEventListener("hashchange", showView);
  showView();
})();
