// How a parcel threshold reads (lib/parcel-format.ts): outside the US land is in hectares first, with
// acres after, and a range whose two ends read the same is not shown as "13 to 13".
import assert from "node:assert/strict";
import { test } from "node:test";
import { parcelRange, parcelValue } from "../lib/parcel-format.ts";

test("land reads in acres in the US and in hectares, acres after, elsewhere", () => {
  assert.equal(parcelValue("acres", 55), "55 acres");
  assert.equal(parcelValue("acres", 55, true), "22 ha (55 acres)");
  assert.equal(parcelValue("acres", 16.5, true), "6.7 ha (17 acres)");
  assert.equal(parcelValue("acres", 4.5, true), "1.8 ha (4.5 acres)");
});

test("only land changes with the country", () => {
  assert.equal(parcelValue("L/min", 10, true), parcelValue("L/min", 10));
  assert.equal(parcelValue("sites", 13, true), "13 sites");
  assert.equal(parcelValue("sites", 1), "1 site");
});

test("a range shows only when its ends differ as read", () => {
  assert.equal(parcelRange("sites", { low: 13, value: 13, high: 13 }), null);
  assert.equal(parcelRange("acres", { low: 40, value: 55, high: 70 }), "40 to 70");
  assert.equal(parcelRange("acres", { low: 40, value: 55, high: 70 }, true), "16 ha to 28 ha");
  // 16 and 16.15 acres are both 6.5 ha: one figure, not a span.
  assert.equal(parcelRange("acres", { low: 16, value: 16.1, high: 16.15 }, true), null);
  // 9.9 and 10 acres differ as written in acres, but both are 4 ha.
  assert.equal(parcelRange("acres", { low: 9.9, value: 10, high: 10 }), "9.9 to 10");
  assert.equal(parcelRange("acres", { low: 9.9, value: 10, high: 10 }, true), null);
});
