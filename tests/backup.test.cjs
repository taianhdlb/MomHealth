const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

function loadFeature(entry, storage = {}, modules = {}) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    if (filename.endsWith('.json')) return JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
    const mod = new Module(filename, module);
    cache.set(filename, mod);
    mod.filename = filename; mod.paths = Module._nodeModulePaths(path.dirname(filename));
    const original = mod.require.bind(mod);
    mod.require = name => Object.hasOwn(modules, name) ? modules[name] : name === '@react-native-async-storage/async-storage' ? storage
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

const profile = { name: 'Mẹ', calorieTarget: 1800, sodiumLimit: null, priority: 'balanced', careNote: '' };
const meal = { id: 'meal-1', createdAt: '2026-12-01T08:00:00.000Z', name: 'Cơm', calories: 100, notes: '' };
const record = { id: 'health-1', createdAt: meal.createdAt, entry: { kind: 'pressure', systolic: 120, diastolic: 80, notes: '' } };
const backup = { app: 'MomHealth', version: 1, exportedAt: meal.createdAt, meals: [meal], health: [record], profile };

test('backup round trip, secrets excluded, repeat restore is idempotent and local edits win', async () => {
  const store = memory();
  store.values.set('momhealth.health.connection.v1', 'SECRET');
  const api = loadFeature('backup/backup.ts', store);
  assert.deepEqual(await api.restoreBackup(backup), { meals: 1, health: 1, profile: true });
  const exported = api.serializeBackup(await api.createBackup());
  assert.equal(exported.includes('SECRET'), false);
  assert.equal(api.parseBackup(exported).meals[0].calories, 100);
  store.values.set('momhealth.meals.v1', JSON.stringify([{ ...meal, calories: 250, deletedAt: meal.createdAt }]));
  const again = await api.restoreBackup(backup);
  assert.deepEqual(again, { meals: 0, health: 0, profile: false });
  assert.equal((await api.createBackup()).meals[0].calories, 250);
  assert.ok((await api.createBackup()).meals[0].deletedAt);
  assert.equal(store.values.get('momhealth.health.connection.v1'), 'SECRET');
});

test('invalid version, duplicate IDs and corrupt local stores cannot initiate restore', async () => {
  const store = memory();
  const api = loadFeature('backup/backup.ts', store);
  for (const value of [{ ...backup, version: 2 }, { ...backup, meals: [meal, meal] }, { ...backup, health: [{ ...record, entry: { kind: 'pressure', systolic: 0 } }] }]) {
    await assert.rejects(api.restoreBackup(value));
    assert.equal(store.values.size, 0);
  }
  store.values.set('momhealth.health.v1', 'broken');
  await assert.rejects(api.restoreBackup(backup));
  assert.equal(store.values.has('momhealth.meals.v1'), false);
  assert.throws(() => api.parseBackup(' '.repeat(api.MAX_BACKUP_BYTES + 1)));
});

test('partial write failure can resume without duplicating meals', async () => {
  const store = memory();
  const original = store.setItem;
  let fail = true;
  store.setItem = async (key, value) => { if (key === 'momhealth.health.v1' && fail) throw new Error('Disk full'); await original(key, value); };
  const api = loadFeature('backup/backup.ts', store);
  await assert.rejects(api.restoreBackup(backup));
  assert.equal(JSON.parse(store.values.get('momhealth.meals.v1')).length, 1);
  fail = false;
  assert.deepEqual(await api.restoreBackup(backup), { meals: 0, health: 1, profile: true });
});

test('repeat meal uses a fresh ID/time, retains nutrition/source and rejects deleted meal', async () => {
  const store = memory();
  store.values.set('momhealth.meals.v1', JSON.stringify([meal]));
  const api = loadFeature('meals/meal-storage.ts', store);
  await api.repeatMeal(meal.id);
  const all = await api.getMeals();
  assert.equal(all.length, 2);
  assert.notEqual(all[1].id, meal.id);
  assert.notEqual(all[1].createdAt, meal.createdAt);
  assert.equal(all[1].calories, meal.calories);
  await api.deleteMeal(meal.id);
  await assert.rejects(api.repeatMeal(meal.id));
});

test('native sharing retains receiver files, uses separate exports and cleans only old owned files', async () => {
  const files = new Map();
  class Directory {
    constructor(base, name) { this.uri = `${base.uri}/${name}`; }
    create() {}
    list() { return [...files.values()].filter(file => file.uri.startsWith(`${this.uri}/`)); }
  }
  class File {
    constructor(base, name) { this.name = name; this.uri = `${base.uri}/${name}`; }
    write(text) { this.textValue = text; files.set(this.uri, this); }
    delete() { files.delete(this.uri); }
    get exists() { return files.has(this.uri); }
  }
  const cache = { uri: 'file:///cache' };
  const directory = new Directory(cache, 'momhealth-exports');
  const old = new File(directory, `${Date.now() - 8 * 86400000}-abc-MomHealth-2026-01-01.json`);
  old.write('old');
  const unrelated = new File(directory, 'another-feature.json'); unrelated.write('keep');
  const shared = [];
  const api = loadFeature('backup/backup-file.ts', memory(), {
    'expo-file-system': { Directory, File, Paths: { cache } },
    'expo-document-picker': {},
    'expo-sharing': { isAvailableAsync: async () => true, shareAsync: async uri => { shared.push(uri); } },
  });
  await api.exportBackupFile('first', 'MomHealth-2026-12-02.json');
  await api.exportBackupFile('second', 'MomHealth-2026-12-02.json');
  assert.notEqual(shared[0], shared[1]);
  assert.equal(files.get(shared[0]).textValue, 'first');
  assert.equal(files.get(shared[1]).textValue, 'second');
  assert.equal(old.exists, false);
  assert.equal(unrelated.exists, true);
});

