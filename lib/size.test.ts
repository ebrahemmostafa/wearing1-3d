import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { isBody, parseMeasure, recommendSize } from "./size.ts";
import type { StoreData } from "./types";

const store = JSON.parse(fs.readFileSync(new URL("../data/store.json", import.meta.url), "utf8")) as StoreData;
const advise = (id: string, height: number, weight: number) => recommendSize(store.products.find((p) => p.id === id)!, store.sizeGuides, { height, weight });

test("typical builds get the expected hoodie size", () => {
  const cases: [number, number, string][] = [[160, 50, "XS"], [170, 62, "S"], [178, 75, "M"], [178, 90, "L"], [180, 100, "XL"], [185, 118, "XXL"]];
  for (const [h, w, size] of cases) assert.equal(advise("hoodie", h, w)?.size, size, `${h}/${w}`);
});

test("more weight at the same height never gives a smaller size", () => {
  for (const id of ["hoodie", "joggers", "varsity-jacket"]) {
    const { sizes } = store.products.find((p) => p.id === id)!;
    for (let h = 130; h <= 220; h += 5) {
      let last = 0;
      for (let w = 35; w <= 200; w++) {
        const i = sizes.indexOf(advise(id, h, w)!.size);
        assert.ok(i >= last, `${id} ${h}/${w}`);
        last = i;
      }
    }
  }
});

test("tall and slim sizes up for length", () => {
  assert.equal(advise("hoodie", 195, 75)?.size, "L");
});

test("the answer depends on the piece: the jacket has no XS or XXL", () => {
  assert.deepEqual(advise("varsity-jacket", 158, 46), { size: "S", fit: "loose" });
  assert.deepEqual(advise("varsity-jacket", 185, 125), { size: "XL", fit: "tight" });
  assert.equal(advise("hoodie", 185, 118)?.fit, "good");
});

test("near the top of a size, the next one up is offered", () => {
  const a = advise("logo-tee", 178, 80)!;
  assert.deepEqual(a, { size: "M", fit: "between", alt: "L" });
});

test("no guess for shoes and hats", () => {
  assert.equal(advise("white-sneakers", 178, 75), null);
  assert.equal(advise("beanie", 178, 75), null);
});

test("measurements: Arabic digits work, nonsense and out-of-range do not", () => {
  assert.equal(parseMeasure("١٧٨", "height"), 178);
  assert.equal(parseMeasure(" 75,5 ", "weight"), 75.5);
  for (const bad of ["", "abc", "-5", "1.78", "999", "1e2"]) assert.equal(parseMeasure(bad, "height"), null, bad);
  assert.ok(isBody({ height: 178, weight: 75 }));
  for (const bad of [null, 5, {}, { height: "178", weight: 75 }, { height: 10, weight: 75 }]) assert.ok(!isBody(bad));
});
