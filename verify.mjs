import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (name) => readFileSync("" + name, "utf8");
const manifest = JSON.parse(read("manifest.json"));
assert.equal(manifest.length, 104);
let count = 0;
for (const year of [2021, 2024]) {
  const totals = {};
  for (let b = 0; b <= 6; b++)
    for (let t = 0; t <= 2; t++) {
      const group = JSON.parse(read(year + "-" + b + t + ".js").split("=")[1]);
      for (const [state, { cells }] of Object.entries(group)) {
        if (b === 0 && t === 0)
          assert.deepEqual(
            cells["000"].slice(0, 5),
            manifest.find((m) => m.state === state && m.year === year).total,
          );
        for (const row of Object.values(cells)) {
          assert.equal(row.length, 36);
          assert(
            row[0] >= 30 && row[1] > 0 && row[2] >= row[3] && row[3] >= row[4],
          );
          totals[state] = (totals[state] || 0) + 1;
          count++;
        }
      }
    }
  assert.equal(Object.keys(totals).length, 52);
  for (const m of manifest.filter((m) => m.year === year))
    assert.equal(totals[m.state], m.released);
}
console.log(count, "profiles verified");
