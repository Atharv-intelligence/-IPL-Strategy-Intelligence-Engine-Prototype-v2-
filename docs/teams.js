(function teamDashboard() {
  "use strict";
  const el = id => document.getElementById(id);
  const phases = ["Powerplay", "Middle", "Death"];
  const windows = ["1–6", "7–15", "16–20"];
  const trials = 5000;
  const first = el("batFirst"), second = el("chasing"), year = el("teamSeason");
  const target = el("targetRuns");
  const copy = el("copyScenario"), link = el("scenarioUrl"), status = el("copyStatus");
  const seasons = Object.keys(teamSeasons).sort().reverse();
  const season = () => teamSeasons[year.value];
  const code = name => name === "Punjab Kings" ? "PBKS" : name === "Kings XI Punjab" ? "KXIP"
    : name.split(" ").map(word => word[0]).join("");
  let inning = 0, fixed = false, seed = 2025;

  function choose(select, names, value) {
    select.replaceChildren(...names.map(name => new Option(name, name)));
    if (names.includes(value)) select.value = value;
  }

  function populate(a, b) {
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
    renderPhases();
    run();
  }

  const rate = (p, key = "runs") => p.balls ? (key === "runs" ? 6 : 100) * p[key] / p.balls : null;
  const small = p => p.balls < 60 || p.matches < 3;

  function plan(rows, batter, bowler) {
    const supported = rows.filter(r => !small(r.bat) && !small(r.bowl));
    const title = el("planTitle"), detail = el("planDetail");
    if (!supported.length) {
      title.textContent = "Too little history to rank the phases";
      detail.textContent = "Check the totals or try a different season.";
      return;
    }
    const gap = r => (rate(r.bat) + rate(r.bowl)) / 2 - rate(r.league);
    const best = supported.sort((a, b) => gap(b) - gap(a))[0];
    const {bat, bowl, index, league} = best;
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
  }

  function sampleCard([opening, chase], a, b, goal) {
    const overs = balls => `${Math.floor(balls / 6)}.${balls % 6}`;
    const score = s => `${s.runs}/${s.wickets}`;
    const legend = (name, s, cls) => `<span class="${cls}">${name} ${score(s)} (${overs(s.balls)})</span>`;
    el("sampleTitle").textContent = opening ? "One simulated match" : "One simulated chase";
    el("sampleTarget").textContent = `Target ${goal}`;
    el("sampleLegend").innerHTML = (opening ? legend(a, opening, "side-a") : "") + legend(b, chase, "side-b");
    const scale = Math.ceil(Math.max(goal, chase.runs) / 20) * 20;
    const x = balls => 30 + balls * 3;
    const y = runs => 112 - 100 * runs / scale;
    const path = (s, colour) => `<polyline fill="none" stroke="var(--${colour})" stroke-width="2.75"
      stroke-linejoin="round" points="30,112 ${s.overs.map(p => `${x(p.balls)},${y(p.runs)}`).join(" ")}"/>`;
    el("scorePlot").innerHTML = `<svg viewBox="0 0 410 140" role="img" aria-label="Cumulative runs by over. Scores are listed below.">
      ${[scale, scale / 2, 0].map(n => `<path d="M30 ${y(n)}h360" stroke="var(--line)"/>
      <text x="24" y="${y(n) + 4}" text-anchor="end">${n}</text>`).join("")}
      ${[0, 6, 15, 20].map(n => `<text x="${x(n * 6)}" y="132" text-anchor="middle">${n}</text>
      <path d="M${x(n * 6)} 12v100" stroke="var(--line)" stroke-dasharray="3 4"/>`).join("")}
      <text x="201" y="132" text-anchor="middle">Overs</text>
      ${opening ? path(opening, "a") : `<path d="M30 ${y(goal)}h360" stroke="var(--a)" stroke-dasharray="5 3"/>`}
      ${path(chase, "b")}</svg>`;
    const cards = opening ? [opening, chase] : [chase];
    const cells = s => s ? `<td>${overs(s.balls)}</td><td>${score(s)}</td>` : "<td>—</td><td>—</td>";
    el("scoreTable").innerHTML = `<thead><tr>${opening ? `<th>Overs</th><th>${a}</th>` : ""}
      <th>Overs</th><th>${b}</th></tr></thead><tbody>` +
      Array.from({length: Math.max(...cards.map(s => s.overs.length))}, (_, i) =>
        `<tr>${cards.map(s => cells(s.overs[i])).join("")}</tr>`).join("") + "</tbody>";
  }

  function run() {
    clearShare();
    const valid = !fixed || target.validity.valid;
    el("simError").hidden = valid;
    el("simulation").hidden = !valid;
    el("rangeCheck").hidden = fixed || year.value !== "2025";
    copy.disabled = el("rerun").disabled = !valid;
    el("requiredRate").textContent = valid && fixed ? `${(target.valueAsNumber / 20).toFixed(2)} needed per over` : "";
    if (!valid) return;
    const goal = fixed ? target.valueAsNumber : null;
    const a = code(first.value), b = code(second.value);
    const simulate = target => IPLSimulator.simulate(season(), first.value, second.value, {seed, trials, target});
    const result = simulate(goal);
    const pct = count => (100 * count / trials).toFixed(1) + "%";
    const shares = [[a, result.firstWins, "side-a"], ["Tie", result.ties, "tied"], [b, result.secondWins, "side-b"]];
    el("seedLabel").textContent = `Seed ${seed}`;
    el("simCaption").textContent = fixed ? `${b} chasing ${goal} against ${a} · 20 overs` : `${a} batting first · ${b} chasing · 20 overs`;
    el("outcome").innerHTML = `<div class="shares">` + shares.map(([team, count, cls]) =>
      `<div class="${cls}">${team}<strong>${pct(count)}</strong>${count.toLocaleString("en-GB")} ${team === "Tie" ? "ties" : "wins"}</div>`
    ).join("") + `</div><div class="split-bar" aria-hidden="true">` + shares.map(([, count, cls]) =>
      `<i class="${cls}" style="width:${100 * count / trials}%"></i>`).join("") + "</div>";
    if (fixed) {
      const goals = [goal - 10, goal, goal + 10].filter(n => n > 0 && n <= 400);
      el("rangeSummary").innerHTML = `<span>${b} chase wins by target</span><div class="thresholds">` +
        goals.map(n => `<span>Target ${n}<strong>${pct((n === goal ? result : simulate(n)).secondWins)}</strong></span>`).join("") + "</div>";
    } else {
      const [lo, mid, hi] = result.scores;
      el("rangeSummary").innerHTML = `<span>${a} median score <strong>${mid}</strong></span>
        <span>Middle 80% <strong>${lo}–${hi}</strong></span>`;
    }
    sampleCard(result.sample, a, b, goal ?? result.sample[0].runs + 1);
  }

  function mode(chase) {
    fixed = chase;
    el("targetControls").hidden = !fixed;
    el("targetChase").setAttribute("aria-pressed", fixed);
    el("fullMatch").setAttribute("aria-pressed", !fixed);
  }

  function clearShare() {
    link.hidden = el("scenarioWarning").hidden = true;
    status.textContent = link.value = "";
  }

  copy.onclick = async () => {
    // Use only public settings, even when running from a local file or iframe.
    const url = new URL("https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/#teams");
    url.search = new URLSearchParams({
      season: year.value, first: first.value, second: second.value,
      seed, innings: inning + 1, metric: el("phaseMetric").value,
    });
    if (fixed) url.searchParams.set("target", target.valueAsNumber);
    link.value = url.href;
    try {
      await navigator.clipboard.writeText(url.href);
      if (link.value === url.href) status.textContent = "Scenario link copied.";
    } catch {
      if (link.value !== url.href) return; // Controls changed while copying.
      status.textContent = "Copy this link to replay the scenario.";
      link.hidden = false;
      link.select();
    }
  };

  function restore(params = new URLSearchParams()) {
    const selected = params.get("season") ?? "2025";
    const a = params.get("first"), b = params.get("second");
    const teams = seasons.includes(selected) && teamSeasons[selected].teams;
    const goal = params.get("target");
    const number = params.get("seed") ?? "2025";
    const chart = params.get("innings") ?? (goal === null ? "1" : "2");
    const metric = params.get("metric") ?? "runs";
    const keys = ["season", "first", "second", "seed", "innings", "metric", "target"];
    if (!teams || keys.some(key => params.getAll(key).length > 1)
        || ((a !== null || b !== null) && (a === b || !Object.hasOwn(teams, a) || !Object.hasOwn(teams, b)))
        || !/^\d{1,10}$/.test(number) || Number(number) > 0xffffffff
        || !["1", "2"].includes(chart) || !["runs", "wickets", "dots"].includes(metric)) {
      restore();
      el("scenarioWarning").hidden = false;
      return;
    }
    seed = Number(number);
    inning = Number(chart) - 1;
    mode(goal !== null);
    // An invalid target leaves the chase visibly incomplete until corrected.
    target.value = goal === null ? "191" : /^\d{1,3}$/.test(goal) ? goal : "";
    el("phaseMetric").value = metric;
    el("teamEvidence").open = el("overLog").open = false;
    choose(year, seasons, selected);
    populate(a ?? "Royal Challengers Bengaluru", b ?? "Punjab Kings");
  }

  for (const field of [year, first, second]) field.onchange = () => populate(first.value, second.value);
  el("swapTeams").onclick = () => populate(second.value, first.value);
  el("resetTeams").onclick = () => restore();
  el("phaseMetric").onchange = renderPhases;
  for (const [i, id] of ["inningsOne", "inningsTwo"].entries()) {
    el(id).onclick = () => { inning = i; renderPhases(); };
  }
  el("fullMatch").onclick = () => { mode(false); run(); };
  el("targetChase").onclick = () => { mode(true); inning = 1; renderPhases(); run(); };
  target.oninput = run;
  el("rerun").onclick = () => { seed = (seed + 1) >>> 0; run(); };

  // Streamlit includes the dashboard by itself. The public and offline pages
  // retain both views so switching modes preserves each set of selections.
  function showView() {
    const teams = !el("playerLab") || ["#teams", "#teamMethod", "#simulator", "#teamSetup"].includes(location.hash);
    el("teamLab").hidden = !teams;
    if (teams && !year.options.length) {
      restore(new URLSearchParams(location.search));
      if (location.hash === "#simulator") el("simulator").scrollIntoView();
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
  }
  window.addEventListener("hashchange", showView);
  showView();
})();
