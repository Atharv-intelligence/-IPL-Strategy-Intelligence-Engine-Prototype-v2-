// Reuse the browser's model, eligibility rules and bundled earlier-date data.
"use strict";

const {readFileSync, writeFileSync} = require("node:fs");
const {join} = require("node:path");
const {backtest} = require("../docs/bowling");
const {simulateReplay} = require("../docs/simulator");

const docs = join(__dirname, "../docs");
const file = join(docs, "bowler-replay.csv");

function csv(decisions) {
  const header = "match_id,date,after,bowler,balls,matches,status,defended,team_wins,bowler_wins,trials";
  const escape = value => /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
  const lines = decisions.map(d => [
    d.matchId, d.date, d.after, escape(d.bowler), d.balls, d.matches, d.status, d.defended,
    d.teamWins, d.bowlerWins, d.trials,
  ].join(","));
  return [header, ...lines, ""].join("\n");
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== "--export")) {
    throw new Error("Usage: node analytics/bowler_backtest.cjs [--export]");
  }
  const source = readFileSync(join(docs, "team-data.js"), "utf8");
  const season = JSON.parse(source.slice(source.indexOf("{"), source.lastIndexOf("}") + 1))["2025"];
  const {decisions, scored, teamBrier, bowlerBrier, better, equal} = backtest(season.chaseReplay, simulateReplay);
  if (!scored.length) throw new Error("No recorded bowler qualified.");
  const used = decisions.filter(d => d.trials).length;
  console.log(`${used} of ${decisions.length} scores qualify. First eligible score per match, n = ${scored.length}.`);
  console.log(`Defence Brier score | team ${teamBrier.toFixed(6)} | next bowler ${bowlerBrier.toFixed(6)}`);
  console.log(`Adding the bowler | closer ${better} | further ${scored.length - better - equal} | equal ${equal}`);
  if (args.includes("--export")) writeFileSync(file, csv(decisions));
  else if (readFileSync(file, "utf8").replaceAll("\r\n", "\n") !== csv(decisions)) {
    throw new Error("Stale bowler-replay.csv. Review changes and rerun with --export.");
  }
}

module.exports = {csv};
