const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { test } = require("node:test");

test("độ đầy đủ: giữ số 0, chỉ đúng món thiếu và không sửa dữ liệu đầu vào", () => {
  const { nutritionCoverage } = loadStorage({}, "nutrition.ts");
  const nutrition = { protein: 0, carbs: 10, fat: 1, fiber: null, sugars: 0, sodium: 12 };
  const items = [{ name: "A", nutrition }, { name: "Nhập tay" }];
  const before = JSON.stringify(items);
  const rows = nutritionCoverage(items);
  assert.deepEqual(rows.find(row => row.key === "protein").missing, ["Nhập tay"]);
  assert.deepEqual(rows.find(row => row.key === "fiber").missing, ["A", "Nhập tay"]);
  assert.deepEqual(nutritionCoverage([{ name: "A", nutrition }]).find(row => row.key === "sugars").missing, []);
  assert.equal(JSON.stringify(items), before);
  assert.ok(nutritionCoverage([]).every(row => row.missing.length === 0));
});

test("món ghép: nguyên liệu gây thiếu khớp tổng chất chưa xác định", () => {
  const { nutritionCoverage } = loadStorage({}, "nutrition.ts");
  const { calculateRecipe } = loadStorage({}, "recipe-calculation.ts");
  const ingredients = [0, 1].map(index => ({ name: `Nguyên liệu ${index}`, calories: 100,
    nutrition: { protein: 0, carbs: 10, fat: 2, fiber: index === 0 ? null : 3, sugars: 0, sodium: 4 },
    source: { provider: "vietnam-food-analysis", code: String(index), quantity: 100, unit: "g" },
  }));
  const total = calculateRecipe(ingredients, 4, 0.5);
  assert.equal(total.calories, 25);
  for (const row of nutritionCoverage(ingredients)) {
    assert.equal(total.nutrition[row.key] === null, row.missing.length > 0);
  }
  assert.equal(total.nutrition.protein, 0);
  assert.deepEqual(nutritionCoverage(ingredients).find(row => row.key === "fiber").missing, ["Nguyên liệu 0"]);
});

// Chạy logic TypeScript với kho lưu giả; không đụng dữ liệu của người dùng.
function loadStorage(storage, entry = "meal-storage.ts") {
  function load(file) {
    const filename = path.resolve(__dirname, "../src/features/meals", file);
    const mod = new Module(filename, module);
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    const originalRequire = mod.require.bind(mod);
    mod.require = (name) => {
      if (name === "@react-native-async-storage/async-storage") return storage;
      if (name.startsWith("./")) return load(`${name.slice(2)}.ts`);
      return originalRequire(name);
    };
    const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    });
    mod._compile(outputText, filename);
    return mod.exports;
  }
  return load(entry);
}

test("lưu, đọc lại sau khởi tạo mới, lưu đồng thời và khôi phục sau lỗi", async () => {
  let raw = null;
  let failWrite = false;
  const storage = {
    async getItem() { return raw; },
    async setItem(key, value) {
      if (failWrite) throw new Error("Disk full");
      raw = value;
    },
  };
  const api = loadStorage(storage);
  assert.deepEqual(await api.getMeals(), []);
  const meal = { name: "Cơm gà", calories: 350.5, notes: "Phần nhỏ" };
  await Promise.all([api.saveMeal(meal), api.saveMeal({ ...meal, name: "Sữa", calories: 120 })]);
  const restored = await loadStorage(storage).getMeals();
  assert.equal(restored.length, 2);
  assert.equal(api.totalCalories(restored), 470.5);
  assert.equal(restored[0].notes, "Phần nhỏ");
  assert.notEqual(restored[0].id, restored[1].id);
  failWrite = true;
  await assert.rejects(api.saveMeal(meal));
  assert.equal((await api.getMeals()).length, 2);
  failWrite = false;
  await api.saveMeal(meal);
  assert.equal((await api.getMeals()).length, 3);
});

test("dữ liệu hỏng và lỗi đọc không bị ghi đè", async () => {
  for (const raw of ["broken JSON", '[{"name":"Sai kiểu"}]']) {
    let writes = 0;
    const api = loadStorage({ async getItem() { return raw; }, async setItem() { writes++; } });
    await assert.rejects(api.getMeals());
    await assert.rejects(api.saveMeal({ name: "Cơm", calories: 10, notes: "" }));
    assert.equal(writes, 0);
  }
  const api = loadStorage({ async getItem() { throw new Error("Read failed"); } });
  await assert.rejects(api.getMeals());
  await assert.rejects(api.saveMeal({ name: "Cơm", calories: 10, notes: "" }));
});

test("lọc theo ngày địa phương ở ranh giới nửa đêm và cộng số thập phân", () => {
  const api = loadStorage({});
  const record = (id, date, calories) => ({ id, createdAt: date.toISOString(), name: id, calories, notes: "" });
  const meals = [
    record("yesterday", new Date(2026, 8, 9, 23, 59), 90),
    record("midnight", new Date(2026, 8, 10, 0, 0), 0.1),
    record("evening", new Date(2026, 8, 10, 23, 59), 0.2),
    record("tomorrow", new Date(2026, 8, 11, 0, 0), 100),
  ];
  const today = api.mealsOnDate(meals, new Date(2026, 8, 10, 12));
  assert.deepEqual(today.map((meal) => meal.id), ["evening", "midnight"]);
  assert.equal(api.totalCalories(today), 0.3);
});

test("API: quy đổi khẩu phần, kJ/kcal, natri g/mg và dữ liệu thiếu", () => {
  const { parseFood, portionOf } = loadStorage({}, "food-api.ts");
  const food = parseFood({ code: "123", product_name: "Món thử", nutriments: {
    "energy-kcal_100g": 200, proteins_100g: 10, sodium_100g: 0.5, sugars_100g: 0,
  } });
  const serving = portionOf(food, 150);
  assert.equal(serving.calories, 300);
  assert.equal(serving.nutrition.protein, 15);
  assert.equal(serving.nutrition.sodium, 750);
  assert.equal(serving.nutrition.sugars, 0);
  assert.equal(serving.nutrition.fiber, null);
  assert.ok(Math.abs(parseFood({ code: "123", product_name: "Món", nutriments: { energy_100g: 418.4 } }).caloriesPer100 - 100) < 1e-9);
  assert.equal(parseFood({ code: "123", product_name: "Món", nutriments: {} }), null);
  assert.equal(parseFood({ code: "123", product_name: "Món", nutriments: { "energy-kcal_100g": -5 } }), null);
  for (const quantity of [0, -1, NaN, Infinity, 10001]) assert.throws(() => portionOf(food, quantity));
});

test("bữa cũ vẫn đọc được; dinh dưỡng mới và nguồn được giữ sau reload", async () => {
  let raw = JSON.stringify([{ id: "old", createdAt: new Date().toISOString(), name: "Cơm cũ", calories: 100, notes: "" }]);
  const storage = { async getItem() { return raw; }, async setItem(key, value) { raw = value; } };
  const api = loadStorage(storage);
  await api.saveMeal({ name: "Sữa", calories: 80, notes: "", nutrition: {
    protein: 3, carbs: 10, fat: 2, fiber: null, sugars: 5, sodium: 20,
  }, source: { provider: "open-food-facts", code: "123", quantity: 100, unit: "ml" } });
  const restored = await loadStorage(storage).getMeals();
  assert.equal(restored.length, 2);
  assert.equal(restored[1].source.unit, "ml");
  assert.equal(restored[1].nutrition.fiber, null);
  const { nutritionRows } = loadStorage({}, "nutrition.ts");
  const rows = nutritionRows(restored);
  assert.equal(rows.find((row) => row.name === "Protein").value, "3 g (chưa đủ)");
  assert.equal(rows.find((row) => row.name === "Chất xơ").value, "Chưa có dữ liệu");
});

test("tìm qua API, cache và lỗi HTTP không bị giả thành không có kết quả", async () => {
  const originalFetch = global.fetch;
  let requests = 0;
  try {
    global.fetch = async (url) => {
      requests++;
      assert.ok(url.includes("search_terms=milk"));
      return { ok: true, json: async () => ({ products: [
        { code: "123", product_name: "Milk", nutriments: { "energy-kcal_100g": 60 } },
        { code: "456", product_name: "Missing", nutriments: {} },
      ] }) };
    };
    const { searchFoods } = loadStorage({}, "food-api.ts");
    const signal = new AbortController().signal;
    assert.equal((await searchFoods("milk", signal)).length, 1);
    await searchFoods("milk", signal);
    assert.equal(requests, 1);
    await assert.rejects(searchFoods("oats", signal), /đợi/);
    global.fetch = async () => ({ ok: false, status: 429 });
    await assert.rejects(loadStorage({}, "food-api.ts").searchFoods("milk", signal), /giới hạn/);
    global.fetch = async () => ({ ok: true, json: async () => ({ unexpected: true }) });
    await assert.rejects(loadStorage({}, "food-api.ts").searchFoods("milk", signal));
  } finally { global.fetch = originalFetch; }
});

test("hai nguồn Việt: số lượng, dấu phẩy thập phân, đơn vị natri và tìm không dấu", async () => {
  const read = (name) => JSON.parse(fs.readFileSync(path.resolve(__dirname, `../src/features/meals/data/${name}.json`), "utf8").replace(/^\uFEFF/, ""));
  const foods = read("vietnam-foods");
  const recipes = read("nutricare-recipes");
  assert.equal(foods.length, 162);
  assert.equal(recipes.length, 2345);
  assert.equal(new Set(foods.map((food) => food.code)).size, 162);
  assert.equal(new Set(recipes.map((recipe) => recipe.id)).size, 2345);
  assert.ok(recipes.every((recipe) => recipe.name && recipe.ingredients && !("calories" in recipe)));
  assert.equal(foods.find((food) => food.name === "Muối").nutritionPer100.sodium, 39000);
  assert.equal(foods.find((food) => food.name === "Gạo nếp cái").nutritionPer100.protein, 8.6);
  assert.ok(foods.every((food) => food.basis === "g" && food.nutritionPer100.sugars === null));
  const { matchesFood } = loadStorage({}, "food-sources.ts");
  assert.ok(matchesFood("Thịt bò", "thit bo"));
  assert.ok(matchesFood("Đậu đen", "dau den"));
  assert.equal(matchesFood("Thịt bò", "thit ga"), false);
  const { portionOf } = loadStorage({}, "food-api.ts");
  const beef = foods.find((food) => food.name === "Thịt bò");
  const portion = portionOf(beef, 150);
  assert.equal(portion.calories, 177);
  assert.equal(portion.nutrition.protein, 31.5);
  assert.equal(portion.nutrition.sodium, 124.5);
  let raw = null;
  const storage = { async getItem() { return raw; }, async setItem(key, value) { raw = value; } };
  const api = loadStorage(storage);
  await api.saveMeal({ name: beef.name, notes: "", ...portion, source: { provider: beef.provider, code: beef.code, quantity: 150, unit: "g" } });
  assert.equal((await loadStorage(storage).getMeals())[0].source.provider, "vietnam-food-analysis");
});

test("món nhiều nguyên liệu: chia phần, giữ dữ liệu thiếu và lưu chi tiết", async () => {
  const { calculateRecipe } = loadStorage({}, "recipe-calculation.ts");
  const ingredient = (name, calories, protein, fiber) => ({ name, calories,
    nutrition: { protein, carbs: 10, fat: 2, fiber, sugars: null, sodium: 50 },
    source: { provider: "vietnam-food-analysis", code: name, quantity: 100, unit: "g" },
  });
  const ingredients = [ingredient("a", 200, 10, 3), ingredient("b", 100, 20, null)];
  const result = calculateRecipe(ingredients, 2, 1);
  assert.equal(result.calories, 150);
  assert.equal(result.nutrition.protein, 15);
  assert.equal(result.nutrition.fiber, null);
  assert.equal(result.nutrition.sodium, 50);
  assert.equal(calculateRecipe(ingredients, 2, 0.5).calories, 75);
  for (const [servings, eaten] of [[0, 1], [2, 3], [2, 0], [NaN, 1], [1, Infinity]]) {
    assert.throws(() => calculateRecipe(ingredients, servings, eaten));
  }
  assert.throws(() => calculateRecipe([], 1, 1));
  let raw = null;
  const storage = { async getItem() { return raw; }, async setItem(key, value) { raw = value; } };
  await loadStorage(storage).saveMeal({ name: "Món thử", notes: "", ...result,
    recipe: { ingredients, servings: 2, eaten: 1, referenceId: "nutricare-1" },
  });
  const restored = (await loadStorage(storage).getMeals())[0];
  assert.equal(restored.recipe.ingredients.length, 2);
  assert.equal(restored.recipe.referenceId, "nutricare-1");
  assert.equal(restored.calories, 150);
});

test("sửa lượng ăn tính lại dinh dưỡng, giữ id/ngày/nguồn và null", async () => {
  let raw = null;
  const storage = { async getItem() { return raw; }, async setItem(key, value) { raw = value; } };
  const api = loadStorage(storage);
  await api.saveMeal({ name: "Thịt bò", notes: "", calories: 118,
    nutrition: { protein: 21, carbs: null, fat: 3.8, fiber: null, sugars: null, sodium: 83 },
    source: { provider: "vietnam-food-analysis", code: "vn-beef", quantity: 100, unit: "g" },
  });
  const old = (await api.getMeals())[0];
  await api.updateMeal(old.id, { name: "Thịt bò bữa trưa", notes: "Đã sửa", amount: 150 });
  const edited = (await api.getMeals())[0];
  assert.equal(edited.calories, 177);
  assert.equal(edited.nutrition.protein, 31.5);
  assert.equal(edited.nutrition.sodium, 124.5);
  assert.equal(edited.nutrition.sugars, null);
  assert.equal(edited.createdAt, old.createdAt);
  assert.equal(edited.id, old.id);
  assert.equal(edited.source.code, old.source.code);
  assert.equal(edited.source.quantity, 150);
  await api.updateMeal(old.id, { name: old.name, notes: "", amount: 50 });
  assert.equal((await api.getMeals())[0].calories, 59);
  await assert.rejects(api.updateMeal(old.id, { name: old.name, notes: "", amount: 0 }));
  await assert.rejects(api.updateMeal("missing", { name: "Món", notes: "", amount: 50 }));
});

test("xóa mềm, khôi phục qua reload; thao tác đồng thời không mất món", async () => {
  let raw = null;
  let failWrite = false;
  const storage = { async getItem() { return raw; }, async setItem(key, value) { if (failWrite) throw new Error("Disk full"); raw = value; } };
  const api = loadStorage(storage);
  await api.saveMeal({ name: "A", calories: 100, notes: "" });
  const old = (await api.getMeals())[0];
  failWrite = true;
  await assert.rejects(api.deleteMeal(old.id));
  assert.equal((await api.getMeals()).length, 1);
  failWrite = false;
  await Promise.all([api.deleteMeal(old.id), api.saveMeal({ name: "B", calories: 50, notes: "" })]);
  assert.equal(api.totalCalories(await api.getMeals()), 50);
  const all = await loadStorage(storage).getMeals({ includeDeleted: true });
  assert.equal(all.length, 2);
  assert.ok(all.find((meal) => meal.id === old.id).deletedAt);
  await assert.rejects(api.updateMeal(old.id, { name: "A", notes: "", amount: 500 }));
  await api.restoreMeal(old.id);
  assert.equal(api.totalCalories(await loadStorage(storage).getMeals()), 150);
  assert.equal((await api.getMeals()).find((meal) => meal.id === old.id).createdAt, old.createdAt);
  await api.updateMeal(old.id, { name: "A", notes: "", amount: 200 });
  assert.equal(api.totalCalories(await api.getMeals()), 250);
});

test("sửa món ghép dựa trên nguyên liệu gốc và số phần mới", () => {
  const { applyMealEdit } = loadStorage({}, "meal-edit.ts");
  const item = { name: "Món", calories: 300, nutrition: { protein: 20, carbs: 10, fat: 5, fiber: null, sugars: null, sodium: 60 },
    source: { provider: "open-food-facts", code: "123", quantity: 100, unit: "g" } };
  const meal = { id: "recipe", createdAt: new Date().toISOString(), name: "Món ghép", notes: "", calories: 150,
    recipe: { ingredients: [item], servings: 2, eaten: 1 } };
  const edited = applyMealEdit(meal, { name: meal.name, notes: "", amount: 2, servings: 4 });
  assert.equal(edited.calories, 150);
  assert.equal(edited.nutrition.protein, 10);
  assert.equal(edited.recipe.ingredients[0].calories, 300);
  assert.equal(edited.recipe.servings, 4);
  assert.throws(() => applyMealEdit(meal, { name: meal.name, notes: "", amount: 3, servings: 2 }));
});
