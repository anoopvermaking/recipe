const test = require("node:test");
const assert = require("node:assert/strict");
const { scaleRecipe, validateRecipe, estimatePortions } = require("../recipe-math.js");

const base = {
  dishName: "Vegetable Biryani",
  originalServings: 2,
  desiredServings: 4,
  ingredients: [{ name: "Rice", quantity: 1.5, unit: "cups" }]
};

test("scales quantities and reports the scale factor", () => {
  const result = scaleRecipe(base);
  assert.equal(result.factor, 2);
  assert.equal(result.ingredients[0].quantity, 3);
  assert.equal(result.ingredients[0].unit, "cups");
});

test("supports fractional serving ratios", () => {
  const result = scaleRecipe({ ...base, desiredServings: 3 });
  assert.equal(result.ingredients[0].quantity, 2.25);
});

test("does not mutate the source recipe", () => {
  const input = structuredClone(base);
  scaleRecipe(input);
  assert.deepEqual(input, base);
});

test("rejects a missing or non-object recipe", () => {
  assert.throws(() => validateRecipe(null), TypeError);
  assert.throws(() => validateRecipe("recipe"), TypeError);
});

test("rejects missing and whitespace-only dish names", () => {
  assert.throws(() => validateRecipe({ ...base, dishName: "" }), TypeError);
  assert.throws(() => validateRecipe({ ...base, dishName: "   " }), TypeError);
});

test("rejects non-numeric, non-finite and out-of-range servings", () => {
  for (const value of [0, -1, NaN, Infinity, 10001, "2"]) {
    assert.throws(() => validateRecipe({ ...base, originalServings: value }));
  }
  assert.throws(() => validateRecipe({ ...base, desiredServings: 0.1 }));
});

test("requires between one and fifty ingredients", () => {
  assert.throws(() => validateRecipe({ ...base, ingredients: [] }), RangeError);
  const tooMany = Array.from({ length: 51 }, () => ({ name: "Salt", quantity: 1, unit: "g" }));
  assert.throws(() => validateRecipe({ ...base, ingredients: tooMany }), RangeError);
});

test("rejects missing or blank ingredient names", () => {
  assert.throws(() => validateRecipe({ ...base, ingredients: [null] }));
  assert.throws(() => validateRecipe({ ...base, ingredients: [{ name: " ", quantity: 1, unit: "g" }] }));
});

test("rejects invalid ingredient quantities", () => {
  for (const quantity of [NaN, Infinity, -1, 0, 1000000001, "1"]) {
    assert.throws(() => validateRecipe({ ...base, ingredients: [{ name: "Rice", quantity, unit: "g" }] }));
  }
});

test("requires a non-empty unit", () => {
  assert.throws(() => validateRecipe({ ...base, ingredients: [{ name: "Rice", quantity: 1, unit: "" }] }));
});

test("preserves untrusted ingredient and dish labels as data strings", () => {
  const hostileText = "<img src=x onerror=alert(1)>";
  const recipe = { ...base, dishName: hostileText, ingredients: [{ name: "<script>alert(1)</script>", quantity: 1, unit: "g" }] };
  assert.equal(scaleRecipe(recipe).dishName, hostileText);
  assert.equal(scaleRecipe(recipe).ingredients[0].name, "<script>alert(1)</script>");
});

test("estimates possible surplus servings", () => {
  assert.deepEqual(estimatePortions(8, 6), {
    plannedServings: 8, expectedEaters: 6, surplusServings: 2, shortageServings: 0
  });
});

test("estimates a shortage when planned portions are insufficient", () => {
  assert.deepEqual(estimatePortions(3, 5), {
    plannedServings: 3, expectedEaters: 5, surplusServings: 0, shortageServings: 2
  });
});

test("reports a balanced plan when servings match", () => {
  assert.equal(estimatePortions(4, 4).surplusServings, 0);
  assert.equal(estimatePortions(4, 4).shortageServings, 0);
});

test("accepts zero expected eaters and zero planned servings", () => {
  assert.deepEqual(estimatePortions(0, 0), {
    plannedServings: 0, expectedEaters: 0, surplusServings: 0, shortageServings: 0
  });
});

test("rejects invalid portion planning values", () => {
  for (const [planned, eaters] of [[-1, 2], [2, -1], [Infinity, 1], [2, NaN], [10001, 2], [2, 10001]]) {
    assert.throws(() => estimatePortions(planned, eaters), RangeError);
  }
});
