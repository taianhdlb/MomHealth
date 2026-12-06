const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

// Provider JSON is mocked; these tests do not validate a live account or device.
// Cache compiled modules exactly as app.test.cjs does, so sync and storage share state.
function loadHealth(entry, storage = memory(), native = nativeStubs()) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const mod = new Module(filename, module);
    cache.set(filename, mod);
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    const original = mod.require.bind(mod);
    mod.require = name => name === '@react-native-async-storage/async-storage' ? storage
      : name === 'react-native' ? native.reactNative
      : name === 'expo-secure-store' ? native.secureStore
      : name.startsWith('.') ? load(path.resolve(path.dirname(filename), `${name}.ts`)) : original(name);
    mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText, filename);
    return mod.exports;
  }
  return load(path.resolve(__dirname, '../src/features/health', entry));
}
function memory() {
  const values = new Map();
  const writes = [];
  return { values, writes,
    async getItem(key) { return values.get(key) ?? null; },
    async setItem(key, value) { writes.push({ key, value }); values.set(key, value); },
  };
}
function nativeStubs(os = 'ios') {
  const values = new Map();
  const calls = [];
  const listeners = new Set();
  const AppState = {
    currentState: 'active',
    addEventListener(event, callback) {
      assert.equal(event, 'change');
      listeners.add(callback);
      return { remove() { listeners.delete(callback); } };
    },
  };
  return {
    values, calls, listeners,
    reactNative: { AppState, Platform: { OS: os } },
    secureStore: {
      async getItemAsync(key) { calls.push(['get', key]); return values.get(key) ?? null; },
      async setItemAsync(key, value) { calls.push(['set', key]); values.set(key, value); },
      async deleteItemAsync(key) { calls.push(['delete', key]); values.delete(key); },
    },
    emit(value) { AppState.currentState = value; for (const listener of listeners) listener(value); },
  };
}
const HEALTH_KEY = 'momhealth.health.v1';
const CONNECTION_KEY = 'momhealth.health.connection.v1';
const NOW = new Date(2026, 9, 15, 12);
const MEASURED_AT = new Date(2026, 9, 14, 10).toISOString();
const fhir = (patch = {}) => ({ provider: 'fhir', account: 'Mom', endpoint: 'https://records.example.test/fhir/r4',
  patientId: 'mom-01', token: 'private-test-token', autoSync: false, consent: true, ...patch });
const google = (patch = {}) => ({ ...fhir(), provider: 'google-health', endpoint: '', patientId: '', ...patch });
const loinc = code => ({ coding: [{ system: 'http://loinc.org', code }] });
const observation = (patch = {}) => ({ resourceType: 'Observation', id: 'weight-1', status: 'final',
  code: loinc('29463-7'), subject: { reference: 'Patient/mom-01' }, effectiveDateTime: MEASURED_AT,
  valueQuantity: { value: 62000, code: 'g', system: 'http://unitsofmeasure.org' }, ...patch });
const bundle = (resources = [], next) => ({ resourceType: 'Bundle', type: 'searchset',
  entry: resources.map(resource => ({ resource })), ...(next ? { link: [{ relation: 'next', url: next }] } : {}) });
const reply = (value, status = 200) => ({ ok: status >= 200 && status < 300, status, async json() { return value; } });
const civil = day => ({ date: { year: 2026, month: 10, day }, time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } });
const rollup = (day, countSum) => ({ civilStartTime: civil(day), civilEndTime: civil(day + 1), steps: { countSum } });
function googleType(url) { return new URL(url).pathname.split('/dataTypes/')[1].split('/')[0]; }
function mockGoogle(t, handler) {
  return t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(new URL(url).origin, 'https://health.googleapis.com');
    assert.match(new URL(url).pathname, /^\/v4\/users\/me\/dataTypes\//);
    assert.equal(options.headers.Authorization, 'Bearer private-test-token');
    assert.equal(options.redirect, 'error');
    const type = googleType(url);
    const result = await handler(type, new URL(url), options);
    return result ?? reply(type === 'steps' ? { rollupDataPoints: [] } : { dataPoints: [] });
  });
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const turn = () => new Promise(resolve => setImmediate(resolve));
function syncHarness(os = 'ios') {
  const storage = memory();
  const native = nativeStubs(os);
  const sync = loadHealth('health-sync.ts', storage, native);
  return { sync, storage, native };
}
function recentObservation(patch = {}) {
  return observation({ effectiveDateTime: new Date(Date.now() - 3600000).toISOString(), ...patch });
}

// Schema and connection compatibility.
test('all seven metrics round-trip; legacy manual pressure/glucose records need no source metadata', () => {
  const { healthEntrySchema, healthRecordSchema, healthLabels, latestHealth, healthSource } = loadHealth('health-schema.ts');
  const entries = [
    { kind: 'pressure', systolic: 120, diastolic: 80, notes: '' },
    { kind: 'glucose', value: 112, unit: 'mg/dL', context: 'other', notes: '' },
    { kind: 'heart', value: 65, resting: true, notes: '' },
    { kind: 'weight', value: 62.5, notes: '' },
    { kind: 'oxygen', value: 98, notes: '' },
    { kind: 'steps', value: 0, notes: '' },
    { kind: 'sleep', value: 0, notes: '' },
  ];
  assert.equal(Object.keys(healthLabels).length, 7);
  for (const entry of entries) {
    assert.deepEqual(healthEntrySchema.parse(entry), entry);
    const record = { id: entry.kind, createdAt: MEASURED_AT, entry };
    assert.deepEqual(healthRecordSchema.parse(JSON.parse(JSON.stringify(record))), record);
    assert.equal(healthSource(record), 'Nhập thủ công');
    assert.equal(latestHealth([record], entry.kind).id, entry.kind);
    assert.equal(latestHealth([{ ...record, deletedAt: NOW.toISOString() }], entry.kind), undefined);
  }
  for (const entry of [
    { ...entries[0], systolic: 80 }, { ...entries[0], pulse: 0 },
    { ...entries[1], unit: 'g' }, { ...entries[1], context: 'unknown' },
    { ...entries[2], value: Infinity }, { ...entries[3], value: -1 },
    { ...entries[4], value: 101 }, { ...entries[5], value: 1.5 }, { ...entries[6], value: 1441 },
  ]) assert.equal(healthEntrySchema.safeParse(entry).success, false, JSON.stringify(entry));
});

test('FHIR connection validation accepts safe HTTPS and rejects credentials, queries, fragments and unsafe patient IDs', () => {
  const { connectionSchema, accountKey } = loadHealth('connection-schema.ts');
  assert.equal(connectionSchema.parse(fhir({ account: ' Mom ' })).account, 'Mom');
  assert.equal(accountKey(fhir({ endpoint: `${fhir().endpoint}///` })), accountKey(fhir()));
  for (const endpoint of ['http://records.example.test/fhir', 'ftp://records.example.test/fhir',
    'https://user:password@records.example.test/fhir', 'https://user@records.example.test/fhir',
    'https://records.example.test/fhir?patient=another', 'https://records.example.test/fhir#secret', 'not-a-url']) {
    assert.equal(connectionSchema.safeParse(fhir({ endpoint })).success, false, endpoint);
  }
  for (const patientId of ['', '../mom', 'mom/1', 'mom?x=1', 'mom&patient=other', 'mẹ', 'a'.repeat(65)]) {
    assert.equal(connectionSchema.safeParse(fhir({ patientId })).success, false, patientId);
  }
  for (const patientId of ['A-1.2', 'a'.repeat(64)]) assert.equal(connectionSchema.safeParse(fhir({ patientId })).success, true);
  for (const patch of [{ consent: false }, { consent: undefined }, { token: '' }, { token: 'a b' }, { token: 'a\nb' }]) {
    assert.equal(connectionSchema.safeParse(fhir(patch)).success, false);
  }
  assert.equal(connectionSchema.safeParse(google()).success, true);
});

// FHIR fixtures intentionally use coding systems and effective measurement timestamps.
test('FHIR requires exact LOINC system, supported final status, matching patient and actual effective timestamp', () => {
  const { parseFhirObservation } = loadHealth('health-api.ts');
  const record = parseFhirObservation(observation(), fhir(), NOW);
  assert.equal(record.entry.value, 62);
  assert.equal(record.createdAt, MEASURED_AT);
  assert.equal(record.source.syncedAt, NOW.toISOString());
  assert.equal(record.source.externalId, 'weight-1');
  assert.equal(record.source.accountKey, 'fhir:https://records.example.test/fhir/r4:Patient/mom-01');
  assert.equal(parseFhirObservation(observation(), fhir(), new Date(NOW.getTime() + 1000)).id, record.id);
  for (const code of [
    { coding: [{ code: '29463-7' }] },
    { coding: [{ system: 'https://loinc.org', code: '29463-7' }] },
    { coding: [{ system: 'http://snomed.info/sct', code: '29463-7' }] },
    { coding: [{ system: 'http://loinc.org', code: 'unsupported' }] },
  ]) assert.equal(parseFhirObservation(observation({ code }), fhir(), NOW), null);
  for (const status of ['preliminary', 'cancelled', 'entered-in-error']) {
    assert.equal(parseFhirObservation(observation({ status }), fhir(), NOW), null);
  }
  for (const status of ['final', 'amended', 'corrected']) assert.ok(parseFhirObservation(observation({ status }), fhir(), NOW));
  for (const reference of ['Patient/other', 'mom-01', 'Patient/mom-01/_history/1',
    'https://evil.example.test/fhir/r4/Patient/mom-01']) {
    assert.equal(parseFhirObservation(observation({ subject: { reference } }), fhir(), NOW), null);
  }
  assert.ok(parseFhirObservation(observation({ subject: { reference: `${fhir().endpoint}/Patient/mom-01` } }), fhir(), NOW));
  assert.equal(parseFhirObservation(observation({ effectiveDateTime: undefined, issued: MEASURED_AT }), fhir(), NOW), null);
  assert.equal(parseFhirObservation(observation({ effectiveDateTime: '2026-10-14' }), fhir(), NOW), null);
  const period = parseFhirObservation(observation({ effectiveDateTime: undefined,
    effectivePeriod: { start: '2026-10-14T08:00:00+07:00', end: '2026-10-14T09:00:00+07:00' } }), fhir(), NOW);
  assert.equal(period.createdAt, '2026-10-14T02:00:00.000Z');
  assert.equal(period.periodStart, '2026-10-14T01:00:00.000Z');
});

test('FHIR quantity units are preserved or explicitly converted; glucose context is never invented', () => {
  const { parseFhirObservation } = loadHealth('health-api.ts');
  const cases = [
    ['29463-7', 62000, 'g', 'weight', 62], ['29463-7', 62, 'kg', 'weight', 62],
    ['29463-7', 140, '[lb_av]', 'weight', 140 * 0.45359237],
    ['8867-4', 72, '/min', 'heart', 72], ['8867-4', 72, '{beats}/min', 'heart', 72],
    ['59408-5', 98, '%', 'oxygen', 98], ['2708-6', 97, '%', 'oxygen', 97],
    ['2339-0', 112, 'mg/dL', 'glucose', 112], ['2345-7', 6.2, 'mmol/L', 'glucose', 6.2],
    ['15074-8', 5.4, 'mmol/L', 'glucose', 5.4],
  ];
  for (const [code, value, unit, kind, expected] of cases) {
    const record = parseFhirObservation(observation({ code: loinc(code), valueQuantity: { value, code: unit },
      // The parser must not infer fasting/after-meal from an arbitrary provider note.
      note: [{ text: 'fasting after meal' }] }), fhir(), NOW);
    assert.ok(record, `${code} ${unit}`);
    assert.equal(record.entry.kind, kind);
    assert.equal(record.entry.value, expected);
    if (kind === 'glucose') { assert.equal(record.entry.unit, unit); assert.equal(record.entry.context, 'other'); }
    if (kind === 'heart') assert.equal(record.entry.resting, false);
  }
  assert.equal(parseFhirObservation(observation({ valueQuantity: { value: 62, unit: 'kg' } }), fhir(), NOW).entry.value, 62);
  for (const [code, quantity] of [
    ['29463-7', { value: 62 }], ['29463-7', { value: 62, code: 'lb' }],
    ['8867-4', { value: 72, code: 'Hz' }], ['59408-5', { value: 0.98, code: '1' }],
    ['2339-0', { value: 112, code: 'g/L' }], ['29463-7', { value: -1, code: 'kg' }],
    ['29463-7', { value: NaN, code: 'kg' }],
  ]) assert.equal(parseFhirObservation(observation({ code: loinc(code), valueQuantity: quantity }), fhir(), NOW), null);
});

test('FHIR blood pressure requires both LOINC components with explicit mmHg units', () => {
  const { parseFhirObservation } = loadHealth('health-api.ts');
  const components = [
    { code: loinc('8480-6'), valueQuantity: { value: 120, code: 'mm[Hg]' } },
    { code: loinc('8462-4'), valueQuantity: { value: 80, unit: 'mmHg' } },
  ];
  const bp = observation({ code: loinc('85354-9'), valueQuantity: undefined, component: components });
  assert.deepEqual(parseFhirObservation(bp, fhir(), NOW).entry, { kind: 'pressure', systolic: 120, diastolic: 80, notes: '' });
  assert.ok(parseFhirObservation({ ...bp, code: loinc('55284-4') }, fhir(), NOW));
  for (const component of [components.slice(0, 1),
    [components[0], { ...components[1], valueQuantity: { value: 80 } }],
    [{ ...components[0], valueQuantity: { value: 120, code: 'kPa' } }, components[1]],
    [components[0], { ...components[1], code: { coding: [{ code: '8462-4' }] } }],
    [{ ...components[0], valueQuantity: { value: 75, code: 'mm[Hg]' } }, components[1]],
  ]) assert.equal(parseFhirObservation({ ...bp, component }, fhir(), NOW), null);
});

test('FHIR pagination uses encoded patient/date query, same origin/base path, and filters dates/patients', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  const calls = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    const parsed = new URL(url);
    calls.push(parsed);
    assert.equal(options.headers.Authorization, 'Bearer private-test-token');
    assert.equal(options.redirect, 'error');
    assert.equal(options.signal.aborted, false);
    if (calls.length === 1) {
      assert.equal(parsed.pathname, '/fhir/r4/Observation');
      assert.equal(parsed.searchParams.get('patient'), 'mom-01');
      assert.equal(parsed.searchParams.getAll('patient').length, 1);
      assert.equal(parsed.searchParams.get('date'), `ge${new Date(2026, 8, 16).toISOString()}`);
      assert.equal(parsed.searchParams.get('_sort'), '-date');
      return reply(bundle([observation(), observation({ id: 'wrong', subject: { reference: 'Patient/other' } }),
        observation({ id: 'old', effectiveDateTime: '2025-01-01T00:00:00Z' }),
        observation({ id: 'future', effectiveDateTime: '2027-01-01T00:00:00Z' })], '?patient=mom-01&page=2'));
    }
    assert.equal(parsed.searchParams.get('page'), '2');
    return reply(bundle([observation({ id: 'second' })]));
  });
  const result = await fetchHealthData(fhir(), new AbortController().signal, NOW);
  assert.deepEqual(result.records.map(record => record.source.externalId), ['weight-1', 'second']);
  assert.equal(result.skipped, 3);
  assert.equal(calls.length, 2);
});

test('FHIR blocks external origin, sibling base path, embedded credentials, fragments and pagination loops', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  for (const next of ['https://evil.example.test/fhir/r4/Observation',
    'https://records.example.test/fhir/r4-evil/Observation', '/admin/Observation',
    'https://user:password@records.example.test/fhir/r4/Observation',
    '/fhir/r4/Observation#fragment']) {
    let calls = 0;
    const mock = t.mock.method(global, 'fetch', async () => { calls++; return reply(bundle([observation()], next)); });
    await assert.rejects(fetchHealthData(fhir(), new AbortController().signal, NOW), /phân trang/);
    assert.equal(calls, 1, `Must not send a bearer token to ${next}`);
    mock.mock.restore();
  }
  let calls = 0;
  t.mock.method(global, 'fetch', async url => { calls++; return reply(bundle([], String(url))); });
  await assert.rejects(fetchHealthData(fhir(), new AbortController().signal, NOW), /vòng lặp/);
  assert.equal(calls, 1);
});

test('FHIR HTTP/network/invalid JSON/invalid bundle/abort failures reject instead of returning a successful empty import', async t => {
  const { fetchHealthData, HealthApiError } = loadHealth('health-api.ts');
  for (const status of [401, 403, 429, 500]) {
    const mock = t.mock.method(global, 'fetch', async () => reply({}, status));
    await assert.rejects(fetchHealthData(fhir(), new AbortController().signal, NOW), error => error instanceof HealthApiError && error.status === status);
    mock.mock.restore();
  }
  for (const response of [reply({ resourceType: 'Bundle', type: 'collection' }), reply({}),
    { ok: true, status: 200, async json() { throw new SyntaxError('malformed JSON'); } }]) {
    const mock = t.mock.method(global, 'fetch', async () => response);
    await assert.rejects(fetchHealthData(fhir(), new AbortController().signal, NOW), HealthApiError);
    mock.mock.restore();
  }
  let mock = t.mock.method(global, 'fetch', async () => { throw new TypeError('offline'); });
  await assert.rejects(fetchHealthData(fhir(), new AbortController().signal, NOW), /Không kết nối/);
  mock.mock.restore();
  const abort = new AbortController();
  mock = t.mock.method(global, 'fetch', async () => { abort.abort(); throw new Error('aborted'); });
  await assert.rejects(fetchHealthData(fhir(), abort.signal, NOW), /quá thời gian|hủy/);
});

// Google Health v4 camelCase JSON and int64 string fixtures (not legacy Fitbit/Fit payloads).
test('Google v4 dailyRollUp posts civil date range and imports reconciled countSum strings including zero', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  mockGoogle(t, (type, url, options) => {
    if (type !== 'steps') return;
    assert.ok(url.pathname.endsWith('/steps/dataPoints:dailyRollUp'));
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['Content-Type'], 'application/json');
    const body = JSON.parse(options.body);
    assert.deepEqual(body.range, { start: { date: { year: 2026, month: 9, day: 16 } }, end: { date: { year: 2026, month: 10, day: 16 } } });
    assert.equal(body.windowSizeDays, 1);
    assert.equal(body.pageSize, 100);
    return reply({ rollupDataPoints: [rollup(13, '0'), rollup(14, '3456'),
      { civilStartTime: civil(14), civilEndTime: civil(15) }, rollup(12, '-1'), rollup(11, '3.5')] });
  });
  const result = await fetchHealthData(google(), new AbortController().signal, NOW);
  assert.deepEqual(result.records.map(record => record.entry.value), [0, 3456]);
  assert.equal(result.skipped, 2);
  assert.equal(result.records[0].source.externalId, 'steps:2026-10-13');
  assert.equal(result.records[0].source.dateOnly, true);
  assert.equal(result.records[0].source.civilDate, '2026-10-13');
  assert.equal(result.records[0].createdAt, new Date(2026, 9, 13).toISOString());
  assert.equal(result.records[0].periodStart, result.records[0].createdAt);
});

test('Google daily resting heart rate date, weightGrams and sleep summary minutesAsleep use actual measurements', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  mockGoogle(t, type => {
    if (type === 'daily-resting-heart-rate') return reply({ dataPoints: [
      { name: 'users/me/dataTypes/daily-resting-heart-rate/dataPoints/r1', dailyRestingHeartRate: { date: civil(14).date, beatsPerMinute: '64' } },
      { name: 'bad-day', dailyRestingHeartRate: { date: { year: 2026, month: 2, day: 30 }, beatsPerMinute: 64 } },
    ] });
    if (type === 'weight') return reply({ dataPoints: [
      { name: 'users/me/dataTypes/weight/dataPoints/w1', weight: { sampleTime: { physicalTime: '2026-10-14T09:00:00+07:00' }, weightGrams: 62500 } },
      { name: 'legacy-fitbit-weight', weight: 62.5, date: '2026-10-14' },
    ] });
    if (type === 'sleep') return reply({ dataPoints: [
      { name: 'users/me/dataTypes/sleep/dataPoints/s1', sleep: { interval: { startTime: '2026-10-13T22:00:00+07:00', endTime: '2026-10-14T07:00:00+07:00' }, summary: { minutesAsleep: '420' } } },
      { name: 'awake-session', sleep: { interval: { startTime: '2026-10-14T08:00:00Z', endTime: '2026-10-14T08:10:00Z' }, summary: { minutesAsleep: '0' } } },
    ] });
  });
  const result = await fetchHealthData(google(), new AbortController().signal, NOW);
  const heart = result.records.find(record => record.entry.kind === 'heart');
  const weight = result.records.find(record => record.entry.kind === 'weight');
  const sleeps = result.records.filter(record => record.entry.kind === 'sleep');
  assert.deepEqual(heart.entry, { kind: 'heart', value: 64, resting: true, notes: '' });
  assert.equal(heart.createdAt, new Date(2026, 9, 14).toISOString());
  assert.equal(heart.source.dateOnly, true);
  assert.equal(heart.source.civilDate, '2026-10-14');
  assert.equal(weight.entry.value, 62.5);
  assert.equal(weight.createdAt, '2026-10-14T02:00:00.000Z');
  assert.equal(sleeps[0].entry.value, 420); // Not the nine-hour interval length.
  assert.equal(sleeps[0].periodStart, '2026-10-13T15:00:00.000Z');
  assert.equal(sleeps[0].createdAt, '2026-10-14T00:00:00.000Z');
  assert.equal(sleeps[1].entry.value, 0);
  assert.equal(result.skipped, 2);
});

test('Google list pagination preserves filters and encodes opaque page tokens', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  let pages = 0;
  const token = 'page+/=?&secret';
  mockGoogle(t, (type, url, options) => {
    if (type === 'daily-resting-heart-rate') {
      assert.equal(url.searchParams.get('filter'), 'dailyRestingHeartRate.date >= "2026-09-16"');
    }
    if (type === 'sleep') assert.equal(url.searchParams.get('pageSize'), '25');
    if (type !== 'weight') return;
    pages++;
    assert.equal(options.method, 'GET');
    assert.equal(url.searchParams.get('filter'), `weight.sample_time.physical_time >= "${new Date(2026, 8, 16).toISOString()}"`);
    assert.equal(url.searchParams.get('pageSize'), '100');
    assert.equal(url.searchParams.get('secret'), null);
    assert.equal(url.searchParams.get('pageToken'), pages === 1 ? null : token);
    return reply({ dataPoints: [{ name: `weight-${pages}`, weight: { sampleTime: { physicalTime: MEASURED_AT }, weightGrams: 60000 + pages * 1000 } }],
      ...(pages === 1 ? { nextPageToken: token } : {}) });
  });
  const result = await fetchHealthData(google(), new AbortController().signal, NOW);
  assert.equal(pages, 2);
  assert.deepEqual(result.records.map(record => record.entry.value), [61, 62]);
});

test('Google partial permission denial reports warnings, all denied fails, and 401/429 always stop remaining jobs', async t => {
  const { fetchHealthData, HealthApiError } = loadHealth('health-api.ts');
  let mock = mockGoogle(t, type => type === 'weight' ? reply({}, 403)
    : type === 'steps' ? reply({ rollupDataPoints: [rollup(14, '1000')] }) : undefined);
  const partial = await fetchHealthData(google(), new AbortController().signal, NOW);
  assert.equal(partial.warnings.length, 1);
  assert.match(partial.warnings[0], /Cân nặng.*quyền/);
  assert.deepEqual(partial.records.map(record => record.entry.value), [1000]);
  mock.mock.restore();
  mock = mockGoogle(t, () => reply({}, 403));
  await assert.rejects(fetchHealthData(google(), new AbortController().signal, NOW), /quyền/);
  mock.mock.restore();
  for (const status of [401, 429]) {
    const calls = [];
    mock = mockGoogle(t, type => {
      calls.push(type);
      return type === 'steps' ? reply({ rollupDataPoints: [rollup(14, '1000')] }) : reply({}, status);
    });
    await assert.rejects(fetchHealthData(google(), new AbortController().signal, NOW), error => error instanceof HealthApiError && error.status === status);
    assert.deepEqual(calls, ['steps', 'daily-resting-heart-rate']);
    mock.mock.restore();
  }
});

test('Google incomplete metric pagination is discarded while successful metrics remain with a warning', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  let pages = 0;
  mockGoogle(t, type => {
    if (type === 'steps') return reply({ rollupDataPoints: [rollup(14, '1000')] });
    if (type === 'weight') {
      pages++;
      return pages === 1 ? reply({ dataPoints: [{ name: 'weight-incomplete', weight: { sampleTime: { physicalTime: MEASURED_AT }, weightGrams: 62000 } }], nextPageToken: 'second' }) : reply({}, 503);
    }
  });
  const result = await fetchHealthData(google(), new AbortController().signal, NOW);
  assert.deepEqual(result.records.map(record => record.entry.kind), ['steps']);
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /Cân nặng/);
});

test('Google all-network failures and an aborted request never return a successful import', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  let mock = t.mock.method(global, 'fetch', async () => { throw new TypeError('offline'); });
  await assert.rejects(fetchHealthData(google(), new AbortController().signal, NOW), /Không kết nối/);
  mock.mock.restore();
  const abort = new AbortController();
  mock = mockGoogle(t, () => { abort.abort(); throw new Error('aborted'); });
  await assert.rejects(fetchHealthData(google(), abort.signal, NOW), /quá thời gian|hủy/);
  assert.equal(mock.mock.callCount(), 1);
});

test('Google daily rollups must not import dates outside the requested 30-day window', async t => {
  const { fetchHealthData } = loadHealth('health-api.ts');
  mockGoogle(t, type => type === 'steps' ? reply({ rollupDataPoints: [
    { civilStartTime: { date: { year: 2025, month: 1, day: 1 } }, civilEndTime: { date: { year: 2025, month: 1, day: 2 } }, steps: { countSum: '999' } },
    rollup(14, '10'), rollup(20, '888'),
  ] }) : undefined);
  const result = await fetchHealthData(google(), new AbortController().signal, NOW);
  assert.deepEqual(result.records.map(record => record.entry.value), [10]);
  assert.equal(result.skipped, 2);
});

// Real storage import functions, with only AsyncStorage's external persistence stubbed.
test('import is atomic and deduplicates stable IDs, updates changed measurements, and preserves manual records', async () => {
  const storage = memory();
  const api = loadHealth('health-storage.ts', storage);
  const { parseFhirObservation } = loadHealth('health-api.ts');
  const original = parseFhirObservation(observation(), fhir(), NOW);
  await api.saveHealth({ kind: 'glucose', value: 6.2, unit: 'mmol/L', context: 'fasting', notes: 'manual' });
  const manual = (await api.getHealthRecords())[0];
  assert.deepEqual(await api.importHealthRecords([original, original]), { added: 1, updated: 0 });
  const writes = storage.writes.length;
  const resynced = { ...original, source: { ...original.source, syncedAt: new Date(NOW.getTime() + 1000).toISOString() } };
  assert.deepEqual(await api.importHealthRecords([resynced]), { added: 0, updated: 0 });
  assert.equal(storage.writes.length, writes, 'A new sync timestamp alone must not write or duplicate a measurement');
  const changed = { ...resynced, entry: { ...original.entry, value: 63 }, createdAt: new Date(2026, 9, 14, 11).toISOString(), periodStart: MEASURED_AT };
  assert.deepEqual(await api.importHealthRecords([changed]), { added: 0, updated: 1 });
  const saved = await loadHealth('health-storage.ts', storage).getHealthRecords();
  assert.equal(saved.length, 2);
  assert.deepEqual(saved[0], manual);
  assert.deepEqual(saved[1], JSON.parse(JSON.stringify(changed)));
  assert.deepEqual(await api.importHealthRecords([{ ...changed, periodStart: new Date(2026, 9, 14, 9).toISOString() }]), { added: 0, updated: 1 });
});

test('import tombstones are never resurrected, even if provider measurements change', async () => {
  const storage = memory();
  const api = loadHealth('health-storage.ts', storage);
  const record = loadHealth('health-api.ts').parseFhirObservation(observation(), fhir(), NOW);
  await api.importHealthRecords([record]);
  await api.setHealthDeleted(record.id, true);
  const tombstone = (await api.getHealthRecords())[0];
  const writes = storage.writes.length;
  assert.deepEqual(await api.importHealthRecords([{ ...record, entry: { ...record.entry, value: 70 } }]), { added: 0, updated: 0 });
  assert.deepEqual((await api.getHealthRecords())[0], tombstone);
  assert.equal(storage.writes.length, writes);
});

test('invalid import, manual/source ID collisions and disk errors cannot commit half an import', async t => {
  const storage = memory();
  const api = loadHealth('health-storage.ts', storage);
  const record = loadHealth('health-api.ts').parseFhirObservation(observation(), fhir(), NOW);
  await api.saveHealth({ kind: 'weight', value: 60, notes: 'manual' });
  const manual = (await api.getHealthRecords())[0];
  const original = storage.values.get(HEALTH_KEY);
  assert.throws(() => api.importHealthRecords([record, { ...record, entry: { kind: 'weight', value: -1, notes: '' } }]));
  assert.throws(() => api.importHealthRecords([{ ...record, source: undefined }]));
  await assert.rejects(api.importHealthRecords([record, { ...record, id: manual.id }]), /trùng/);
  assert.equal(storage.values.get(HEALTH_KEY), original);
  await api.importHealthRecords([record]);
  const imported = storage.values.get(HEALTH_KEY);
  await assert.rejects(api.importHealthRecords([{ ...record, id: 'new' },
    { ...record, source: { ...record.source, externalId: 'different' } }]), /trùng/);
  assert.equal(storage.values.get(HEALTH_KEY), imported);
  const mock = t.mock.method(storage, 'setItem', async () => { throw new Error('disk full'); });
  await assert.rejects(api.importHealthRecords([{ ...record, id: 'new' }]), /disk full/);
  assert.equal(storage.values.get(HEALTH_KEY), imported);
  mock.mock.restore();
  assert.deepEqual(await api.importHealthRecords([{ ...record, id: 'new' }]), { added: 1, updated: 0 });
});

test('concurrent manual saves/imports serialize without dropping records; corrupted storage is never overwritten', async () => {
  const storage = memory();
  const api = loadHealth('health-storage.ts', storage);
  const record = loadHealth('health-api.ts').parseFhirObservation(observation(), fhir(), NOW);
  await Promise.all([api.importHealthRecords([record]), api.saveHealth({ kind: 'weight', value: 60, notes: '' }), api.importHealthRecords([record])]);
  assert.equal((await api.getHealthRecords()).length, 2);
  for (const raw of ['broken', '[{}]', '{}', 'null']) {
    const broken = memory();
    broken.values.set(HEALTH_KEY, raw);
    const invalid = loadHealth('health-storage.ts', broken);
    await assert.rejects(invalid.importHealthRecords([record]));
    assert.equal(broken.values.get(HEALTH_KEY), raw);
    assert.equal(broken.writes.length, 0);
  }
});

// Sync tests load the actual API and import pipeline, plus explicit native module stubs.
test('web connections never read/write SecureStore tokens and public sync state strips token/consent', async t => {
  const { sync, storage, native } = syncHarness('web');
  t.mock.method(global, 'fetch', async () => reply(bundle([recentObservation()])));
  await sync.connectHealth(fhir());
  assert.equal(native.calls.length, 0);
  assert.equal(native.values.size, 0);
  assert.ok(sync.getSyncState().lastSyncedAt);
  assert.equal(Object.hasOwn(sync.getSyncState().connection, 'token'), false);
  assert.equal(Object.hasOwn(sync.getSyncState().connection, 'consent'), false);
  assert.ok(!JSON.stringify(sync.getSyncState()).includes(fhir().token));
  const raw = storage.values.get(HEALTH_KEY);
  await sync.disconnectHealth();
  assert.equal(sync.getSyncState().connection, null);
  assert.equal(storage.values.get(HEALTH_KEY), raw);
  assert.equal(native.calls.length, 0);
});

test('server hydration snapshot stays stable even when client initialization finishes first', async t => {
  const { sync } = syncHarness('web');
  const initial = sync.getServerSyncState();
  t.mock.method(global, 'fetch', async () => reply(bundle()));
  await sync.connectHealth(fhir());
  assert.equal(sync.getSyncState().ready, true);
  assert.ok(sync.getSyncState().connection);
  assert.equal(sync.getServerSyncState(), initial);
  assert.equal(initial.ready, false);
  assert.equal(initial.connection, null);
  assert.equal(initial.lastSyncedAt, null);
  assert.equal(initial.revision, 0);
});

test('native tokens persist only in SecureStore; disconnect deletes token but preserves journal; subscriptions unsubscribe', async t => {
  const { sync, storage, native } = syncHarness();
  let notifications = 0;
  const unsubscribe = sync.subscribeSync(() => notifications++);
  t.mock.method(global, 'fetch', async () => reply(bundle([recentObservation()])));
  await sync.connectHealth(fhir());
  const saved = JSON.parse(native.values.get(CONNECTION_KEY));
  assert.equal(saved.connection.token, fhir().token);
  assert.equal(saved.connection.consent, true);
  assert.equal(saved.lastSyncedAt, sync.getSyncState().lastSyncedAt);
  assert.ok(notifications > 0);
  const raw = storage.values.get(HEALTH_KEY);
  assert.ok(!raw.includes(fhir().token));
  unsubscribe();
  const count = notifications;
  await sync.disconnectHealth();
  assert.equal(notifications, count);
  assert.equal(native.values.has(CONNECTION_KEY), false);
  assert.equal(storage.values.get(HEALTH_KEY), raw);
  assert.equal(sync.getSyncState().busy, false);
});

test('consent is mandatory and corrupt saved connections do not fetch or overwrite secure storage', async t => {
  const { sync, native } = syncHarness();
  const mock = t.mock.method(global, 'fetch', async () => reply(bundle()));
  await assert.rejects(sync.connectHealth(fhir({ consent: false })));
  assert.equal(native.calls.length, 0);
  assert.equal(mock.mock.callCount(), 0);
  native.values.set(CONNECTION_KEY, 'corrupt');
  await sync.initializeHealthSync();
  await sync.syncHealth('auto');
  assert.equal(sync.getSyncState().ready, true);
  assert.equal(sync.getSyncState().connection, null);
  assert.ok(sync.getSyncState().error);
  assert.equal(native.values.get(CONNECTION_KEY), 'corrupt');
  assert.equal(mock.mock.callCount(), 0);
});

test('automatic sync requires opt-in/active app, throttles attempts, and native opt-in survives reload', async t => {
  const { sync, storage, native } = syncHarness();
  let clock = Date.now();
  t.mock.method(Date, 'now', () => clock);
  const mock = t.mock.method(global, 'fetch', async () => reply(bundle()));
  await sync.connectHealth(fhir());
  await sync.syncHealth('auto');
  assert.equal(mock.mock.callCount(), 1);
  await sync.setAutomaticSync(true);
  assert.equal(JSON.parse(native.values.get(CONNECTION_KEY)).connection.autoSync, true);
  assert.equal(sync.getSyncState().connection.autoSync, true);
  clock += 16 * 60 * 1000;
  for (const state of ['background', 'inactive']) {
    native.reactNative.AppState.currentState = state;
    await sync.syncHealth('auto');
    assert.equal(mock.mock.callCount(), 1);
  }
  native.reactNative.AppState.currentState = 'active';
  await sync.syncHealth('auto');
  assert.equal(mock.mock.callCount(), 2);
  await sync.syncHealth('auto');
  assert.equal(mock.mock.callCount(), 2);
  const reloaded = loadHealth('health-sync.ts', storage, native);
  await reloaded.initializeHealthSync();
  assert.equal(reloaded.getSyncState().connection.autoSync, true);
  await sync.setAutomaticSync(false);
  clock += 16 * 60 * 1000;
  await sync.syncHealth('auto');
  assert.equal(mock.mock.callCount(), 2);
});

test('simultaneous manual/auto refreshes coalesce into one provider request and one journal import', async t => {
  const { sync, storage } = syncHarness();
  const pending = deferred();
  const started = deferred();
  let calls = 0;
  t.mock.method(global, 'fetch', async () => {
    calls++;
    if (calls === 1) return reply(bundle());
    started.resolve();
    return pending.promise;
  });
  await sync.connectHealth(fhir());
  const first = sync.syncHealth('manual');
  const second = sync.syncHealth('auto');
  assert.equal(first, second);
  await started.promise;
  assert.equal(sync.getSyncState().busy, true);
  pending.resolve(reply(bundle([recentObservation()])));
  await Promise.all([first, second]);
  assert.equal(calls, 2);
  assert.equal(storage.writes.length, 1);
  assert.equal(JSON.parse(storage.values.get(HEALTH_KEY)).length, 1);
  assert.equal(sync.getSyncState().revision, 2);
  assert.equal(sync.getSyncState().busy, false);
});

test('expired token suppresses auto sync beyond throttle; manual retry reconnects; HTTP429 is not an authentication expiry', async t => {
  const { sync } = syncHarness();
  let clock = Date.now(), status = 401;
  t.mock.method(Date, 'now', () => clock);
  const mock = t.mock.method(global, 'fetch', async () => reply(bundle(), status));
  await sync.connectHealth(fhir({ autoSync: true }));
  assert.equal(sync.getSyncState().lastSyncedAt, null);
  assert.match(sync.getSyncState().error, /Token/);
  clock += 16 * 60 * 1000;
  await sync.syncHealth('auto');
  assert.equal(mock.mock.callCount(), 1);
  status = 200;
  await sync.syncHealth('manual');
  assert.equal(mock.mock.callCount(), 2);
  assert.ok(sync.getSyncState().lastSyncedAt);
  clock += 16 * 60 * 1000;
  status = 429;
  await sync.syncHealth('auto');
  assert.equal(mock.mock.callCount(), 3);
  assert.match(sync.getSyncState().error, /giới hạn/);
  clock += 16 * 60 * 1000;
  status = 200;
  await sync.syncHealth('auto');
  assert.equal(mock.mock.callCount(), 4);
});

test('failed later FHIR page and Google HTTP401 never import earlier successful pages or mark sync success', async t => {
  for (const connection of [fhir(), google()]) {
    const { sync, storage } = syncHarness();
    let calls = 0;
    const mock = t.mock.method(global, 'fetch', async () => {
      calls++;
      if (calls === 1) return reply(connection.provider === 'fhir'
        ? bundle([recentObservation()], '?patient=mom-01&page=2')
        : { rollupDataPoints: [rollup(14, '1000')] });
      return reply({}, 401);
    });
    await sync.connectHealth(connection);
    assert.equal(calls, 2);
    assert.equal(storage.writes.length, 0);
    assert.equal(sync.getSyncState().lastSyncedAt, null);
    assert.equal(sync.getSyncState().revision, 0);
    assert.match(sync.getSyncState().error, /Token/);
    mock.mock.restore();
  }
});

test('sync timeout aborts HTTP request at 60 seconds and leaves journal/last success untouched', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { sync, storage } = syncHarness();
  const started = deferred();
  t.mock.method(global, 'fetch', (url, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('request aborted')), { once: true });
    started.resolve(options.signal);
  }));
  const connecting = sync.connectHealth(fhir());
  const signal = await started.promise;
  t.mock.timers.tick(60000);
  await connecting;
  assert.equal(signal.aborted, true);
  assert.equal(sync.getSyncState().busy, false);
  assert.match(sync.getSyncState().error, /quá thời gian|hủy/);
  assert.equal(sync.getSyncState().lastSyncedAt, null);
  assert.equal(storage.writes.length, 0);
});

test('disconnect cancels an in-flight response even if fetch ignores abort, without reintroducing tokens or measurements', async t => {
  const { sync, storage, native } = syncHarness();
  const pending = deferred();
  const started = deferred();
  let calls = 0;
  let signal;
  t.mock.method(global, 'fetch', async (url, options) => {
    calls++;
    if (calls === 1) return reply(bundle());
    signal = options.signal;
    started.resolve();
    return pending.promise;
  });
  await sync.connectHealth(fhir());
  const revision = sync.getSyncState().revision;
  const refreshing = sync.syncHealth();
  await started.promise;
  const disconnecting = sync.disconnectHealth();
  await turn();
  assert.equal(signal.aborted, true);
  pending.resolve(reply(bundle([recentObservation()])));
  await Promise.all([refreshing, disconnecting]);
  assert.equal(sync.getSyncState().connection, null);
  assert.equal(sync.getSyncState().lastSyncedAt, null);
  assert.equal(sync.getSyncState().revision, revision);
  assert.equal(storage.writes.length, 0);
  assert.equal(native.values.has(CONNECTION_KEY), false);
});

test('AppState lifecycle cancellation prevents stale imports; active resumes after throttle and cleanup removes timers/listeners', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const { sync, storage, native } = syncHarness();
  let clock = Date.now();
  t.mock.method(Date, 'now', () => clock);
  const pending = deferred();
  const started = deferred();
  let calls = 0;
  let signal;
  t.mock.method(global, 'fetch', async (url, options) => {
    calls++;
    if (calls !== 2) return reply(bundle());
    signal = options.signal;
    started.resolve();
    return pending.promise;
  });
  await sync.connectHealth(fhir({ autoSync: true }));
  const stop = sync.startHealthSyncLifecycle();
  t.after(stop);
  await turn();
  assert.equal(native.listeners.size, 1);
  clock += 16 * 60 * 1000;
  const refreshing = sync.syncHealth('auto');
  await started.promise;
  native.emit('background');
  assert.equal(signal.aborted, true);
  pending.resolve(reply(bundle([recentObservation()])));
  await refreshing;
  assert.equal(storage.writes.length, 0);
  clock += 16 * 60 * 1000;
  native.emit('active');
  await sync.syncHealth('auto');
  assert.equal(calls, 3);
  stop();
  assert.equal(native.listeners.size, 0);
  clock += 16 * 60 * 1000;
  t.mock.timers.tick(60000);
  await turn();
  assert.equal(calls, 3);
});

test('disconnect while import awaits storage must not commit measurements from the cancelled generation', async t => {
  const { sync, storage } = syncHarness();
  let block = false;
  const entered = deferred();
  const release = deferred();
  const getItem = storage.getItem.bind(storage);
  t.mock.method(storage, 'getItem', async key => {
    if (block && key === HEALTH_KEY) { entered.resolve(); await release.promise; }
    return getItem(key);
  });
  let calls = 0;
  t.mock.method(global, 'fetch', async () => reply(bundle(++calls === 1 ? [] : [recentObservation()])));
  await sync.connectHealth(fhir());
  const revision = sync.getSyncState().revision;
  block = true;
  const refreshing = sync.syncHealth();
  await entered.promise;
  const disconnecting = sync.disconnectHealth();
  await turn();
  release.resolve();
  await Promise.all([refreshing, disconnecting]);
  assert.equal(sync.getSyncState().connection, null);
  assert.equal(sync.getSyncState().revision, revision);
  assert.equal(storage.writes.length, 0, 'Cancellation during the queued storage read must not commit stale provider data');
});

test('civil-date rollups retain source calendar day even if their original midnight falls on another local day', () => {
  const { healthRecordDate, healthRecordSchema, latestHealth } = loadHealth('health-schema.ts');
  const { summarizeDays } = loadHealth('../insights/daily-summary.ts');
  const make = (id, createdAt, civilDate, kind = 'steps') => healthRecordSchema.parse({
    id, createdAt,
    entry: kind === 'steps' ? { kind, value: 2000, notes: '' } : { kind, value: 60, resting: true, notes: '' },
    source: { provider: 'google-health', accountKey: 'google-health:Mom', externalId: id, syncedAt: NOW.toISOString(), dateOnly: true, civilDate },
  });
  const records = [make('daily-1', '2026-10-13T10:00:00.000Z', '2026-10-14'), make('daily-2', '2026-10-15T10:00:00.000Z', '2026-10-14', 'heart')];
  for (const record of records) {
    const date = healthRecordDate(record);
    assert.equal(date.getFullYear(), 2026); assert.equal(date.getMonth(), 9); assert.equal(date.getDate(), 14);
  }
  const days = summarizeDays([], records, 3, new Date(2026, 9, 15, 12));
  assert.equal(days[0].measurements.length, 0);
  assert.equal(days[1].measurements.length, 2);
  assert.equal(days[2].measurements.length, 0);
  // Legacy steps preserve the original day already encoded in their stable ID.
  const legacy = make('steps:2026-10-14', '2026-10-13T10:00:00.000Z', undefined);
  assert.equal(healthRecordDate(legacy).getDate(), 14);
  assert.equal(latestHealth([records[0], make('newer-day', '2026-10-12T10:00:00.000Z', '2026-10-15')], 'steps').id, 'newer-day');
  assert.equal(healthRecordSchema.safeParse({ ...records[0], source: { ...records[0].source, civilDate: '2026-02-30' } }).success, false);
});

test('re-sync upgrades legacy daily metadata without discarding tombstones', async () => {
  const store = memory();
  const api = loadHealth('health-storage.ts', store);
  const record = { id: 'import:day', createdAt: MEASURED_AT, entry: { kind: 'heart', value: 64, resting: true, notes: '' },
    source: { provider: 'google-health', accountKey: 'google-health:Mom', externalId: 'day', syncedAt: NOW.toISOString(), dateOnly: true } };
  await api.importHealthRecords([record]);
  assert.deepEqual(await api.importHealthRecords([{ ...record, source: { ...record.source, civilDate: '2026-10-14' } }]), { added: 0, updated: 1 });
  assert.equal((await api.getHealthRecords())[0].source.civilDate, '2026-10-14');
  await api.setHealthDeleted(record.id, true);
  assert.deepEqual(await api.importHealthRecords([{ ...record, source: { ...record.source, civilDate: '2026-10-15' } }]), { added: 0, updated: 0 });
});

test('health backup merges only missing IDs, preserves local edits and tombstones, retries idempotently', async () => {
  const store = memory();
  const api = loadHealth('health-storage.ts', store);
  const manual = { id: 'manual', createdAt: MEASURED_AT, entry: { kind: 'pressure', systolic: 120, diastolic: 80, notes: 'local' } };
  const deleted = { ...manual, id: 'deleted', deletedAt: NOW.toISOString() };
  store.values.set(HEALTH_KEY, JSON.stringify([manual, deleted]));
  const incoming = [{ ...manual, entry: { ...manual.entry, notes: 'backup' } }, { ...deleted, deletedAt: undefined }, { ...manual, id: 'new' }, { ...manual, id: 'new' }];
  assert.equal(await api.mergeHealthBackup(incoming), 1);
  assert.deepEqual((await api.getHealthRecords()).slice(0, 2), [manual, deleted]);
  assert.equal(await api.mergeHealthBackup(incoming), 0);
  const before = store.values.get(HEALTH_KEY);
  await assert.rejects(async () => api.mergeHealthBackup([...incoming, { id: 'bad' }]));
  assert.equal(store.values.get(HEALTH_KEY), before);
});

test('explicit FHIR retractions require matching patient, remove existing measurements and cannot be restored as valid', async t => {
  const { fetchHealthData, parseFhirObservation } = loadHealth('health-api.ts');
  const store = memory();
  const api = loadHealth('health-storage.ts', store);
  const original = parseFhirObservation(observation(), fhir(), NOW);
  await api.importHealthRecords([original]);
  // Withdrawals may remove valueQuantity/code/effectiveDateTime; identity and exact patient remain mandatory.
  t.mock.method(global, 'fetch', async () => reply(bundle([
    { resourceType: 'Observation', id: 'weight-1', status: 'entered-in-error', subject: { reference: 'Patient/mom-01' } },
    { resourceType: 'Observation', id: 'other', status: 'cancelled', subject: { reference: 'Patient/other' } },
    { resourceType: 'Observation', id: 'missing-patient', status: 'cancelled' },
  ])));
  const response = await fetchHealthData(fhir(), new AbortController().signal, NOW);
  assert.equal(response.records.length, 0);
  assert.equal(response.retractions.length, 1);
  assert.equal(response.skipped, 2);
  assert.match(response.warnings[0], /thu hồi/);
  assert.deepEqual(await api.importHealthRecords(response.records, undefined, response.retractions), { added: 0, updated: 1 });
  const removed = (await api.getHealthRecords())[0];
  assert.equal(removed.deletedAt, NOW.toISOString());
  assert.equal(removed.retractedAt, NOW.toISOString());
  await assert.rejects(api.setHealthDeleted(removed.id, false), /thu hồi/);
  assert.deepEqual(await api.importHealthRecords([], undefined, response.retractions), { added: 0, updated: 0 });
  assert.deepEqual(await api.importHealthRecords([original]), { added: 0, updated: 0 });
});

test('retractions do not infer omitted records, preserve user tombstones, and reject identity collisions atomically', async () => {
  const { parseFhirObservation } = loadHealth('health-api.ts');
  const store = memory();
  const api = loadHealth('health-storage.ts', store);
  const first = parseFhirObservation(observation({ id: 'one' }), fhir(), NOW);
  const second = parseFhirObservation(observation({ id: 'two' }), fhir(), NOW);
  await api.importHealthRecords([first, second]);
  await api.importHealthRecords([]);
  assert.ok((await api.getHealthRecords()).every(record => !record.deletedAt));
  await api.setHealthDeleted(first.id, true);
  const deletedAt = (await api.getHealthRecords())[0].deletedAt;
  const retract = record => ({ id: record.id, accountKey: record.source.accountKey, externalId: record.source.externalId, retractedAt: NOW.toISOString() });
  await api.importHealthRecords([], undefined, [retract(first)]);
  assert.equal((await api.getHealthRecords())[0].deletedAt, deletedAt);
  const before = store.values.get(HEALTH_KEY);
  await assert.rejects(api.importHealthRecords([], undefined, [retract(second), { ...retract(first), accountKey: 'wrong' }]), /trùng/);
  assert.equal(store.values.get(HEALTH_KEY), before);
});
