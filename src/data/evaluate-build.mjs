const currencies = ['CP', 'RP'];
const keyOf = (id, target = '') => id + '\u001f' + target;
const rankOf = (map, id, target = '') => map.get(keyOf(id, target)) ?? 0;
const setRank = (map, id, target, rank) => {
  const key = keyOf(id, target);
  if ((map.get(key) ?? 0) < rank) map.set(key, rank);
};

function checkRule(rule, scope, target) {
  if (!rule) return true;
  if (rule.all) return rule.all.every((item) => checkRule(item, scope, target));
  if (rule.any) return rule.any.some((item) => checkRule(item, scope, target));
  if (rule.not) return !checkRule(rule.not, scope, target);
  if (rule.fact) return scope.facts.has(rule.fact) || scope.targetFacts.get(target)?.has(rule.fact) === true
    || rankOf(scope.ranks, rule.fact) > 0 || rankOf(scope.ranks, rule.fact, target) > 0;
  if (rule.effect) return rankOf(scope.ranks, rule.effect, rule.sameTarget ? target : '') >= (rule.rank ?? 1);
  if (rule.owned) return rule.sameTarget ? rankOf(scope.ranks, rule.owned, target) > 0 : scope.owned.has(rule.owned);
  if (rule.selected) return scope.selected.has(rule.selected);
  return false;
}

function makeScope(context) {
  const scope = {
    facts: new Set(context.facts ?? []),
    targetFacts: new Map(Object.entries(context.targetFacts ?? {}).map(([id, facts]) => [id, new Set(facts)])),
    ranks: new Map(), owned: new Set(), selected: new Set(),
  };
  for (const { id, rank = 1, target = '' } of context.inherited ?? []) {
    setRank(scope.ranks, id, target, rank);
    scope.owned.add(id);
  }
  return scope;
}

const speciesFacts = {
  '03.ordinary-human': ['compatible-human-origin', 'compatible-enhancement-recipient', 'compatible-implant-recipient'],
  '03.half-human': ['compatible-human-origin', 'compatible-enhancement-recipient', 'compatible-implant-recipient'],
  '03.quinx': ['compatible-quinx', 'compatible-human-origin', 'compatible-enhancement-recipient', 'compatible-implant-recipient', 'compatible-kakuhou', 'compatible-rc-physiology', 'applicable-ghoul-or-rc-mechanism'],
  '03.natural-ghoul': ['compatible-ghoul-physiology', 'eligible-ghoul-physiology', 'compatible-kakuhou', 'compatible-rc-physiology', 'applicable-ghoul-or-rc-mechanism'],
  '03.natural-one-eyed-ghoul': ['compatible-ghoul-physiology', 'compatible-one-eyed-or-hybrid', 'eligible-ghoul-physiology', 'compatible-kakuhou', 'compatible-rc-physiology', 'applicable-ghoul-or-rc-mechanism'],
  '03.artificial-one-eyed-ghoul': ['compatible-ghoul-physiology', 'compatible-one-eyed-or-hybrid', 'eligible-ghoul-physiology', 'compatible-kakuhou', 'compatible-rc-physiology', 'applicable-ghoul-or-rc-mechanism'],
  '03.oggai': ['compatible-ghoul-physiology', 'compatible-kakuhou', 'compatible-rc-physiology', 'applicable-ghoul-or-rc-mechanism'],
  '03.lesser-vampire': ['compatible-vampire', 'compatible-vampire-mechanism', 'predatory-senses', 'applicable-supernatural-or-crossover-mechanism'],
  '03.vampire': ['compatible-vampire', 'compatible-vampire-mechanism', 'owned-vampire-conversion', 'predatory-senses', 'applicable-supernatural-or-crossover-mechanism'],
  '03.greater-vampire': ['compatible-vampire', 'compatible-vampire-mechanism', 'owned-vampire-conversion', 'predatory-senses', 'applicable-supernatural-or-crossover-mechanism'],
  '03.werewolf': ['compatible-werewolf', 'compatible-werewolf-mechanism', 'compatible-beast-form', 'predatory-senses', 'applicable-supernatural-or-crossover-mechanism'],
  '03.xian-immortal-human': ['compatible-xian', 'compatible-xian-mechanism', 'compatible-rc-physiology', 'applicable-supernatural-or-crossover-mechanism'],
};
const youthSpecies = new Set(['03.lesser-vampire', '03.vampire', '03.greater-vampire', '03.xian-immortal-human']);

function grant(scope, entry, rows) {
  const { row, target, rank } = entry;
  scope.selected.add(row.id);
  scope.owned.add(row.id);
  setRank(scope.ranks, row.id, target, rank);
  if (row.effectKey) {
    setRank(scope.ranks, row.effectKey, target, rank);
    scope.facts.add(row.effectKey);
  }
  for (const name of [...(speciesFacts[row.id] ?? []), ...(row.grantsFacts ?? [])]) scope.facts.add(name);
  if (youthSpecies.has(row.id)) setRank(scope.ranks, 'eternal-youth', '', 1);
  if (row.tierFamily) {
    for (const sibling of rows) {
      if (sibling.tierFamily === row.tierFamily && sibling.familyRank < row.familyRank) {
        scope.owned.add(sibling.id);
        setRank(scope.ranks, sibling.id, target, 1);
      }
    }
  }
  for (const id of row.includeChoices ?? []) {
    scope.owned.add(id);
    setRank(scope.ranks, id, '', 1);
    const effectKey = rows.find((choice) => choice.id === id)?.effectKey;
    if (effectKey) setRank(scope.ranks, effectKey, '', 1);
  }
  for (const item of row.coverage ?? []) {
    scope.owned.add(item.track);
    setRank(scope.ranks, item.track, '', item.rank);
  }
}

function normalize(input, catalog, issues) {
  const seen = new Map();
  for (const item of input.selections ?? []) {
    if (!item || typeof item.id !== 'string' || !Object.hasOwn(catalog.choices, item.id)) {
      issues.push({ id: item?.id, reason: 'unknown-choice' });
      continue;
    }
    const row = catalog.choices[item.id];
    const target = row.targetKind === 'eye' && typeof item.target === 'string'
      ? item.target.trim().toLowerCase() : item.target ?? '';
    const rank = item.rank ?? 1;
    const quantity = item.quantity ?? 1;
    const validQuantity = Number.isSafeInteger(quantity) && quantity >= 1;
    if (typeof target !== 'string' || (row.targetKind && !target)
      || (row.id === '10.kamui' && !['left', 'right'].includes(target))
      || !Number.isSafeInteger(rank) || rank < 1 || rank > (row.tiers?.length ?? 1) || !validQuantity) {
      issues.push({ id: row.id, target, reason: 'invalid-rank-target-or-quantity' });
      continue;
    }
    if (!row.activePurchase) {
      issues.push({ id: row.id, target, reason: row.requiresDefinition ? 'unpriced' : 'reference-or-control' });
      continue;
    }
    if (quantity !== 1 && !row.configuration && !row.formula) {
      issues.push({ id: row.id, target, reason: 'not-repeatable' }); continue;
    }
    const key = keyOf(row.id, target);
    if (seen.has(key)) {
      if (row.formula === 'member-group' || row.formula === 'renewable-supply') {
        seen.set(key + '\u001f' + seen.size, { row, target, rank, quantity, details: item.details ?? {} });
        continue;
      }
      issues.push({ id: row.id, target, reason: 'duplicate-selection' });
      continue;
    }
    if (!row.targetKind && target) {
      issues.push({ id: row.id, target, reason: 'unexpected-target' }); continue;
    }
    seen.set(key, { row, target, rank, quantity, details: item.details ?? {} });
  }
  return [...seen.values()].sort((left, right) =>
    keyOf(left.row.id, left.target).localeCompare(keyOf(right.row.id, right.target)));
}

function collapseFamilies(entries) {
  const families = new Map();
  for (const entry of entries) {
    if (!entry.row.tierFamily) continue;
    const key = keyOf(entry.row.tierFamily, entry.target);
    if ((families.get(key)?.row.familyRank ?? 0) < entry.row.familyRank) families.set(key, entry);
  }
  return entries.filter((entry) => !entry.row.tierFamily || families.get(keyOf(entry.row.tierFamily, entry.target)) === entry);
}

function markExclusivity(entries, context, issues, bypass) {
  const blocked = new Set();
  for (const groupId of ['01.group-incarnation', '01.group-birth-circumstances', '01.group-family', '01.group-insert-tiers', '02.group-attractiveness']) {
    const group = entries.filter(({ row }) => row.groupId === groupId);
    if (group.length > 1) group.forEach((entry) => blocked.add(entry));
  }
  const species = entries.filter(({ row }) => row.section === '03' && row.kind === 'purchase');
  const marySue = entries.some(({ row }) => row.id === '04.mary-sue');
  const hybridization = entries.some(({ row }) => row.id === '04.hybridization');
  if (!bypass && !marySue && (species.length > (hybridization ? 2 : 1)
    || (species.length === 2 && !context.compatibleSpeciesPairs?.includes(species.map(({ row }) => row.id).sort().join('+'))))) {
    species.forEach((entry) => blocked.add(entry));
  }
  const mutations = entries.filter(({ row }) => ['10.six-eyes', '10.byakugan', '10.sharingan'].includes(row.id));
  if (!bypass && !context.facts?.includes('ocular-slot-override')) {
    for (const entry of mutations) {
      if (mutations.some((other) => entry !== other && (entry.row.id === '10.six-eyes' || other.row.id === '10.six-eyes' || entry.target === other.target))) {
        blocked.add(entry);
      }
    }
  }
  for (const entry of blocked) issues.push({ id: entry.row.id, target: entry.target, reason: 'exclusive-selection' });
  return entries.filter((entry) => !blocked.has(entry));
}

function resolve(entries, context, catalog, bypass, difficultyChoice) {
  const scope = makeScope(context);
  if (difficultyChoice) scope.selected.add(difficultyChoice);
  const rows = Object.values(catalog.choices);
  const active = new Set();
  let added = true;
  while (added) {
    added = false;
    for (const entry of entries) {
      if (active.has(entry) || (!bypass && !checkRule(entry.row.requires, scope, entry.target))) continue;
      active.add(entry);
      grant(scope, entry, rows);
      added = true;
    }
  }
  return { scope, active };
}

const supplyIds = new Set(['13.ghoul-food', '13.synthetic-food', '13.blood', '13.biomass', '13.rc-supplies', '13.ordinary-provisions']);
const cadenceFactors = { monthly: 1.5, weekly: 3, daily: 7 };
function formulaPrices(entries, catalog, context, issues) {
  const bundles = new Map();
  for (const { row, target, quantity, details } of entries) {
    if (!row.formula) continue;
    let key;
    let compute;
    if (row.formula === 'member-group') {
      const speciesFactor = catalog.groups[details.species];
      const qualityFactor = catalog.memberQualities[details.quality - 1];
      const template = context.memberTemplateKeys?.[target];
      if (typeof template === 'string' && template && typeof speciesFactor === 'number' && qualityFactor && !details.customPowers) {
        key = JSON.stringify([row.formula, template, details.species, details.quality]);
        compute = (count) => Math.ceil(count ** 0.75 * 2 * speciesFactor * qualityFactor);
      }
    } else if (row.formula === 'renewable-supply') {
      const factor = cadenceFactors[details.cadence];
      const type = details.baseItem;
      if (factor && supplyIds.has(type)) {
        key = JSON.stringify([row.formula, type, details.cadence]);
        compute = (count) => Math.ceil(count * catalog.choices[type].price * factor);
      }
    }
    if (!compute) { issues.push({ id: row.id, target, reason: 'formula-input-unresolved-or-invalid' }); continue; }
    const bundle = bundles.get(key) ?? { id: row.id, target, quantity: 0, compute };
    bundle.quantity += quantity;
    bundles.set(key, bundle);
  }
  return [...bundles.values()].flatMap(({ id, target, quantity, compute }) => {
    const amount = compute(quantity);
    if (!Number.isSafeInteger(amount)) {
      issues.push({ id, target, reason: 'formula-total-out-of-range' }); return [];
    }
    return [{ id, target, currency: 'RP', amount }];
  });
}

function packagePlan(packs, baseline, catalog) {
  if (packs.length === 0) return { lines: [], coverage: baseline };
  const applies = (pack) => pack.row.coverage ?? pack.row.includeChoices.map((id) => ({
    track: catalog.choices[id].effectKey ?? id, rank: 1, amount: catalog.choices[id].price,
  }));
  const overlap = (item, coverage) => {
    const rank = rankOf(coverage, item.track);
    if (rank >= item.rank) return item.amount;
    return catalog.choices[item.track]?.tiers?.[rank - 1]?.amount ?? 0;
  };
  const entries = packs.map(applies);
  // Coverage for a package subset is independent of purchase order.
  const full = (1 << packs.length) - 1;
  const ranksFor = new Map([[0, baseline]]);
  const costsFor = new Map([[0, { total: 0, lines: [] }]]);
  for (let mask = 0; mask <= full; mask++) {
    const coverage = ranksFor.get(mask);
    const current = costsFor.get(mask);
    for (let i = 0; i < packs.length; i++) {
      if (mask & (1 << i)) continue;
      const next = mask | (1 << i);
      const { row, target } = packs[i];
      const amount = Math.max(0, row.price - entries[i].reduce((sum, item) => sum + overlap(item, coverage), 0));
      if (!ranksFor.has(next)) {
        const combined = new Map(coverage);
        for (const item of entries[i]) setRank(combined, item.track, '', item.rank);
        ranksFor.set(next, combined);
      }
      if ((costsFor.get(next)?.total ?? Infinity) > current.total + amount) {
        costsFor.set(next, { total: current.total + amount, lines: [...current.lines, { id: row.id, target, currency: row.currency, amount }] });
      }
    }
  }
  return { lines: costsFor.get(full).lines, coverage: ranksFor.get(full) };
}

/**
 * Evaluate chosen prices. Context comes from validated world, timeline, identity, and
 * compatibility resolution. Never accept context facts from an imported save verbatim.
 */
export function evaluateBuild(input, catalog, context = {}) {
  const issues = [];
  const mode = input.difficulty ?? 'normal';
  if (!Object.hasOwn(catalog.budgets, mode)) throw new RangeError('Unknown difficulty ' + mode);
  const budget = catalog.budgets[mode];
  const difficultyChoice = input.difficultyChosen === false ? '' : '00.' + mode;
  const creative = mode === 'creative';
  const bypass = creative && !!difficultyChoice && input.ignoreRequirements === true;
  const normalized = normalize(input, catalog, issues);
  const candidates = markExclusivity(collapseFamilies(normalized), context, issues, bypass);
  let { scope, active } = resolve(candidates, context, catalog, bypass, difficultyChoice);
  if (!bypass) {
    let reconsider = candidates;
    while (true) {
      const invalid = reconsider.filter((entry) => {
        const { row, target } = entry;
        return active.has(entry) && (!checkRule(row.requires, scope, target)
          || (row.conflicts && checkRule(row.conflicts, scope, target)));
      });
      if (invalid.length === 0) break;
      for (const entry of invalid) issues.push({ id: entry.row.id, target: entry.target, reason: 'conflict-or-invalidated-requirement' });
      reconsider = reconsider.filter((entry) => !invalid.includes(entry));
      ({ scope, active } = resolve(reconsider, context, catalog, bypass, difficultyChoice));
    }
  }
  for (const entry of candidates) {
    if (!active.has(entry) && !issues.some((issue) => issue.id === entry.row.id && issue.target === entry.target)) {
      issues.push({ id: entry.row.id, target: entry.target, reason: 'missing-requirement', rule: entry.row.requires });
    }
  }

  const starting = makeScope(context).ranks;
  for (const { row } of active) {
    if (youthSpecies.has(row.id)) setRank(starting, 'eternal-youth', '', 1);
    if (row.priceKind === 'package') continue;
    for (const id of row.includeChoices ?? []) {
      setRank(starting, id, '', 1);
      const effectKey = catalog.choices[id]?.effectKey;
      if (effectKey) setRank(starting, effectKey, '', 1);
    }
  }
  // The cheat already grants every type, so purchased selections keep their
  // identity for undo and saves while the ledger credits their cost.
  if (scope.owned.has('04.unrestricted-kagune')) {
    for (const entry of active) {
      if (entry.row.id === '07.additional-distinct-kagune-type')
        setRank(starting, entry.row.id, entry.target, 1);
    }
  }
  const packages = [...active].filter(({ row }) => row.priceKind === 'package');
  const { lines: packageLines, coverage } = packagePlan(packages, starting, catalog);
  const prices = [...packageLines, ...formulaPrices(active, catalog, context, issues)];
  const effectPayments = new Map();
  const rawAwards = [];
  for (const { row, target, rank, quantity } of active) {
    if (row.formula || row.priceKind === 'package') continue;
    const sticker = row.tiers?.[rank - 1].amount ?? row.price;
    if (sticker < 0) {
      const challenge = row.challengeKey ?? row.id;
      const neutralized = context.neutralizedDrawbacks?.includes(challenge) || context.neutralizedDrawbacks?.includes(row.id);
      if (neutralized) {
        issues.push({ id: row.id, target, reason: 'drawback-neutralized' });
        continue;
      }
      rawAwards.push({ id: row.id, challenge, currency: row.currency, awardClass: row.awardClass, amount: -sticker });
      continue;
    }
    const effectId = row.effectKey ?? row.tierFamily ?? row.id;
    const coveredRank = Math.max(rankOf(coverage, effectId, target), rankOf(coverage, row.id, target));
    const familyCover = row.tierFamily && coveredRank > 0
      ? Object.values(catalog.choices).find((member) => member.tierFamily === row.tierFamily && member.familyRank === coveredRank)?.price ?? 0 : 0;
    const included = row.tiers ? row.tiers[coveredRank - 1]?.amount ?? (coveredRank >= rank ? sticker : 0)
      : row.tierFamily ? familyCover : coveredRank ? sticker : 0;
    const amount = Math.max(0, sticker - included) * quantity;
    const key = keyOf(effectId, target);
    const old = effectPayments.get(key);
    if (!old || amount > old.amount) effectPayments.set(key, { id: row.id, target, currency: row.currency, amount });
  }
  prices.push(...effectPayments.values());

  const seenChallenges = new Set();
  const rewards = { CP: { raw: 0, eligible: 0, overflow: 0, origin: 0 }, RP: { raw: 0, eligible: 0, overflow: 0, origin: 0 } };
  for (const award of rawAwards.sort((left, right) => right.amount - left.amount)) {
    if (!currencies.includes(award.currency) || seenChallenges.has(award.challenge)) continue;
    seenChallenges.add(award.challenge);
    if (award.awardClass === 'origin') rewards[award.currency].origin += award.amount;
    else rewards[award.currency].raw += award.amount;
  }
  const spending = { CP: 0, RP: 0 };
  const exchange = { CP: 0, RP: 0 };
  const balance = {};
  for (const item of prices) if (currencies.includes(item.currency)) spending[item.currency] += item.amount;
  for (const trade of input.trades ?? []) {
    if (creative || !Number.isSafeInteger(trade.quantity) || trade.quantity <= 0 || !['CPtoRP', 'RPtoCP'].includes(trade.direction)) {
      issues.push({ reason: 'invalid-trade' }); continue;
    }
    const n = trade.quantity;
    if (trade.direction === 'CPtoRP') { exchange.CP -= n; exchange.RP += 2 * n; }
    else { exchange.CP += n; exchange.RP -= 3 * n; }
  }
  for (const currency of currencies) {
    const reward = rewards[currency];
    const cap = creative ? Infinity : budget.caps[currency];
    reward.eligible = Math.min(reward.raw, cap);
    reward.overflow = reward.raw - reward.eligible;
    balance[currency] = creative ? Infinity
      : budget[currency] + reward.origin + reward.eligible + exchange[currency] - spending[currency];
    if (!creative && !Number.isSafeInteger(balance[currency])) issues.push({ currency, reason: 'balance-out-of-range' });
    else if (balance[currency] < 0) issues.push({ currency, reason: 'insufficient-budget', amount: -balance[currency] });
  }
  return {
    balance, spending, exchange, rewards, prices, issues, valid: issues.length === 0,
    eligibleSelections: [...active].map((entry) => ({ id: entry.row.id, target: entry.target, rank: entry.rank })),
    owned: [...scope.owned].sort(),
    facts: [...scope.facts],
    satisfies: (rule, target = '') => checkRule(rule, scope, target),
    effects: Object.fromEntries(scope.ranks),
  };
}

export function previewBuildChange(before, after, catalog, beforeContext = {}, afterContext = beforeContext) {
  const previous = evaluateBuild(before, catalog, beforeContext);
  const next = evaluateBuild(after, catalog, afterContext);
  const nextIds = new Set(next.eligibleSelections.map(({ id, target }) => keyOf(id, target)));
  return {
    previous, next,
    lost: previous.eligibleSelections.filter(({ id, target }) => !nextIds.has(keyOf(id, target))),
    costRefund: Object.fromEntries(currencies.map((currency) => [currency, previous.spending[currency] - next.spending[currency]])),
    balanceChange: Object.fromEntries(currencies.map((currency) => [currency,
      previous.balance[currency] === next.balance[currency] ? 0 :
        Number.isFinite(previous.balance[currency]) && Number.isFinite(next.balance[currency]) ? next.balance[currency] - previous.balance[currency] : null])),
  };
}
