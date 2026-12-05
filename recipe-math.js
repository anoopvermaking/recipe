/* Pure, independently testable recipe and portion planning logic. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.RecipeMath = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const MIN_SERVINGS = 0.25;
  const MAX_SERVINGS = 10000;
  const MAX_INGREDIENTS = 50;
  const MAX_QUANTITY = 1000000000;

  function validateRecipe(recipe) {
    if (!recipe || typeof recipe !== "object") throw new TypeError("Recipe is required.");
    if (typeof recipe.dishName !== "string" || !recipe.dishName.trim()) throw new TypeError("Dish name is required.");
    for (const key of ["originalServings", "desiredServings"]) {
      const n = recipe[key];
      if (typeof n !== "number" || !Number.isFinite(n) || n < MIN_SERVINGS || n > MAX_SERVINGS) {
        throw new RangeError(key + " must be between " + MIN_SERVINGS + " and " + MAX_SERVINGS + ".");
      }
    }
    if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length < 1 || recipe.ingredients.length > MAX_INGREDIENTS) {
      throw new RangeError("A recipe must contain between 1 and " + MAX_INGREDIENTS + " ingredients.");
    }
    recipe.ingredients.forEach((item, index) => {
      if (!item || typeof item.name !== "string" || !item.name.trim()) throw new TypeError("Ingredient " + (index + 1) + " needs a name.");
      if (typeof item.quantity !== "number" || !Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > MAX_QUANTITY) {
        throw new RangeError("Ingredient " + (index + 1) + " quantity is invalid.");
      }
      if (typeof item.unit !== "string" || !item.unit.trim()) throw new TypeError("Ingredient " + (index + 1) + " needs a unit.");
    });
    return true;
  }

  function scaleRecipe(recipe) {
    validateRecipe(recipe);
    const factor = recipe.desiredServings / recipe.originalServings;
    const ingredients = recipe.ingredients.map((item, index) => {
      const quantity = item.quantity * factor;
      if (!Number.isFinite(quantity) || quantity > Number.MAX_SAFE_INTEGER) {
        throw new RangeError("Scaled quantity is outside the safe numeric range.");
      }
      return { index: index + 1, name: item.name.trim(), originalQuantity: item.quantity, quantity, unit: item.unit };
    });
    return {
      dishName: recipe.dishName.trim(),
      originalServings: recipe.originalServings,
      desiredServings: recipe.desiredServings,
      factor,
      ingredients
    };
  }

  /* Portion estimate only: it does not claim measured food waste. */
  function estimatePortions(plannedServings, expectedEaters) {
    if (!Number.isFinite(plannedServings) || plannedServings < 0) throw new RangeError("Planned servings must be zero or more.");
    if (!Number.isFinite(expectedEaters) || expectedEaters < 0) throw new RangeError("Expected eaters must be zero or more.");
    if (plannedServings > 10000 || expectedEaters > 10000) throw new RangeError("Values must not exceed 10000.");
    const surplusServings = Math.max(0, plannedServings - expectedEaters);
    const shortageServings = Math.max(0, expectedEaters - plannedServings);
    return { plannedServings, expectedEaters, surplusServings, shortageServings };
  }

  return { validateRecipe, scaleRecipe, estimatePortions, limits: { MIN_SERVINGS, MAX_SERVINGS, MAX_INGREDIENTS, MAX_QUANTITY } };
});
