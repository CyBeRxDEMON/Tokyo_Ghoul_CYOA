import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { evaluateBuild, previewBuildChange } from './src/data/evaluate-build.mjs';

const catalog = JSON.parse(fs.readFileSync(new URL('./src/data/catalog.json', import.meta.url), 'utf8'));
const entry = (id, rank = 1, target, details, quantity) => ({ id, rank, target, details, quantity });
const build = (...items) => ({ selections: items.map((item) => typeof item === 'string' ? entry(item) : item) });
const evaluate = (items, context, settings = {}) => evaluateBuild({ ...build(...items), ...settings }, catalog, context);
const charged = (items, CP, RP, context) => {
  const result = evaluate(items, context);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.spending, { CP, RP });
  return result;
};

test('all sections, catalog provenance, exhaustive Combined Powers and draft prices', () => {
  const rows = Object.values(catalog.choices);
  assert.equal(rows.length, 881);
  assert.equal(new Set(rows.map((item) => item.section)).size, 18);
  assert.equal(rows.filter((row) => row.section === '11' && row.price > 0 && row.requires.all.length).length, 64);
  assert.equal(catalog.choices['07.controlled-dragon'].price, 25);
  assert.equal(catalog.choices['07.controlled-dragon'].evidence, 'corroborated-revision');
  assert.equal(catalog.choices['16.global-power-scaling'].price, 0);
  assert.equal(catalog.choices['16.global-power-scaling'].activePurchase, false);
  assert.equal(catalog.choices['13.ghoulification-serum'].price, 24);
  assert.equal(catalog.choices['10.blacklight'].price, 34);
});

test('catalog choice and pricing references resolve', () => {
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      if ((key === 'owned' || key === 'selected') && typeof value === 'string') assert.ok(catalog.choices[value], value);
      else walk(value);
    }
  };
  for (const row of Object.values(catalog.choices)) {
    walk(row.requires);
    walk(row.visibleWhen);
    walk(row.conflicts);
    for (const id of row.includeChoices ?? []) assert.ok(catalog.choices[id], id);
    for (const { track } of row.coverage ?? []) assert.ok(catalog.choices[track], track);
  }
});

test('all 7 starting budgets', () => {
  const budgets = {
    nightmare: [25, 15], hard: [55, 35], normal: [100, 60], easy: [180, 110], 'very-easy': [300, 200],
    'power-fantasy': [500, 350], creative: [Infinity, Infinity],
  };
  for (const [difficulty, [CP, RP]] of Object.entries(budgets)) {
    assert.deepEqual(evaluate([], {}, { difficulty }).balance, { CP, RP });
  }
});

test('Ghoul, Chimera and Exceptional capacity total 23 CP', () => {
  charged(['03.natural-ghoul', '05.chimera', entry('07.rc-capacity', 4)], 23, 0);
});
test('Greater Vampire and separate enabling Cheat total 56 CP', () => {
  charged(['03.greater-vampire', '04.supernatural-species'], 56, 0);
});
test('direct Vampire tiers have deltas of 15 and 18 CP', () => {
  const base = '04.supernatural-species';
  const lesser = build(base, '03.lesser-vampire');
  const vampire = build(base, '03.vampire');
  const greater = build(base, '03.greater-vampire', '03.lesser-vampire');
  assert.equal(previewBuildChange(lesser, vampire, catalog).costRefund.CP, -15);
  assert.equal(previewBuildChange(vampire, greater, catalog).costRefund.CP, -18);
  assert.equal(evaluateBuild(greater, catalog).spending.CP, 56);
});
test('RC capacity High to Anomalous costs 19 CP and downgrade refunds 19', () => {
  const high = build('03.natural-ghoul', entry('07.rc-capacity', 3));
  const anomalous = build('03.natural-ghoul', entry('07.rc-capacity', 6));
  assert.equal(previewBuildChange(high, anomalous, catalog).costRefund.CP, -19);
  assert.equal(previewBuildChange(anomalous, high, catalog).costRefund.CP, 19);
});
const evolution = { facts: ['eligible-kakuja-evolution-route', 'extraordinary-evolution-route'] };
test('Kakuja prices are totals with deltas 6 and 10 and selective manifestation included', () => {
  const prefix = ['03.natural-ghoul', entry('07.rc-control', 4)];
  const half = build(...prefix, '07.half-kakuja');
  const full = build(...prefix, '07.full-kakuja');
  const mastered = build(...prefix, '07.mastered-kakuja', '07.selective-manifestation');
  assert.equal(previewBuildChange(half, full, catalog, evolution).costRefund.CP, -6);
  assert.equal(previewBuildChange(full, mastered, catalog, evolution).costRefund.CP, -10);
  assert.equal(evaluateBuild(mastered, catalog, evolution).spending.CP, 37);
});
test('Mastered, Dragon and Controlled Dragon subtotal 85 CP, 126 with tested route prerequisites', () => {
  const result = evaluate(['03.natural-ghoul', entry('07.rc-control', 4), entry('07.rc-capacity', 6),
    '07.mastered-kakuja', '07.dragon', '07.controlled-dragon'], evolution, { difficulty: 'easy' });
  assert.deepEqual(result.issues, []);
  assert.equal(result.spending.CP, 126);
  assert.equal(result.prices.filter(({ id }) => ['07.mastered-kakuja', '07.dragon', '07.controlled-dragon'].includes(id))
    .reduce((sum, { amount }) => sum + amount, 0), 85);
});
const healthChain = ['04.perfect-health', '04.eternal-youth', '04.natural-body', '04.absolute-regeneration',
  '04.needless', '04.soul-protection', '04.undying'];
test('full health chain costs 68 CP, or 61 with innate youth', () => {
  charged(healthChain, 68, 0);
  const withNaturalYouth = charged(healthChain, 61, 0, { inherited: [{ id: 'eternal-youth' }] });
  assert.equal(withNaturalYouth.rewards.CP.raw, 0);
});
test('Out-of-Context and Blacklight cost 44 CP and cannot bootstrap a removed parent', () => {
  const before = build('04.out-of-context-powers', '10.blacklight', '10.dash', '12.investigation');
  const after = build('10.blacklight', '10.dash', '12.investigation');
  charged(['04.out-of-context-powers', '10.blacklight'], 44, 0);
  const preview = previewBuildChange(before, after, catalog);
  assert.deepEqual(preview.lost.map((choice) => choice.id), ['04.out-of-context-powers', '10.blacklight', '10.dash']);
  assert.equal(preview.costRefund.CP, 46);
  assert.ok(preview.next.owned.includes('12.investigation'));
});
test('direct Master skill costs 6 CP, Expert upgrade is 2 CP', () => {
  const expert = build(entry('12.investigation', 3));
  const master = build(entry('12.investigation', 4));
  assert.equal(evaluateBuild(master, catalog).spending.CP, 6);
  assert.equal(previewBuildChange(expert, master, catalog).costRefund.CP, -2);
});
test('exchange, exact transaction removal, fresh reverse trade and invalid values', () => {
  const trades = [{ direction: 'CPtoRP', quantity: 5 }];
  assert.deepEqual(evaluate([], {}, { trades }).balance, { CP: 95, RP: 70 });
  assert.deepEqual(evaluate([], {}, { trades: [] }).balance, { CP: 100, RP: 60 });
  assert.deepEqual(evaluate([], {}, { trades: [...trades, { direction: 'RPtoCP', quantity: 1 }] }).balance, { CP: 96, RP: 67 });
  assert.equal(evaluate([], {}, { trades: [{ direction: 'CPtoRP', quantity: -1 }] }).valid, false);
});
test('cap clamps valid drawbacks independently of origin attractiveness', () => {
  const ids = ['06.frail', '06.impaired-senses', '06.missing-limb', '06.chronic-illness', '06.poor-recovery',
    '06.accelerated-aging', '06.amnesia', '06.what-cyoa', '06.phobia', '06.short-temper', '06.compulsion',
    '06.nightmares', '06.rival', '02.horrendous'];
  const out = evaluate(ids);
  assert.deepEqual(out.issues, []);
  assert.deepEqual(out.rewards.CP, { raw: 54, eligible: 50, overflow: 4, origin: 8 });
});
test('Horrendous and Beauty net zero, Peak and Beauty cost 16 CP', () => {
  const horrendous = evaluate(['02.horrendous', '04.supernatural-beauty']);
  assert.deepEqual(horrendous.issues, []);
  assert.equal(horrendous.balance.CP, 100);
  charged(['02.peak-beauty', '04.supernatural-beauty'], 16, 0);
});
test('Soulmates prices scale across separately eligible target relationships', () => {
  const ctx = { targetFacts: { person: ['timeline-eligible-relationship-target'] } };
  charged(['04.soulmates', entry('14.soulmates', 1, 'person')], 5, 7, ctx);
});
test('Quinx frame stages total 7 additional CP', () => {
  const extra = [1, 2, 3, 4].map((rank) => evaluate(['03.quinx', entry('08.quinx-frame-level', rank)]).spending.CP - 10);
  assert.deepEqual(extra, [0, 2, 4, 7]);
});
test('Hemokinesis and paid Blood Manipulation share one price', () => {
  charged(['04.supernatural-species', '03.vampire', '09.hemokinesis', '04.out-of-context-powers', '10.blood-manipulation'], 52, 0);
  assert.equal(evaluate(['04.supernatural-species', '03.vampire', '09.hemokinesis', '10.blood-manipulation']).valid, false);
});
test('organization formula matches human and ghoul examples and groups identical templates', () => {
  const ctx = { memberTemplateKeys: { a: 'watch', b: 'watch' } };
  const member = (target, quantity, species) => entry('14.member-groups', 1, target, { species, quality: 1 }, quantity);
  charged([member('a', 10, 'human')], 0, 12, ctx);
});
test('100 Human and 100 Ghoul organization groups cost 64 and 102 RP', () => {
  for (const [species, RP] of [['human', 64], ['ghoul', 102]]) {
    const ctx = { memberTemplateKeys: { a: 'watch', b: 'watch' } };
    const groups = ['a', 'b'].map((target) => entry('14.member-groups', 1, target, { species, quality: 1 }, 50));
    const result = evaluate(groups, ctx, { difficulty: 'very-easy' });
    assert.equal(result.valid, true);
    assert.equal(result.spending.RP, RP);
  }
});
test('renewable supplies aggregate before rounding', () => {
  const items = ['one', 'two'].map((target) => entry('13.renewable-supplies', 1, target,
    { baseItem: '13.ordinary-provisions', cadence: 'monthly' }, 1));
  charged(items, 0, 3);
});
test('free inherited rank pays only the difference and never cashes out', () => {
  const ctx = { inherited: [{ id: '12.investigation', rank: 3 }] };
  charged([entry('12.investigation', 3)], 0, 0, ctx);
  charged([entry('12.investigation', 4)], 2, 0, ctx);
  assert.equal(previewBuildChange(build(entry('12.investigation', 3)), build(), catalog, ctx).costRefund.CP, 0);
});
test('timeline loss of an inherited perk removes its dependent without refunding the inherited item', () => {
  const input = build('04.perfect-health', '04.natural-body');
  const preview = previewBuildChange(input, input, catalog, { inherited: [{ id: 'eternal-youth' }] }, {});
  assert.deepEqual(preview.lost.map(({ id }) => id), ['04.natural-body']);
  assert.equal(preview.costRefund.CP, 5);
});
test('package coverage is order independent and inherited covered ranks receive credit', () => {
  const picks = ['12.package-investigator', entry('12.investigation', 4)];
  assert.deepEqual(charged(picks, 10, 0).spending, charged([...picks].reverse(), 10, 0).spending);
  charged(['12.package-investigator'], 4, 0, { inherited: [{ id: '12.investigation', rank: 3 }] });
});
test('Peak Physique draft coverage excludes mental tracks', () => {
  charged(['05.peak-physique', entry('05.strength', 3), entry('05.intelligence', 1)], 44, 0);
});
test('complete reconstruction includes separately selected compatible alteration', () => {
  charged(['01.character-insert', '01.complete-reconstruction', '01.appearance', '04.one-time-appearance-transformation'], 20, 0);
});
test('Combined Power requires source abilities', () => {
  const facts = { facts: ['compatible-kakuhou', 'blood-manipulation'] };
  charged(['11.bloodborne-kagune'], 5, 0, facts);
  assert.equal(evaluate(['11.bloodborne-kagune'], { facts: ['compatible-kakuhou'] }).valid, false);
});
test('a neutralized drawback awards zero and requires repair', () => {
  const out = evaluate(['06.missing-limb'], { neutralizedDrawbacks: ['06.missing-limb'] });
  assert.equal(out.valid, false);
  assert.equal(out.rewards.CP.eligible, 0);
});
test('World settings are recorded as configuration and are not purchases, even in Creative', () => {
  const result = evaluate(['16.no-quinques'], {}, { difficulty: 'creative', ignoreRequirements: true });
  assert.equal(result.valid, false);
  assert.equal(result.issues[0].reason, 'reference-or-control');
  assert.equal(result.spending.CP, 0);
  assert.equal(catalog.choices['16.no-quinques'].price, 0);
});
test('released equipment and facilities have prices and obey world and site requirements', () => {
  charged(['13.scorpion-1-56', '13.arata-prototype'], 0, 19);
  const unavailable = evaluate(['13.scorpion-1-56'], { facts: ['world-without-quinques'] });
  assert.equal(unavailable.spending.RP, 0);
  assert.equal(unavailable.owned.includes('13.scorpion-1-56'), false);
  charged([entry('13.base-scale', 1, 'Anteiku'), entry('13.facility-modules', 2, 'Anteiku')], 0, 10);
  assert.equal(evaluate([entry('13.facility-modules', 2, 'Anteiku')]).valid, false);
});
test('Kamui uses the purchased Mangekyō on the same eye and variant prices', () => {
  const basic = ['04.out-of-context-powers', entry('10.sharingan', 4, 'left')];
  charged([...basic, entry('10.kamui', 1, 'left')], 33, 0);
  charged([...basic, entry('10.kamui', 2, 'left')], 35, 0);
  assert.equal(evaluate([...basic, entry('10.kamui', 2, 'right')]).valid, false);
  assert.equal(evaluate([...basic, entry('10.kamui', 1, 'center')]).valid, false);
});
test('Creative has infinite funds but defaults to enforcing requirements', () => {
  const settings = { difficulty: 'creative' };
  const requirement = catalog.choices['00.ignore-requirements'].requires;
  assert.equal(evaluate([]).satisfies(requirement), false);
  assert.equal(evaluate([], {}, { ...settings, difficultyChosen: false }).satisfies(requirement), false);
  assert.equal(evaluate([], {}, settings).satisfies(requirement), true);
  assert.equal(evaluate(['10.blacklight'], {}, settings).valid, false);
  assert.equal(evaluate(['10.blacklight'], {}, { ...settings, ignoreRequirements: true }).valid, true);
});
test('ocular slots conflict and species hybrids require a compatible pair', () => {
  const eyes = ['04.out-of-context-powers', '10.six-eyes', entry('10.byakugan', 1, 'left')];
  assert.equal(evaluate(eyes).valid, false);
  const hybrid = ['03.ordinary-human', '03.natural-ghoul', '04.hybridization'];
  assert.equal(evaluate(hybrid).valid, false);
  assert.equal(evaluate(hybrid, { compatibleSpeciesPairs: ['03.natural-ghoul+03.ordinary-human'] }).valid, true);
});
test('mission selection never grants starting points', () => {
  assert.equal(evaluate(['17.dragon-slayer']).valid, false);
  assert.deepEqual(evaluate(['17.dragon-slayer']).balance, { CP: 100, RP: 60 });
});
test('inherited shared blood effect unlocks an equivalent combination', () => {
  charged(['11.bloodborne-kagune'], 5, 0, {
    facts: ['compatible-kakuhou'], inherited: [{ id: 'blood-manipulation' }],
  });
});
test('catalog sweep keeps pricing finite and all unresolved rows unavailable', () => {
  for (const row of Object.values(catalog.choices)) {
    if (row.requiresDefinition) assert.equal(row.activePurchase, false, row.id);
    if (!row.activePurchase || row.formula) continue;
    for (let rank = 1; rank <= (row.tiers?.length ?? 1); rank++) {
      const catalogTarget = row.targetKind === 'eye' ? 'left' : row.targetKind ? 'example-target' : undefined;
      const result = evaluate([entry(row.id, rank, catalogTarget)], {}, { difficulty: 'creative', ignoreRequirements: true });
      assert.equal(result.valid, true, row.id + ' at ' + rank);
      assert.ok(Number.isSafeInteger(result.spending.CP) && Number.isSafeInteger(result.spending.RP), row.id);
    }
  }
});
test('malformed identifiers cannot be imported as choices or modes', () => {
  for (const value of ['__proto__', 'constructor', null]) {
    assert.equal(evaluateBuild({ selections: [{ id: value }] }, catalog).valid, false);
  }
  assert.throws(() => evaluateBuild({ difficulty: 'constructor' }, catalog), RangeError);
});

test('World Drawbacks have real eligibility and preserve their CP rewards', () => {
  const common = ['06.enhanced-ccg', '06.greater-threats', '06.butterfly-effect', '06.early-crisis'];
  const all = [...common, '06.scarce-prey'];
  const base = evaluate(common);
  assert.equal(base.valid, true);
  assert.equal(base.rewards.CP.raw, 24);
  for (const species of ['03.natural-ghoul', '03.natural-one-eyed-ghoul', '03.artificial-one-eyed-ghoul']) {
    const result = evaluate([...all, species]);
    assert.equal(result.valid, true);
    assert.equal(result.rewards.CP.raw, 29);
  }
  const vampire = evaluate([...all, '04.supernatural-species', '03.greater-vampire']);
  assert.equal(vampire.valid, true);
  assert.equal(vampire.rewards.CP.raw, 29);
  const human = evaluate([...all, '03.ordinary-human']);
  assert.equal(human.rewards.CP.raw, 24);
  assert.ok(human.issues.some(i => i.id === '06.scarce-prey'));
  const freedom = evaluate([...all, '03.natural-ghoul', '04.dietary-freedom'], { facts: ['relevant-dietary-restriction'] });
  assert.equal(freedom.rewards.CP.raw, 24);
  assert.ok(freedom.issues.some(i => i.id === '06.scarce-prey'));
  const needless = evaluate([...all, '03.natural-ghoul', '04.needless']);
  assert.equal(needless.valid, true);
  assert.equal(needless.rewards.CP.raw, 29);
});
