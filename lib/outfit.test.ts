import assert from "node:assert/strict";
import { test } from "node:test";
import { singleTop, wear } from "./outfit.ts";

const hoodie = { id: "hoodie", layer: "top" } as const;
const jacket = { id: "varsity-jacket~navy", layer: "outer" } as const;
const joggers = { id: "joggers", layer: "bottom" } as const;
const start = { outfit: {}, order: [] };

test("a jacket takes the place of the top", () => {
  const s = wear(wear(wear(start, hoodie), joggers), jacket);
  assert.deepEqual(s.outfit, { bottom: "joggers", outer: "varsity-jacket~navy" });
  assert.deepEqual(s.order, ["joggers", "varsity-jacket~navy"]);
});

test("a top takes the place of the jacket", () => {
  const s = wear(wear(start, jacket), hoodie);
  assert.deepEqual(s.outfit, { top: "hoodie" });
  assert.deepEqual(s.order, ["hoodie"]);
});

test("a piece replaces the one in its own slot, and trying it again changes nothing", () => {
  const s = wear(wear(start, hoodie), { id: "crewneck", layer: "top" });
  assert.deepEqual(s, { outfit: { top: "crewneck" }, order: ["crewneck"] });
  assert.equal(wear(s, { id: "crewneck", layer: "top" }), s);
});

test("a saved look with both keeps the piece added last", () => {
  const outfit = { top: "hoodie", outer: "varsity-jacket~navy", bottom: "joggers" };
  assert.deepEqual(singleTop({ outfit, order: ["hoodie", "joggers", "varsity-jacket~navy"] }), {
    outfit: { outer: "varsity-jacket~navy", bottom: "joggers" },
    order: ["joggers", "varsity-jacket~navy"],
  });
  assert.deepEqual(singleTop({ outfit, order: ["varsity-jacket~navy", "joggers", "hoodie"] }).outfit, { top: "hoodie", bottom: "joggers" });
});
