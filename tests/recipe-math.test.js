const { scaleRecipe, validateRecipe, estimatePortions } = require("../recipe-math.js");

const base = {
  dishName: "Vegetable Biryani",
  originalServings: 2,
  desiredServings: 4,
  ingredients: [{ name: "Rice", quantity: 1.5, unit: "cups" }]
};

test("scales quantities and reports factor", () => {
  const result = scaleRecipe(base);
  expect(result.factor).toBe(2);
  expect(result.ingredients[0].quantity).toBe(3);
});

test("supports fractional serving ratios", () => {
  const result = scaleRecipe({ ...base, desiredServings: 3 });
  expect(result.ingredients[0].quantity).toBe(2.25);
});

test("does not mutate original recipe", () => {
  const input = structuredClone(base);
  scaleRecipe(input);
  expect(input).toEqual(base);
});

test("rejects zero servings", () => {
  expect(() => scaleRecipe({ ...base, originalServings: 0 })).toThrow(RangeError);
});

test("rejects NaN and infinite quantities", () => {
  for (const quantity of [NaN, Infinity, -1, 0]) {
    expect(() => scaleRecipe({ ...base, ingredients: [{ name: "Rice", quantity, unit: "cups" }] })).toThrow();
  }
});

test("enforces ingredient count boundary", () => {
  const ingredients = Array.from({ length: 51 }, () => ({ name: "Salt", quantity: 1, unit: "g" }));
  expect(() => validateRecipe({ ...base, ingredients })).toThrow(RangeError);
});

test("preserves safe text data as plain strings", () => {
  const recipe = { ...base, dishName: "<img src=x onerror=alert(1)>", ingredients: [{ name: "<script>alert(1)</script>", quantity: 1, unit: "g" }] };
  expect(scaleRecipe(recipe).dishName).toContain("<img");
  expect(scaleRecipe(recipe).ingredients[0].name).toContain("<script>");
});

test("estimates surplus servings without claiming measured waste", () => {
  expect(estimatePortions(8, 6)).toEqual({ plannedServings: 8, expectedEaters: 6, surplusServings: 2, shortageServings: 0 });
});

test("reports shortage when planned portions are insufficient", () => {
  expect(estimatePortions(3, 5).shortageServings).toBe(2);
});

test("does not report surplus when portions match", () => {
  expect(estimatePortions(4, 4).surplusServings).toBe(0);
});

test("rejects invalid portion planning inputs", () => {
  expect(() => estimatePortions(-1, 2)).toThrow(RangeError);
  expect(() => estimatePortions(2, Infinity)).toThrow(RangeError);
});
