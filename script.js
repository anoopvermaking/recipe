/**
 * Recipe Scaler — Vanilla JavaScript
 * No framework or CDN required. All calculations run locally in the browser.
 */
(() => {
  "use strict";

  const MIN_SERVINGS = 0.25;
  const MAX_SERVINGS = 10000;
  const MAX_INGREDIENTS = 50;
  const MAX_QUANTITY = 1_000_000_000;
  const THEME_KEY = "recipe_scaler_theme";
  const THEMES = new Set(["green", "slate-orange"]);

  const UNITS = [
    ["cups", "cups"], ["tbsp", "tbsp (tablespoons)"], ["tsp", "tsp (teaspoons)"],
    ["g", "grams (g)"], ["kg", "kg (kilograms)"], ["ml", "ml (milliliters)"],
    ["liters", "liters (L)"], ["oz", "oz (ounces)"], ["lbs", "lbs (pounds)"],
    ["pieces", "pieces / whole"], ["cloves", "cloves"], ["pinches", "pinches"],
    ["cans", "cans"], ["bunches", "bunches"], ["slices", "slices"], ["to taste", "to taste"],
  ];

  const PRESETS = {
    pesto: { dishName: "Garden Basil Pesto Pasta", originalServings: 4, desiredServings: 8, ingredients: [
      { name: "Fresh Basil Leaves (Packed)", quantity: 2, unit: "cups" },
      { name: "Pine Nuts or Toasted Walnuts", quantity: 0.33, unit: "cups" },
      { name: "Extra Virgin Olive Oil", quantity: 0.5, unit: "cups" },
    ] },
    goddess: { dishName: "Green Goddess Nourish Bowl", originalServings: 2, desiredServings: 4, ingredients: [
      { name: "Cooked Quinoa or Brown Rice", quantity: 2, unit: "cups" },
      { name: "Ripe Hass Avocado", quantity: 1, unit: "pieces" },
      { name: "Baby Spinach & Herb Dressing", quantity: 0.75, unit: "cups" },
    ] },
    biryani: { dishName: "Vegetable Biryani", originalServings: 2, desiredServings: 4, ingredients: [
      { name: "Basmati Rice", quantity: 1.5, unit: "cups" },
      { name: "Mixed Chopped Vegetables", quantity: 2, unit: "cups" },
      { name: "Biryani Spices & Ghee", quantity: 2, unit: "tbsp" },
    ] },
    matcha: { dishName: "Matcha Green Tea Cookies", originalServings: 12, desiredServings: 24, ingredients: [
      { name: "All-Purpose Flour", quantity: 2, unit: "cups" },
      { name: "Culinary Japanese Matcha Powder", quantity: 2, unit: "tbsp" },
      { name: "Unsalted Butter (Softened)", quantity: 1, unit: "cups" },
    ] },
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    form: $("recipe-form"), dish: $("dish-name"), original: $("original-servings"), desired: $("desired-servings"),
    ingredients: $("ingredients-container"), toast: $("toast"), empty: $("results-empty-state"),
    active: $("results-active-state"), actions: $("results-actions"), resultDish: $("res-dish-name"),
    factor: $("res-scale-factor"), origResult: $("res-orig-servings"), desiredResult: $("res-desired-servings"),
    change: $("res-serving-change"), tbody: $("results-tbody"), tipsIcon: $("tips-icon-elem"), tipsTitle: $("tips-title-elem"), expectedEaters: $("expected-eaters"), portionResult: $("portion-result"),
  };

  let displayFormat = "mixed";
  let hasCalculated = false;
  let lastValidRecipe = null;
  let toastTimer;
  let ingredientFieldId = 0;

  function showToast(message, type = "default") {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.className = `toast show${type === "error" ? " toast-error" : type === "success" ? " toast-success" : ""}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 3200);
  }

  function formatDecimal(value) {
    return String(Number(value.toFixed(2)));
  }

  function decimalToFraction(value) {
    if (!Number.isFinite(value) || value < 0) return "—";
    if (value === 0) return "0";
    const whole = Math.floor(value);
    const remainder = value - whole;
    if (remainder < 0.005) return String(whole);

    // Approximate the fractional part using common kitchen denominators.
    const denominators = [2, 3, 4, 5, 6, 8, 10, 12, 16];
    let bestNumerator = 0;
    let bestDenominator = 1;
    let bestError = Infinity;
    for (const denominator of denominators) {
      const numerator = Math.round(remainder * denominator);
      const error = Math.abs(remainder - numerator / denominator);
      if (error < bestError) {
        bestError = error;
        bestNumerator = numerator;
        bestDenominator = denominator;
      }
    }
    if (bestError > 0.015) return formatDecimal(value);
    if (bestNumerator === bestDenominator) return String(whole + 1);
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const divisor = gcd(bestNumerator, bestDenominator);
    const fraction = `${bestNumerator / divisor}/${bestDenominator / divisor}`;
    return whole ? `${whole} ${fraction}` : fraction;
  }

  function formatQuantity(value) {
    return displayFormat === "decimal" ? formatDecimal(value) : decimalToFraction(value);
  }

  function clearValidation() {
    document.querySelectorAll(".form-control.is-invalid").forEach((input) => {
      input.classList.remove("is-invalid");
      input.removeAttribute("aria-invalid");
    });
    document.querySelectorAll(".error-msg").forEach((message) => message.classList.remove("visible"));
    document.querySelectorAll("[aria-describedby]").forEach((input) => input.removeAttribute("aria-describedby"));
  }

  function invalidate(input, errorId, message) {
    input.classList.add("is-invalid");
    input.setAttribute("aria-invalid", "true");
    const error = $(errorId);
    if (error) {
      error.textContent = message;
      error.classList.add("visible");
      input.setAttribute("aria-describedby", errorId);
    }
  }

  function hideResults() {
    els.active.style.display = "none";
    els.actions.style.display = "none";
    els.empty.style.display = "block";
  }

  function updateRowBadges() {
    els.ingredients.querySelectorAll(".ingredient-row").forEach((row, index) => {
      const badge = row.querySelector(".row-badge");
      badge.textContent = `Ingredient ${index + 1}`;
      row.querySelector(".ing-name").setAttribute("aria-label", `Ingredient ${index + 1} name`);
      row.querySelector(".ing-qty").setAttribute("aria-label", `Ingredient ${index + 1} original quantity`);
      row.querySelector(".ing-unit").setAttribute("aria-label", `Ingredient ${index + 1} unit`);
      row.querySelector(".btn-remove-row").setAttribute("aria-label", `Remove ingredient ${index + 1}`);
    });
  }

  function createIngredientRow(name = "", quantity = "", unit = "cups") {
    const row = document.createElement("div");
    row.className = "ingredient-row";

    const top = document.createElement("div");
    top.className = "row-top";
    const badge = document.createElement("span");
    badge.className = "row-badge";
    top.append(badge);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn-remove-row";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      if (els.ingredients.querySelectorAll(".ingredient-row").length <= 1) {
        showToast("You need at least one ingredient to scale.", "error");
        return;
      }
      row.remove();
      updateRowBadges();
      if (hasCalculated) calculate(false);
    });
    top.append(remove);

    const inputs = document.createElement("div");
    inputs.className = "row-inputs";
    const nameField = makeField("Name", "text", "ing-name", name, "e.g. Fresh Basil Leaves");
    nameField.input.required = true;
    const quantityField = makeField("Original Qty", "number", "ing-qty", quantity, "e.g. 2");
    quantityField.input.min = "0.000001";
    quantityField.input.max = String(MAX_QUANTITY);
    quantityField.input.step = "any";
    quantityField.input.required = true;

    const unitWrap = document.createElement("div");
    const unitLabel = document.createElement("label");
    unitLabel.className = "input-sublabel";
    unitLabel.textContent = "Unit";
    const select = document.createElement("select");
    select.className = "form-control ing-unit";
    UNITS.forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      option.selected = value === unit;
      select.append(option);
    });
    unitWrap.append(unitLabel, select);
    inputs.append(nameField.wrapper, quantityField.wrapper, unitWrap);
    row.append(top, inputs);

    row.querySelectorAll("input, select").forEach((control) => {
      control.addEventListener("input", () => {
        if (hasCalculated) calculate(false);
      });
      control.addEventListener("change", () => {
        if (hasCalculated) calculate(false);
      });
    });
    updateRowBadgesAfterAppend(row);
    return row;
  }

  function makeField(labelText, type, className, value, placeholder) {
    const wrapper = document.createElement("div");
    const label = document.createElement("label");
    label.className = "input-sublabel";
    label.textContent = labelText;
    const input = document.createElement("input");
    input.id = `ingredient-field-${++ingredientFieldId}`;
    label.htmlFor = input.id;
    input.type = type;
    input.className = `form-control ${className}`;
    input.value = value;
    input.placeholder = placeholder;
    wrapper.append(label, input);
    return { wrapper, input };
  }

  function updateRowBadgesAfterAppend(row) {
    const index = Array.from(els.ingredients.children).indexOf(row) + 1;
    row.querySelector(".row-badge").textContent = `Ingredient ${index}`;
    row.querySelector(".ing-name").setAttribute("aria-label", `Ingredient ${index} name`);
    row.querySelector(".ing-qty").setAttribute("aria-label", `Ingredient ${index} original quantity`);
    row.querySelector(".ing-unit").setAttribute("aria-label", `Ingredient ${index} unit`);
    row.querySelector(".btn-remove-row").setAttribute("aria-label", `Remove ingredient ${index}`);
  }

  function readRecipe() {
    const dishName = els.dish.value.trim();
    const originalServings = Number(els.original.value);
    const desiredServings = Number(els.desired.value);
    let valid = true;

    if (!dishName) {
      invalidate(els.dish, "error-dish-name", "Please enter a dish name.");
      valid = false;
    }
    for (const [input, errorId, label] of [
      [els.original, "error-original-servings", "Original"],
      [els.desired, "error-desired-servings", "Desired"],
    ]) {
      const value = Number(input.value);
      if (!input.value.trim() || !Number.isFinite(value) || value < MIN_SERVINGS || value > MAX_SERVINGS) {
        invalidate(input, errorId, `${label} servings must be between ${MIN_SERVINGS} and ${MAX_SERVINGS}.`);
        valid = false;
      }
    }

    const ingredients = [];
    const rows = Array.from(els.ingredients.querySelectorAll(".ingredient-row"));
    if (!rows.length) {
      showToast("Add at least one ingredient.", "error");
      valid = false;
    }
    rows.forEach((row, index) => {
      const nameInput = row.querySelector(".ing-name");
      const qtyInput = row.querySelector(".ing-qty");
      const unitInput = row.querySelector(".ing-unit");
      const name = nameInput.value.trim();
      const quantity = Number(qtyInput.value);
      if (!name) {
        nameInput.classList.add("is-invalid");
        nameInput.setAttribute("aria-invalid", "true");
        valid = false;
      } else {
        nameInput.classList.remove("is-invalid");
        nameInput.removeAttribute("aria-invalid");
      }
      if (!qtyInput.value.trim() || !Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY) {
        qtyInput.classList.add("is-invalid");
        qtyInput.setAttribute("aria-invalid", "true");
        valid = false;
      } else {
        qtyInput.classList.remove("is-invalid");
        qtyInput.removeAttribute("aria-invalid");
      }
      if (name && Number.isFinite(quantity) && quantity > 0 && quantity <= MAX_QUANTITY) {
        ingredients.push({ index: index + 1, name, quantity, unit: unitInput.value });
      }
    });

    if (!valid || ingredients.length !== rows.length) return null;
    return { dishName, originalServings, desiredServings, ingredients };
  }

  function syncMultiplierPills(factor) {
    document.querySelectorAll(".btn-pill").forEach((pill) => {
      const active = Math.abs(Number(pill.dataset.multiplier) - factor) < 0.005;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-pressed", String(active));
    });
  }

  function renderResults(recipe) {
    // UI output uses the pure, unit-tested calculation core.
    const calculation = window.RecipeMath.scaleRecipe(recipe);
    const factor = calculation.factor;
    const changePercent = (factor - 1) * 100;
    els.resultDish.textContent = recipe.dishName;
    els.factor.textContent = `${factor.toFixed(2)}×`;
    els.origResult.textContent = formatDecimal(recipe.originalServings);
    els.desiredResult.textContent = formatDecimal(recipe.desiredServings);
    els.change.textContent = Math.abs(changePercent) < 0.005 ? "No change" : `${changePercent > 0 ? "+" : ""}${Math.round(changePercent)}%`;
    els.change.style.color = changePercent < 0 ? "var(--error-red)" : "var(--white)";

    const fragment = document.createDocumentFragment();
    recipe.ingredients.forEach((ingredient) => {
      const scaled = calculation.ingredients[ingredient.index - 1].quantity;
      const tr = document.createElement("tr");
      const numberCell = document.createElement("td");
      numberCell.className = "td-num";
      numberCell.textContent = String(ingredient.index);
      const nameCell = document.createElement("td");
      const nameStrong = document.createElement("strong");
      nameStrong.textContent = ingredient.name;
      nameCell.append(nameStrong);
      const originalCell = document.createElement("td");
      originalCell.textContent = `${formatQuantity(ingredient.quantity)} ${ingredient.unit}`;
      tr.append(numberCell, nameCell, originalCell);

      const scaledCell = document.createElement("td");
      scaledCell.className = "td-scaled";
      scaledCell.append(document.createTextNode(`${formatQuantity(scaled)} ${ingredient.unit}`));
      if (displayFormat === "mixed" && formatQuantity(scaled) !== formatDecimal(scaled)) {
        const sub = document.createElement("span");
        sub.className = "scaled-sub";
        sub.textContent = ` (${formatDecimal(scaled)} ${ingredient.unit})`;
        scaledCell.append(sub);
      }
      tr.append(scaledCell);

      const changeCell = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "badge-change";
      if (factor > 1.001) {
        badge.classList.add("badge-increase");
        badge.textContent = `+${Math.round((factor - 1) * 100)}%`;
      } else if (factor < 0.999) {
        badge.classList.add("badge-decrease");
        badge.textContent = `-${Math.round((1 - factor) * 100)}%`;
      } else {
        badge.classList.add("badge-neutral");
        badge.textContent = "1× (Same)";
      }
      changeCell.append(badge);
      tr.append(changeCell);
      fragment.append(tr);
    });
    els.tbody.replaceChildren(fragment);
    els.empty.style.display = "none";
    els.active.style.display = "block";
    els.actions.style.display = "flex";
    syncMultiplierPills(factor);
  }

  function calculate(showFeedback = true) {
    clearValidation();
    const recipe = readRecipe();
    if (!recipe) {
      // Do not leave old output visible as if it matched the invalid form.
      hideResults();
      hasCalculated = false;
      lastValidRecipe = null;
      showToast("Please correct the highlighted fields.", "error");
      return false;
    }
    renderResults(recipe);
    updatePortionEstimate();
    hasCalculated = true;
    lastValidRecipe = recipe;
    if (showFeedback) showToast(`Recipe scaled for ${formatDecimal(recipe.desiredServings)} servings.`, "success");
    return true;
  }

  function updatePortionEstimate() {
    if (!els.expectedEaters || !els.portionResult) return;
    const plannedServings = Number(els.desired.value);
    const expectedEaters = Number(els.expectedEaters.value);
    try {
      if (!els.expectedEaters.value.trim()) throw new RangeError("Expected eater count is required.");
      const estimate = window.RecipeMath.estimatePortions(plannedServings, expectedEaters);
      els.expectedEaters.removeAttribute("aria-invalid");
      if (estimate.surplusServings > 0) {
        els.portionResult.textContent = "Planning signal: " + formatDecimal(estimate.surplusServings) + " possible surplus servings. Consider preparing fewer portions.";
        els.portionResult.dataset.state = "surplus";
      } else if (estimate.shortageServings > 0) {
        els.portionResult.textContent = "Planning signal: " + formatDecimal(estimate.shortageServings) + " more servings may be needed.";
        els.portionResult.dataset.state = "shortage";
      } else {
        els.portionResult.textContent = "Planning signal: planned servings match expected eaters.";
        els.portionResult.dataset.state = "balanced";
      els.expectedEaters.removeAttribute("aria-invalid");
      }
    } catch (error) {
      els.portionResult.textContent = "Enter a valid expected eater count from 0 to 10000.";
      els.portionResult.dataset.state = "invalid";
      els.expectedEaters.setAttribute("aria-invalid", "true");
    }
  }
  function loadPreset(key) {
    const preset = PRESETS[key];
    if (!preset) {
      showToast("That sample recipe could not be found.", "error");
      return;
    }
    els.dish.value = preset.dishName;
    els.original.value = preset.originalServings;
    els.desired.value = preset.desiredServings;
    els.ingredients.replaceChildren(...preset.ingredients.map((item) => createIngredientRow(item.name, item.quantity, item.unit)));
    updateRowBadges();
    calculate(false);
    showToast(`${preset.dishName} loaded.`, "success");
  }

  function resetForm() {
    els.dish.value = "";
    els.original.value = "2";
    els.desired.value = "4";
    els.ingredients.replaceChildren(...Array.from({ length: 3 }, () => createIngredientRow()));
    updateRowBadges();
    clearValidation();
    hasCalculated = false;
    lastValidRecipe = null;
    hideResults();
    syncMultiplierPills(2);
    showToast("Form reset. Add your recipe details to begin.");
    els.dish.focus();
  }

  function buildCopyText(recipe) {
    const factor = recipe.desiredServings / recipe.originalServings;
    const lines = [
      `🍳 SCALED RECIPE: ${recipe.dishName.toUpperCase()}`,
      "=========================================",
      `Servings: ${formatDecimal(recipe.originalServings)} → ${formatDecimal(recipe.desiredServings)} (${factor.toFixed(2)}×)`,
      "", "INGREDIENTS:",
      ...recipe.ingredients.map((item) => `• ${formatQuantity(item.quantity * factor)} ${item.unit} - ${item.name}`),
      "", "Calculated with Recipe Scaler",
    ];
    return lines.join("\n");
  }

  async function copyRecipe() {
    if (!lastValidRecipe || !hasCalculated) {
      showToast("Calculate a valid recipe before copying.", "error");
      return;
    }
    const text = buildCopyText(lastValidRecipe);
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.append(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        textarea.remove();
        if (!copied) throw new Error("Clipboard copy command failed");
      }
      showToast("Recipe copied to clipboard!", "success");
    } catch (error) {
      showToast("Unable to copy. Check browser clipboard permissions.", "error");
    }
  }

  function applyTheme(theme) {
    const safeTheme = THEMES.has(theme) ? theme : "green";
    document.body.dataset.theme = safeTheme;
    document.querySelectorAll(".theme-btn").forEach((button) => {
      const active = button.dataset.setTheme === safeTheme;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    if (els.tipsIcon) els.tipsIcon.textContent = safeTheme === "green" ? "🌿" : "💡";
    if (els.tipsTitle) els.tipsTitle.textContent = safeTheme === "green" ? "Chef's Herbal & Scaling Advice" : "Chef's Scaling Advice";
    try { localStorage.setItem(THEME_KEY, safeTheme); } catch (_) { /* Storage can be unavailable in private/embedded contexts. */ }
  }

  function init() {
    if (!els.form || !els.ingredients || !els.tbody) return;
    let savedTheme = "green";
    try { savedTheme = localStorage.getItem(THEME_KEY) || "green"; } catch (_) { /* Use default theme. */ }
    applyTheme(savedTheme);

    els.form.addEventListener("submit", (event) => {
      event.preventDefault();
      calculate(true);
    });
    $("btn-reset-form").addEventListener("click", resetForm);
    $("btn-add-ingredient").addEventListener("click", () => {
      const count = els.ingredients.querySelectorAll(".ingredient-row").length;
      if (count >= MAX_INGREDIENTS) {
        showToast(`You can add up to ${MAX_INGREDIENTS} ingredients.`, "error");
        return;
      }
      const row = createIngredientRow();
      els.ingredients.append(row);
      updateRowBadges();
      row.querySelector(".ing-name").focus();
    });

    document.querySelectorAll(".btn-sample").forEach((button) => button.addEventListener("click", () => loadPreset(button.dataset.preset)));
    document.querySelectorAll(".theme-btn").forEach((button) => button.addEventListener("click", () => applyTheme(button.dataset.setTheme)));

    document.querySelectorAll(".btn-pill").forEach((button) => button.addEventListener("click", () => {
      const multiplier = Number(button.dataset.multiplier);
      const original = Number(els.original.value);
      if (!Number.isFinite(original) || original < MIN_SERVINGS || original > MAX_SERVINGS) {
        invalidate(els.original, "error-original-servings", `Original servings must be between ${MIN_SERVINGS} and ${MAX_SERVINGS}.`);
        showToast("Enter valid original servings first.", "error");
        return;
      }
      const desired = original * multiplier;
      if (desired < MIN_SERVINGS || desired > MAX_SERVINGS) {
        showToast(`Desired servings must be between ${MIN_SERVINGS} and ${MAX_SERVINGS}.`, "error");
        return;
      }
      els.desired.value = formatDecimal(desired);
      if (hasCalculated || els.dish.value.trim()) calculate(false);
      else syncMultiplierPills(multiplier);
    }));

    document.querySelectorAll(".stepper-btn").forEach((button) => button.addEventListener("click", () => {
      const input = $(button.dataset.target);
      const step = Number(button.dataset.step);
      if (!input || !Number.isFinite(step)) return;
      const current = Number(input.value);
      const next = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, (Number.isFinite(current) ? current : MIN_SERVINGS) + step));
      input.value = formatDecimal(next);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }));

    [els.dish, els.original, els.desired].forEach((input) => input.addEventListener("input", () => {
      if (hasCalculated) calculate(false);
    }));

    $("btn-format-mixed").addEventListener("click", () => {
      displayFormat = "mixed";
      $("btn-format-mixed").classList.add("active");
      $("btn-format-mixed").setAttribute("aria-pressed", "true");
      $("btn-format-decimal").classList.remove("active");
      $("btn-format-decimal").setAttribute("aria-pressed", "false");
      if (lastValidRecipe && hasCalculated) renderResults(lastValidRecipe);
    });
    $("btn-format-decimal").addEventListener("click", () => {
      displayFormat = "decimal";
      $("btn-format-decimal").classList.add("active");
      $("btn-format-decimal").setAttribute("aria-pressed", "true");
      $("btn-format-mixed").classList.remove("active");
      $("btn-format-mixed").setAttribute("aria-pressed", "false");
      if (lastValidRecipe && hasCalculated) renderResults(lastValidRecipe);
    });
    $("btn-estimate-portions").addEventListener("click", updatePortionEstimate);
    els.expectedEaters.addEventListener("input", updatePortionEstimate);
    els.desired.addEventListener("input", updatePortionEstimate);
    $("btn-copy-recipe").addEventListener("click", copyRecipe);
    $("btn-print-recipe").addEventListener("click", () => {
      if (!lastValidRecipe || !hasCalculated) {
        showToast("Calculate a valid recipe before printing.", "error");
        return;
      }
      window.print();
    });

    // Start with the same sample recipe shown in the original version.
    loadPreset("pesto");
    updatePortionEstimate();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
