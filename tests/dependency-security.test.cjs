const test = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');

const expoRequire = createRequire(require.resolve('expo/package.json'));
const configRoot = path.dirname(expoRequire.resolve('@expo/config/package.json'));
const { mergeConfig: merge } = require(path.join(configRoot, 'build/mergeConfig.js'));

test('fingerprint uses patched matching while preserving exclusions and re-inclusions', () => {
  const fingerprintPackage = expoRequire.resolve('@expo/fingerprint/package.json');
  const fingerprintRequire = createRequire(fingerprintPackage);
  const matcher = fingerprintRequire('minimatch');
  assert.equal(fingerprintRequire('minimatch/package.json').version, '11.0.10');
  const { isIgnoredPath, buildPathMatchObjects, buildDirMatchObjects } = require(path.join(path.dirname(fingerprintPackage), 'build/utils/Path.js'));
  const patterns = ['**/node_modules/**', '**/.env*', 'assets/**', '!assets/brand/**'];
  for (const file of ['node_modules/a/index.js', '../node_modules/a/index.js', '.env', '.env.local', 'assets/template/icon.png']) {
    assert.equal(isIgnoredPath(file, patterns), true, file);
  }
  for (const file of ['src/app/index.tsx', 'assets/brand/icon.png', 'src/env.ts']) {
    assert.equal(isIgnoredPath(file, patterns), false, file);
  }
  const dirs = buildDirMatchObjects(buildPathMatchObjects(['assets/**', '!assets/brand/**', 'node_modules/**']));
  assert.equal(dirs.some(item => item.match('assets')), false);
  assert.equal(dirs.some(item => item.match('node_modules')), true);
  const literal = 'meal[1]*(a)?!.json';
  assert.equal(matcher.minimatch(literal, matcher.escape(literal)), true);
  assert.equal(matcher.minimatch('meal1anything.json', matcher.escape(literal)), false);
});

test('Expo config built-in merge preserves array and nested merge behavior', () => {
  const target = { android: { permissions: ['CAMERA'] }, extra: { enabled: true } };
  const source = { android: { permissions: ['INTERNET'] }, extra: { count: 2 } };
  const result = merge(target, source);
  assert.deepEqual(result, { android: { permissions: ['CAMERA', 'INTERNET'] }, extra: { enabled: true, count: 2 } });
  result.android.permissions.push('TEST');
  assert.deepEqual(target.android.permissions, ['CAMERA']);
  assert.deepEqual(source.android.permissions, ['INTERNET']);
});

test('Expo config merge blocks prototype poisoning in either input and nested arrays', () => {
  const poisoned = JSON.parse('{"__proto__":{"polluted":true},"safe":1}');
  for (const target of [{}, Object.create(null), poisoned]) {
    for (const source of [{}, poisoned]) {
      const result = merge(target, source);
      assert.equal(result.polluted, undefined);
      assert.equal(Object.getPrototypeOf(result), Object.prototype);
      assert.equal(Object.hasOwn(result, '__proto__'), false);
    }
  }
  const nested = merge({}, { items: [poisoned], child: poisoned });
  assert.equal(nested.items[0].polluted, undefined);
  assert.equal(nested.child.polluted, undefined);
  assert.equal({}.polluted, undefined);
});


