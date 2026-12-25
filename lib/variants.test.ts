import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import type { StoreData } from "./types";
import { baseId, colorChoices, resolveRef } from "./variants.ts";

const store = JSON.parse(fs.readFileSync(new URL("../data/store.json", import.meta.url), "utf8")) as StoreData;
const find = (id: string) => store.products.find((p) => p.id === id);

test("a plain id is the original colour", () => {
  assert.equal(resolveRef("hoodie", find), find("hoodie"));
});

test("a colour ref swaps the look and keeps price and sizes", () => {
  const navy = resolveRef("hoodie~navy", find)!;
  assert.equal(navy.color, "Navy");
  assert.equal(navy.id, "hoodie~navy");
  assert.notEqual(navy.image, find("hoodie")!.image);
  assert.equal(navy.price, find("hoodie")!.price);
  assert.deepEqual(navy.sizes, find("hoodie")!.sizes);
  assert.equal(baseId(navy.id), "hoodie");
});

test("unknown or malformed refs resolve to nothing", () => {
  for (const ref of ["nope", "hoodie~", "hoodie~nope", "hoodie~navy~x", "~navy", "", null, 3, {}]) assert.equal(resolveRef(ref, find), undefined);
});

test("every colour in store.json is unique, resolves, and has its files", () => {
  for (const p of store.products) {
    const refs = colorChoices(p).map((c) => c.ref);
    assert.equal(new Set(refs).size, refs.length);
    for (const ref of refs) {
      const v = resolveRef(ref, find)!;
      for (const file of [v.image, v.cutout!]) assert.ok(fs.existsSync(new URL(`../public${file}`, import.meta.url)), file);
    }
  }
});
