// node tests/reports.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const src = readFileSync(new URL("../lib/reports.ts", import.meta.url), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { addDays, cell, dayStart, presets, readPeriod, todayIn } =
  await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

assert.equal(addDays("2026-02-28", 1), "2026-03-01");
assert.equal(todayIn("America/Guayaquil", new Date("2026-12-27T03:00:00Z")), "2026-12-26");
const p = Object.fromEntries(presets("2026-12-27").map((x) => [x.id, [x.from, x.to]]));   // a Sunday
assert.deepEqual(p.semana, ["2026-12-21", "2026-12-27"]);
assert.deepEqual(p["mes-pasado"], ["2026-11-01", "2026-11-30"]);
assert.deepEqual(presets("2026-01-05")[4], { id: "mes-pasado", label: "Mes pasado", from: "2025-12-01", to: "2025-12-31" });
assert.equal(readPeriod(undefined, undefined, "2026-12-27").preset, "mes");
assert.deepEqual(readPeriod("2026-12-10", "2026-12-01", "2026-12-27"), { from: "2026-12-01", to: "2026-12-10", preset: null });
assert.equal(readPeriod("2026-02-30", "x", "2026-12-27").preset, "mes");
assert.equal(readPeriod("2000-01-01", "2026-12-27", "2026-12-27").from, "2025-12-27");
assert.equal(dayStart("2026-12-27", "America/Guayaquil"), "2026-12-27T05:00:00.000Z");
assert.equal(dayStart("2026-07-01", "Europe/Madrid"), "2026-06-30T22:00:00.000Z");
assert.equal(dayStart("2026-03-29", "Europe/Madrid"), "2026-03-28T23:00:00.000Z");         // clocks change that day
assert.equal(cell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
assert.equal(cell(-3), "-3");
assert.equal(cell("Pérez, Ana"), '"Pérez, Ana"');
console.log("reports: ok");
