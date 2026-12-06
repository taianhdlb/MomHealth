const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

function load(file, storage = {}) {
  const filename = path.resolve(__dirname, '../src/features/health', file);
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  mod.require = name => name === '@react-native-async-storage/async-storage' ? storage
    : name.startsWith('./') ? load(`${name.slice(2)}.ts`, storage) : original(name);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, filename);
  return mod.exports;
}
const pressure = { kind: 'pressure', systolic: 120, diastolic: 80, notes: '' };
const glucose = { kind: 'glucose', value: 6.2, unit: 'mmol/L', context: 'other', notes: '' };

test('biểu mẫu nhận dấu phẩy/chấm, giữ đơn vị và nhịp tim tùy chọn', () => {
  const { pressureForm, glucoseForm } = load('health-form-schema.ts');
  for (const value of ['6,2', '6.2']) assert.equal(glucoseForm.parse({ ...glucose, value }).value, 6.2);
  assert.equal(glucoseForm.parse({ ...glucose, value: '112', unit: 'mg/dL' }).unit, 'mg/dL');
  const input = { systolic: '120', diastolic: '80', pulse: '', notes: '' };
  assert.equal(pressureForm.parse(input).pulse, '');
  for (const patch of [{ pulse: '0' }, { systolic: '80' }, { diastolic: '130' }, { systolic: '120.5' }])
    assert.equal(pressureForm.safeParse({ ...input, ...patch }).success, false);
  for (const value of ['', '0', '-2', 'Infinity', '6,2.3'])
    assert.equal(glucoseForm.safeParse({ ...glucose, value }).success, false);
});

test('bản mới nhất tách theo loại, bỏ bản đã xóa và giữ nguyên đơn vị', () => {
  const { latestHealth, healthValue } = load('health-schema.ts');
  const record = (id, day, entry) => ({ id, createdAt: `2026-09-${day}T10:00:00.000Z`, entry });
  const records = [record('old', '08', pressure), record('sugar', '10', glucose),
    { ...record('deleted', '11', pressure), deletedAt: '2026-09-11T11:00:00.000Z' }];
  assert.equal(latestHealth(records, 'pressure').id, 'old');
  assert.equal(latestHealth(records, 'glucose').id, 'sugar');
  assert.equal(latestHealth([], 'pressure'), undefined);
  assert.match(healthValue({ ...glucose, unit: 'mg/dL', value: 112 }), /112 mg\/dL/);
});

test('lưu đồng thời, đọc lại, xóa/khôi phục và phục hồi sau lỗi ghi', async () => {
  let raw = null, fail = false;
  const storage = { async getItem() { return raw; }, async setItem(key, value) {
    assert.equal(key, 'momhealth.health.v1');
    if (fail) throw new Error('Disk full');
    raw = value;
  } };
  const api = load('health-storage.ts', storage);
  assert.deepEqual(await api.getHealthRecords(), []);
  await Promise.all([api.saveHealth(pressure), api.saveHealth(glucose)]);
  const records = await load('health-storage.ts', storage).getHealthRecords();
  assert.equal(records.length, 2);
  assert.equal(records[0].entry.pulse, undefined);
  assert.equal(records[1].entry.value, 6.2);
  await api.setHealthDeleted(records[0].id, true);
  assert.ok((await api.getHealthRecords())[0].deletedAt);
  await api.setHealthDeleted(records[0].id, false);
  assert.deepEqual((await load('health-storage.ts', storage).getHealthRecords())[0], records[0]);
  fail = true;
  await assert.rejects(api.saveHealth(pressure));
  fail = false;
  await api.saveHealth(pressure);
  assert.equal((await api.getHealthRecords()).length, 3);
  await assert.rejects(api.setHealthDeleted('missing', true));
});

test('dữ liệu hỏng không bị ghi đè; từ chối chỉ số và đơn vị sai', async () => {
  for (const raw of ['broken', '[{}]']) {
    let writes = 0;
    const api = load('health-storage.ts', { async getItem() { return raw; }, async setItem() { writes++; } });
    await assert.rejects(api.saveHealth(pressure));
    assert.equal(writes, 0);
  }
  const { healthEntrySchema } = load('health-schema.ts');
  for (const entry of [{ ...pressure, systolic: 70 }, { ...glucose, value: NaN }, { ...glucose, unit: 'g' }])
    assert.equal(healthEntrySchema.safeParse(entry).success, false);
});
