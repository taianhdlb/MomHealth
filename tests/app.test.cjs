const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

function loadFeature(entry, storage = {}) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    if (filename.endsWith('.json')) return JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
    const mod = new Module(filename, module);
    cache.set(filename, mod);
    mod.filename = filename; mod.paths = Module._nodeModulePaths(path.dirname(filename));
    const original = mod.require.bind(mod);
    mod.require = name => name === '@react-native-async-storage/async-storage' ? storage
      : name.startsWith('.') ? load(path.resolve(path.dirname(filename), name.endsWith('.json') ? name : `${name}.ts`)) : original(name);
    mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
    } }).outputText, filename);
    return mod.exports;
  }
  return load(path.resolve(__dirname, '../src/features', entry));
}
function memory() {
  const values = new Map();
  return { values, async getItem(key) { return values.get(key) ?? null; }, async setItem(key, value) { values.set(key, value); } };
}
const source = name => fs.readFileSync(path.resolve(__dirname, '../data/sources', name), 'utf8');
const snapshot = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/features/meals/data', name), 'utf8').replace(/^\uFEFF/, ''));

test('hồ sơ không có mục tiêu mẫu; lưu/đọc lại và từ chối số sai', async () => {
  const store = memory();
  const api = loadFeature('profile/profile-storage.ts', store);
  assert.equal((await api.getProfile()).calorieTarget, null);
  const input = { name: ' Mẹ ', calorieTarget: '1800', sodiumLimit: '1500,5', priority: 'salt', careNote: '' };
  const profile = api.profileFormSchema.parse(input);
  await api.saveProfile(profile);
  assert.deepEqual(await loadFeature('profile/profile-storage.ts', store).getProfile(), { ...profile, name: 'Mẹ' });
  assert.equal(api.profileFormSchema.parse({ ...input, calorieTarget: '' }).calorieTarget, null);
  for (const value of ['0', '-1', 'NaN', 'Infinity', '10001']) assert.equal(api.profileFormSchema.safeParse({ ...input, calorieTarget: value }).success, false);
  store.values.set('momhealth.profile.v1', 'broken');
  await assert.rejects(api.saveProfile(profile));
  assert.equal(store.values.get('momhealth.profile.v1'), 'broken');
});

test('báo cáo qua ranh giới tháng, ngày trống khác 0, bỏ bản xóa và loại ngày ngoài khoảng', () => {
  const { summarizeDays, recordedAverage, dateKey } = loadFeature('insights/daily-summary.ts');
  const meal = (day, calories, extra = {}) => ({ id: String(day), createdAt: new Date(2026, 8, day, 23, 59).toISOString(), name: 'A', calories, notes: '', ...extra });
  const now = new Date(2026, 8, 2, 12);
  const days = summarizeDays([meal(2, 100), meal(1, 0), meal(0, 300), meal(2, 900, { deletedAt: now.toISOString() }), meal(3, 500)], [], 3, now);
  assert.deepEqual(days.map(day => day.key), ['2026-09-02', '2026-09-01', '2026-08-31']);
  assert.deepEqual(days.map(day => day.calories), [100, 0, 300]);
  assert.equal(recordedAverage(days), 133.33);
  const empty = summarizeDays([], [], 7, now);
  assert.ok(empty.every(day => day.calories === null));
  assert.equal(recordedAverage(empty), null);
  assert.equal(dateKey(now), '2026-09-02');
  assert.throws(() => summarizeDays([], [], 0));
});

test('nhận xét natri thiếu không khẳng định dưới giới hạn; đủ phần đã biết vẫn cảnh báo vượt', () => {
  const { mealInsights } = loadFeature('insights/daily-summary.ts');
  const profile = { calorieTarget: 1800, sodiumLimit: 1500, priority: 'salt', name: '', careNote: '' };
  const meal = { id: '1', name: 'A', createdAt: new Date().toISOString(), calories: 200, notes: '', nutrition: { protein: 0, carbs: 10, fat: 1, fiber: null, sugars: null, sodium: 100 } };
  const manual = { ...meal, id: '2', nutrition: undefined };
  assert.match(mealInsights([meal, manual], profile).join(' '), /chưa thể kết luận ở dưới giới hạn/);
  assert.match(mealInsights([{ ...meal, nutrition: { ...meal.nutrition, sodium: 1600 } }, manual], profile).join(' '), /đã chạm hoặc vượt/);
  assert.match(mealInsights([], profile)[0], /Chưa ghi/);
  assert.match(mealInsights([meal], { ...profile, calorieTarget: null }).join(' '), /Chưa đặt mục tiêu/);
});

test('parser tải trực tiếp khớp toàn bộ 162 thực phẩm và 2345 công thức đã kiểm tra', () => {
  const { parseCatalogue } = loadFeature('meals/catalogue-parser.ts');
  const result = parseCatalogue(source('vietnam-food.csv'), source('nutricare.csv'));
  assert.deepEqual(result.foods, snapshot('vietnam-foods.json'));
  assert.deepEqual(result.recipes, snapshot('nutricare-recipes.json'));
  assert.equal(result.foods.find(food => food.name === 'Muối').nutritionPer100.sodium, 39000);
  assert.throws(() => parseCatalogue('name,calories\nA,10', source('nutricare.csv')));
});

test('tải nguồn nguyên tử: lỗi một nguồn giữ bản cũ, thành công đọc được khi offline', async () => {
  const store = memory();
  const api = loadFeature('meals/catalogue-storage.ts', store);
  assert.equal((await api.getCatalogue()).fetchedAt, null);
  const original = global.fetch;
  let fail = false, calls = 0;
  try {
    global.fetch = async url => { calls++; return { ok: !fail, text: async () => source(url.includes('technoob') ? 'nutricare.csv' : 'vietnam-food.csv') }; };
    await Promise.all([api.refreshCatalogue(), api.refreshCatalogue()]);
    assert.equal(calls, 2);
    const saved = store.values.get('momhealth.catalogue.v1');
    fail = true;
    await assert.rejects(api.refreshCatalogue());
    assert.equal(store.values.get('momhealth.catalogue.v1'), saved);
    const restored = await loadFeature('meals/catalogue-storage.ts', store).getCatalogue();
    assert.equal(restored.foods.length, 162);
    assert.ok(restored.fetchedAt);
    store.values.set('momhealth.catalogue.v1', 'broken');
    const fallback = await api.getCatalogue();
    assert.equal(fallback.foods.length, 162);
    assert.match(fallback.warning, /có sẵn/);
  } finally { global.fetch = original; }
});
