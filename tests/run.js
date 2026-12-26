// Smoke test: verifies data integrity and profile persistence logic without Electron.
// Run: npm test
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const worlds = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'worlds.json'), 'utf8'));

assert.ok(Array.isArray(worlds) && worlds.length > 0, 'worlds.json must be a non-empty array');

let totalQuests = 0;
for (const w of worlds) {
  assert.ok(w.slug && w.name && w.arc && w.kind, `world ${w.slug} missing index fields`);
  const file = path.join(ROOT, 'data', 'worlds', `${w.slug}.json`);
  assert.ok(fs.existsSync(file), `data file missing for ${w.slug}`);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  // Third-party prose must stay out of the repo; the app only needs step types.
  assert.ok(!('description' in data), `${w.slug}: has a description`);
  assert.strictEqual(data.worldSlug, w.slug, `${w.slug}: worldSlug mismatch`);
  assert.ok(Array.isArray(data.quests) && data.quests.length > 0, `${w.slug}: no quests`);
  assert.strictEqual(data.quests.length, w.quests, `${w.slug}: quest count mismatch vs index`);
  const ids = new Set();
  for (const q of data.quests) {
    assert.ok(Number.isInteger(q.id) && q.name, `${w.slug}: quest missing id/name`);
    assert.ok(!ids.has(q.id), `${w.slug}: duplicate quest id ${q.id}`);
    ids.add(q.id);
    assert.ok(Array.isArray(q.steps) && q.steps.length > 0, `${w.slug} quest ${q.id}: no steps`);
    for (const s of q.steps) {
      assert.ok(typeof s.type === 'string' && s.type.length > 0,
        `${w.slug} quest ${q.id}: step missing type`);
      assert.deepStrictEqual(Object.keys(s), ['type'], `${w.slug} quest ${q.id}: extra step fields`);
    }
  }
  totalQuests += data.quests.length;
}

// Search: name matches first, terms span name/area/world, case/accents/curly quotes ignored.
const { searchQuests } = require('../renderer/search.js');
const sWorlds = [{ slug: 'a', name: 'MooShu' }, { slug: 'b', name: 'Avalon' }];
const sData = new Map([
  ['a', { quests: [{ id: 1, name: 'Mind Games', area: 'Jade Palace' }] }],
  ['b', { quests: [{ id: 1, name: 'Jade’s Café', area: null }] }]
]);
const hits = (q) => searchQuests(sWorlds, sData, q).map((r) => r.world.slug).join('');
assert.strictEqual(hits('jade'), 'ba');
assert.strictEqual(hits(' MOOSHU  mind '), 'a');
assert.strictEqual(hits("jade's cafe"), 'b');
assert.strictEqual(hits('   '), '');
assert.strictEqual(hits('zzz'), '');

// Profile round-trip through the same logic main.js uses (write JSON, read back).
const tmp = path.join(ROOT, '.tmp-test-profile.json');
const profile = { name: 'Test Wizard', done: { wizardcity: [1, 2, 3] } };
fs.writeFileSync(tmp, JSON.stringify(profile, null, 2));
const back = JSON.parse(fs.readFileSync(tmp, 'utf8'));
assert.deepStrictEqual(back, profile, 'profile round-trip failed');
fs.unlinkSync(tmp);

console.log(`OK: ${worlds.length} worlds, ${totalQuests} quests, profile round-trip passed`);
