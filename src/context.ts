import { evaluateBuild } from "./data/evaluate-build.mjs";

type Intent = {
  selections: {
    id: string;
    rank: number;
    target?: string;
    quantity?: number;
    details?: Record<string, any>;
  }[];
  kagune: string;
  configurations?: Record<string, string>;
  difficulty?: string;
  ignoreRequirements?: boolean;
};
type Grant = { id: string; rank: number; target?: string };
type Context = {
  facts: string[];
  inherited: Grant[];
  targetFacts: Record<string, string[]>;
  compatibleSpeciesPairs: string[];
  memberTemplateKeys: Record<string, string>;
  neutralizedDrawbacks: string[];
};

const arata = [
  "13.custom-arata",
  "13.arata-prototype",
  "13.arata-proto-ii",
  "13.arata-joker",
  "13.arata-ii",
];
const biomassForms = [
  "10.blade",
  "10.claws",
  "10.hammer",
  "10.whip",
  "10.muscle",
  "10.tendrils",
  "10.shield",
  "10.armor",
];
const beastForms = [
  "03.werewolf",
  "09.animal-form",
  "09.creature-form",
  "09.monstrous-form",
  "09.swarm-form",
  "09.mist-form",
];
const eyes = ["10.sharingan", "10.byakugan", "10.six-eyes"];
const routeTypes = [
  "cannibalism",
  "inheritance",
  "artificial evolution",
  "inherited",
  "artificial",
  "perfect evolution",
];
const timelineOrder = [
  "five-years-before-canon",
  "one-year-before-canon",
  "beginning-of-canon",
  "gourmet",
  "aogiri",
  "post-anteiku",
  "re-beginning",
  "auction",
  "rose",
  "cochlea-rushima",
  "one-eyed-king",
  "dragon",
  "post-reconstruction",
  "six-years-future",
];
// Availability only. Publisher-backed gallery records identify people in these
// broad eras, but do not specify numerical builds or Insert package assignments.
// https://youngjump.jp/tokyoghoul/re/chara/ and /re/chara/index2.html
// https://www.viz.com/manga-books/manga/tokyo-ghoul-volume-4/product/3692
const profilePeriods: Record<string, [string, string][]> = {
  "01.ken-kaneki": [["beginning-of-canon", "post-reconstruction"]],
  "01.kishou-arima": [["re-beginning", "rose"]],
  "01.eto-yoshimura": [["aogiri", "rose"]],
  "01.rize-kamishiro": [["beginning-of-canon", "beginning-of-canon"]],
  "01.touka-kirishima": [["beginning-of-canon", "dragon"]],
  "01.uta": [["gourmet", "dragon"]],
  "01.renji-yomo": [["gourmet", "dragon"]],
  "01.shu-tsukiyama": [["gourmet", "dragon"]],
  "01.ayato-kirishima": [["aogiri", "dragon"]],
  "01.hinami-fueguchi": [["gourmet", "dragon"]],
  "01.juuzou-suzuya": [["aogiri", "dragon"]],
  "01.akira-mado": [["re-beginning", "dragon"]],
  "01.koutarou-amon": [
    ["gourmet", "aogiri"],
    ["cochlea-rushima", "dragon"],
  ],
  "01.take-hirako": [["re-beginning", "one-eyed-king"]],
  "01.kuki-urie": [["re-beginning", "dragon"]],
  "01.saiko-yonebayashi": [["re-beginning", "dragon"]],
  "01.nishiki-nishio": [["gourmet", "dragon"]],
  "01.seidou-takizawa": [["auction", "dragon"]],
};
const insertTiers = [
  "01.ordinary",
  "01.developed",
  "01.exceptional",
  "01.elite",
  "01.legendary",
];
const factionPeriods: Record<string, [string, string]> = {
  "14.anteiku": ["five-years-before-canon", "aogiri"],
  "14.aogiri-tree": ["beginning-of-canon", "cochlea-rushima"],
  "14.clowns": ["five-years-before-canon", "dragon"],
  "14.v": ["five-years-before-canon", "dragon"],
  "14.sunlit-garden": ["five-years-before-canon", "cochlea-rushima"],
  "14.goat": ["one-eyed-king", "dragon"],
  "14.ghoul-restaurant": ["beginning-of-canon", "gourmet"],
  "14.tsc": ["post-reconstruction", "six-years-future"],
};
const relevantStoryAt: Record<string, string> = {
  "ordinary-date": "beginning-of-canon",
  "a-different-centipede": "aogiri",
  "unfallen-cafe": "aogiri",
  "behind-steel-bars": "cochlea-rushima",
  "children-of-the-garden": "cochlea-rushima",
  "reapers-retirement": "cochlea-rushima",
  "owls-dream": "cochlea-rushima",
  "breaking-the-cage": "dragon",
  "king-without-a-crown": "one-eyed-king",
  "last-laugh": "dragon",
  "dragon-slayer": "dragon",
};
const normalized = (s: unknown) =>
  typeof s === "string" ? s.trim().toLowerCase() : "";
const canonId = (s: string) =>
  s
    .toLowerCase()
    .replace(/^\d\d\./, "")
    .replaceAll(" ", "-");

function draftSettings(b: Intent, catalog: any) {
  const result = new Set<string>();
  for (const [id, value] of Object.entries(b.configurations ?? {})) {
    const row = catalog.choices[id];
    if (
      normalized(value) &&
      row &&
      (row.section === "16" || !row.activePurchase)
    )
      result.add(id);
  }
  return result;
}
function baseContext(b: Intent, catalog: any): Context {
  const memberTemplateKeys: Record<string, string> = Object.create(null);
  for (const entry of b.selections) {
    if (entry.id !== "14.member-groups" || !entry.target || !entry.details)
      continue;
    const { species, quality, customPowers } = entry.details;
    if (
      !Object.hasOwn(catalog.groups, species) ||
      !Number.isInteger(quality) ||
      quality < 1 ||
      quality > catalog.memberQualities.length ||
      customPowers
    )
      continue;
    // The supplied price formula prices only species, quality and headcount. Do
    // not let an arbitrary template name create an accounting distinction.
    memberTemplateKeys[entry.target] = JSON.stringify([species, quality]);
  }
  return {
    facts: normalized(b.configurations?.["16.no-quinques"])
      ? ["world-without-quinques"]
      : [],
    inherited: [],
    targetFacts: Object.create(null),
    neutralizedDrawbacks: [],
    compatibleSpeciesPairs: ["03.natural-ghoul+03.ordinary-human"],
    memberTemplateKeys,
  };
}
function derive(
  b: Intent,
  catalog: any,
  settings: Set<string>,
  base: Context,
  ledger: any,
): Context {
  const own = new Set<string>(ledger.owned),
    has = (id: string) => own.has(id);
  const facts = new Set<string>(ledger.facts ?? []);
  const add = (
    value: boolean | number | string | undefined,
    ...names: string[]
  ) => {
    if (value) for (const n of names) facts.add(n);
  };
  const any = (ids: string[]) => ids.some(has);
  const hasSetting = (id: string) => settings.has(id) || has(id);
  const config = b.configurations ?? {};
  const grants: Grant[] = [];
  const neutralized = new Set<string>();
  const targetFacts: Record<string, string[]> = Object.create(null);
  const at = (target: string, ...names: string[]) => {
    if (target) {
      const set = new Set(targetFacts[target]);
      for (const n of names) set.add(n);
      targetFacts[target] = [...set].sort();
    }
  };
  const exact = (id: string) =>
    (ledger.eligibleSelections as Grant[]).filter((e) => e.id === id);
  const ghoul = any([
    "03.natural-ghoul",
    "03.natural-one-eyed-ghoul",
    "03.artificial-one-eyed-ghoul",
  ]);
  const quinx = has("03.quinx");
  const kakuhou = ghoul || quinx || has("03.oggai");
  const vampire = any([
    "03.lesser-vampire",
    "03.vampire",
    "03.greater-vampire",
  ]);
  const wolf = has("03.werewolf"),
    xian = has("03.xian-immortal-human");
  const kakuja = any([
    "07.half-kakuja",
    "07.full-kakuja",
    "07.mastered-kakuja",
  ]);
  // The ledger has its own species and effect grants. These aliases implement
  // other recovered branches that refer to the same capabilities by name.
  add(ghoul, "ghoul_or_one_eyed_ghoul_physiology", "eligible-ghoul-physiology");
  add(
    kakuhou,
    "functioning_kakuhou",
    "eligible-kagune-skill",
    "compatible-kakuhou",
  );
  add(kakuja, "eligible-kakuja-skill", "owned-kakuja");
  add(
    vampire ||
      wolf ||
      xian ||
      has("10.blacklight") ||
      has("10.marvel-symbiote"),
    "applicable-supernatural-or-crossover-mechanism",
    "eligible-supernatural-combat-skill",
  );
  add(ghoul || vampire, "relevant-dietary-restriction");
  add(
    has("04.unrestricted-kagune"),
    "explicit-compatible-multi-type-mechanism",
    "multiple-available-kagune-types",
  );
  add(
    any(["04.unrestricted-kagune", "05.chimera", "05.rc-assimilation"]),
    "eligible-distinct-kagune-type",
  );
  add(
    exact("07.additional-distinct-kagune-type").length,
    "multiple-available-kagune-types",
  );
  const hasUkaku =
    kakuhou &&
    (b.kagune === "07.ukaku" ||
      has("04.unrestricted-kagune") ||
      exact("07.additional-distinct-kagune-type").some(
        (entry) => entry.target === "07.ukaku",
      ));
  add(hasUkaku, "flight-capable-morphology");
  add(
    hasUkaku || has("07.concentrated-projection"),
    "can-launch-kagune-projectiles",
  );
  const route = normalized(config["07.evolution-route"]);
  const historicalRoute = routeTypes.some(
    (type) => route === type || route.startsWith(type + ":"),
  );
  add(
    ghoul && (historicalRoute || has("04.perfect-evolution")),
    "eligible-kakuja-evolution-route",
  );
  add(ghoul && has("04.perfect-evolution"), "extraordinary-evolution-route");
  if (quinx) grants.push({ id: "08.quinx-frame-level", rank: 1 });
  if (wolf) grants.push({ id: "09.war-form", rank: 1 });
  for (const [eligible, targets] of [
    [vampire, ["sunlight", "sunlight sensitivity", "photosensitivity"]],
    [wolf, ["silver", "lunar compulsion", "moon"]],
    [kakuhou, ["rc suppressants", "rc suppression"]],
  ] as const) {
    if (!eligible) continue;
    for (const key of targets) at(key, "applicable-racial-weakness-for-target");
    for (const e of b.selections)
      if (e.target && targets.some((t) => normalized(e.target) === t))
        at(e.target, "applicable-racial-weakness-for-target");
  }
  for (const e of exact("04.weakness-removal")) {
    const key = normalized(e.target);
    if (["sunlight", "sunlight sensitivity", "photosensitivity"].includes(key))
      neutralized.add("06.extreme-photosensitivity");
    if (["lunar compulsion", "moon"].includes(key))
      neutralized.add("06.lunar-compulsion");
  }
  add(
    has("09.hemokinesis") || has("10.blood-manipulation"),
    "blood-manipulation",
  );
  add(
    has("07.remote-control") || has("10.biomass-control"),
    "compatible-living-control",
  );
  add(
    [...own].some((id) => id.startsWith("08.") && id.endsWith("-prosthesis")),
    "compatible-prosthesis",
  );
  add(any(arata), "owned-arata", "eligible-arata-skill");
  if (any(arata)) {
    for (const id of arata.filter(has))
      for (const t of [
        id,
        catalog.choices[id].name,
        "Arata",
        "arata",
        "asset:arata",
      ])
        at(t, "owns-eligible-arata-target");
  }
  const quinques =
    exact("13.quinque-grade").length +
    [...own].filter(
      (id) => catalog.choices[id]?.groupId === "13.group-canon-quinque-catalog",
    ).length;
  const quinqueAccess =
    !hasSetting("16.no-quinques") && (quinques > 0 || has("14.ccg"));
  add(
    quinqueAccess,
    "eligible-quinque-skill",
    "eligible-quinque-engineering-skill",
  );
  add(
    quinques >= 2 && !hasSetting("16.no-quinques"),
    "multiple-compatible-quinques",
  );
  add(
    any(["12.rc-science", "14.ccg", "13.rc-supplies"]),
    "eligible-rc-biotechnology-skill",
  );
  add(has("10.byakugan"), "eligible-gentle-fist-skill");
  add(has("10.fullmetal-alchemist-alchemy"), "eligible-alchemy-skill");
  const ocularCount = eyes.filter(has).length;
  add(ocularCount, "owned-ocular-ability");
  add(ocularCount >= 2, "multiple-owned-ocular-abilities");
  add(has("10.sharingan"), "predictive-ocular-ability");
  const mangekyoRank =
    1 +
    catalog.choices["10.sharingan"].tiers.findIndex(
      (tier: { label: string }) => tier.label === "Mangekyō",
    );
  add(
    mangekyoRank > 0 &&
      exact("10.sharingan").some((e) => e.rank >= mangekyoRank),
    "eligible-mangekyo-for-target",
  );
  add(has("10.kamui") || has("10.limitless"), "owned-dimensional-power");
  const transformations = beastForms.filter(has).length;
  add(transformations, "compatible-secondary-form");
  add(
    transformations >= 2 && has("04.harmonization"),
    "multiple-owned-compatible-transformations",
  );
  add(biomassForms.filter(has).length >= 2, "multiple-biomass-forms");
  const recurringBiomass = b.selections.some(
    (e) =>
      e.id === "13.renewable-supplies" &&
      e.details?.baseItem === "13.biomass" &&
      ledger.prices.some((p: any) => p.id === e.id && p.target === e.target),
  );
  add(recurringBiomass, "viable-biomass-feedstock-route");
  add(
    any([
      "07.distributed-kakuhou",
      "07.organ-network",
      "10.distributed-biomass",
    ]),
    "compatible-distribution-mechanism",
  );
  add(has("13.dimensional-items"), "compatible-dimensional-anchor");
  add(
    any([
      "09.regeneration-transfer",
      "09.rc-transfer",
      "07.external-regeneration",
    ]),
    "owned-transferable-effect",
  );
  add(
    any([
      "09.reconstruction",
      "10.reconstruction",
      "07.emergency-reconstruction",
    ]),
    "owned-compatible-reconstruction",
  );
  add(has("11.ghost-conduit"), "viable-remote-transmutation-contact");
  add(
    has("11.sanguine-relay") || has("11.distributed-sensory-network"),
    "compatible-relay",
  );
  add(vampire, "eligible-for-blood-ancestor-goal");
  add(wolf, "eligible-for-alpha-goal");
  add(
    xian || any(["04.eternal-youth", "04.undying"]),
    "eligible-for-immortal-sage-goal",
  );
  add(
    any(["10.blacklight", "04.perfect-evolution", "05.rc-assimilation"]),
    "eligible-for-evolution-unbound-goal",
  );
  add(has("10.marvel-symbiote"), "eligible-for-perfect-symbiosis-goal");
  add(ocularCount, "eligible-for-eyes-beyond-eternity-goal");
  add(
    has("04.harmonization") || has("11.rc-biomass-integration"),
    "eligible-for-ultimate-lifeform-goal",
  );
  const timeline = timelineOrder.find((anchor) =>
    hasSetting("16.timeline-" + anchor),
  );
  const stage = timeline ? timelineOrder.indexOf(timeline) : -1;
  if (stage >= 0 && !hasSetting("16.original-story")) {
    for (const [goal, latest] of Object.entries(relevantStoryAt))
      if (
        stage <= timelineOrder.indexOf(latest) &&
        !(goal === "dragon-slayer" && hasSetting("16.story-no-dragon"))
      )
        facts.add("eligible-for-" + goal + "-goal");
    add(
      !hasSetting("16.no-artificial-ghouls"),
      "eligible-for-doctors-legacy-goal",
    );
  }
  const knownCharacters = Object.keys(profilePeriods).filter((id) =>
    profilePeriods[id].some(
      ([start, end]) =>
        stage >= timelineOrder.indexOf(start) &&
        stage <= timelineOrder.indexOf(end),
    ),
  );
  if (hasSetting("16.timeline-jack-era"))
    knownCharacters.push("01.kishou-arima");
  if (hasSetting("16.timeline-young-yomo"))
    knownCharacters.push("01.renji-yomo", "01.uta");
  // A connection can know someone before their first playable Insert snapshot.
  const authoredEra =
    hasSetting("16.timeline-custom-timeline") ||
    hasSetting("16.original-story");
  const datedStart = Object.keys(config).some(
    (id) =>
      id.startsWith("16.timeline-") &&
      id !== "16.timeline-event-offset" &&
      hasSetting(id),
  );
  const connectionStage = datedStart
    ? stage
    : timelineOrder.indexOf("beginning-of-canon");
  const contacts = new Set(
    connectionStage >= 0 || authoredEra
      ? Object.keys(profilePeriods)
      : knownCharacters,
  );
  if (
    !authoredEra &&
    stage > timelineOrder.indexOf("cochlea-rushima") &&
    !hasSetting("16.story-arima")
  )
    contacts.delete("01.kishou-arima");
  if (
    !authoredEra &&
    stage > timelineOrder.indexOf("dragon") &&
    !hasSetting("16.story-rize")
  )
    contacts.delete("01.rize-kamishiro");
  const companion = normalized(config["14.custom-companion"]);
  add(companion, "valid-companion-profile-for-selected-tier");
  const factionCandidates: string[] = [];
  for (const [id, [start, end]] of Object.entries(factionPeriods)) {
    if (
      authoredEra ||
      (connectionStage >= timelineOrder.indexOf(start) &&
        connectionStage <= timelineOrder.indexOf(end)) ||
      (["14.clowns", "14.v", "14.sunlit-garden"].includes(id) &&
        (hasSetting("16.timeline-jack-era") ||
          hasSetting("16.timeline-young-yomo")))
    )
      factionCandidates.push(id);
  }
  for (const entry of b.selections) {
    if (!entry.target) continue;
    const t = entry.target;
    if (
      /^custom:\s*\S/i.test(t) ||
      (companion && normalized(t) === companion) ||
      [...contacts].some((id) => canonId(t) === canonId(id))
    )
      at(t, "timeline-eligible-relationship-target");
  }
  for (const id of factionCandidates)
    for (const key of [id, catalog.choices[id].name])
      at(key, "valid-faction-for-target", "membership-" + id);
  for (const id of contacts)
    for (const key of [id, catalog.choices[id].name])
      at(key, "timeline-eligible-relationship-target");
  const profiles = knownCharacters.filter((id) => settings.has(id));
  const eligibleInsert = has("01.character-insert") && profiles.length === 1;
  add(eligibleInsert, "eligible-insert-profile");
  add(
    eligibleInsert && insertTiers.filter(has).length === 1,
    "selected-insert-tier",
  );
  for (const id of knownCharacters)
    for (const key of [id, catalog.choices[id].name])
      at(key, "eligible_in_selected_timeline");
  if (companion)
    at(config["14.custom-companion"], "timeline-eligible-relationship-target");
  add(
    ledger.prices.some((p: any) => p.id === "14.member-groups"),
    "valid-linked-organization-membership-or-assets",
  );
  add(
    any([
      "15.notable",
      "15.renowned",
      "15.famous",
      "15.legendary",
      "15.mythical",
    ]) && !!normalized(config["15.established-title"]),
    "eligible-established-title",
  );
  return {
    ...base,
    facts: [...facts].sort(),
    inherited: grants,
    targetFacts,
    neutralizedDrawbacks: [...neutralized].sort(),
  };
}

/** Derive context from valid ownership at this moment, including for imported saves. */
export function buildContext(b: Intent, catalog: any): Context {
  const base = baseContext(b, catalog),
    settings = draftSettings(b, catalog);
  let ctx = base;
  // Each pass adds capabilities supported by an already eligible purchase. The
  // bound is proportional to the number of purchases that can become eligible.
  for (let i = 0; i <= b.selections.length + 2; i++) {
    const ledger = evaluateBuild(b, catalog, ctx);
    const next = derive(b, catalog, settings, base, ledger);
    if (JSON.stringify(next) === JSON.stringify(ctx)) return next;
    ctx = next;
  }
  return ctx;
}

type VisibilityRule = {
  fact?: string;
  effect?: string;
  owned?: string;
  selected?: string;
  all?: VisibilityRule[];
  any?: VisibilityRule[];
  not?: VisibilityRule;
};
function relevant(
  rule: VisibilityRule | undefined,
  owned: Set<string>,
  facts: Set<string>,
): boolean {
  if (!rule) return true;
  if (rule.all) return rule.all.every((child) => relevant(child, owned, facts));
  if (rule.any) return rule.any.some((child) => relevant(child, owned, facts));
  if (rule.not) return !relevant(rule.not, owned, facts);
  if (rule.fact || rule.effect)
    return (
      facts.has(rule.fact ?? rule.effect!) ||
      owned.has(rule.fact ?? rule.effect!)
    );
  return owned.has(rule.owned ?? rule.selected ?? "");
}
const sectionEntry: Record<string, string> = {
  "01": "01.reincarnation",
  "03": "04.supernatural-species",
  "04": "03.natural-ghoul",
  "05": "03.ordinary-human",
  "06": "03.natural-ghoul",
  "07": "03.natural-ghoul",
  "08": "03.ordinary-human",
  "09": "04.supernatural-species",
  "10": "04.out-of-context-powers",
  "11": "07.rc-capacity",
  "12": "03.ordinary-human",
  "13": "13.custom-arata",
  "14": "14.ccg",
  "16": "16.manga",
  "17": "16.timeline-beginning-of-canon",
};
const hiddenUntil: Record<string, string> = {
  "01.group-insert-tiers": "01.character-insert",
  "01.group-alteration-tokens": "01.character-insert",
  "01.group-shared-character-gallery": "01.character-insert",
  "01.group-canon-research-profiles": "01.character-insert",
  "01.group-family": "01.reincarnation",
  "01.group-birth-circumstances": "01.reincarnation",
  "03.group-supernatural-lineage": "04.supernatural-species",
  "14.group-ccg-rank": "14.ccg",
};
const subtree: Record<string, string> = {
  "10.group-blacklight": "10.blacklight",
  "10.group-ajin": "10.ajin",
  "10.group-blood-manipulation": "10.blood-manipulation",
  "10.group-alchemy": "10.fullmetal-alchemist-alchemy",
};
const parentsByChoice: Record<string, string> = {
  "07.full-kakuja": "07.half-kakuja",
  "07.mastered-kakuja": "07.full-kakuja",
  "07.dragon": "07.mastered-kakuja",
  "07.controlled-dragon": "07.dragon",
  "07.dragon-form-and-progression": "07.dragon",
  "10.amaterasu": "10.sharingan",
  "10.kagutsuchi": "10.sharingan",
  "10.tsukuyomi": "10.sharingan",
  "10.kamui": "10.sharingan",
  "10.kotoamatsukami": "10.sharingan",
  "10.ohirume": "10.sharingan",
  "10.susanoo": "10.sharingan",
  "10.custom-mangekyo-technique": "10.sharingan",
  "10.byakugan-upgrades": "10.byakugan",
  "10.infinity": "10.limitless",
  "10.blue": "10.limitless",
  "10.red": "10.limitless",
  "10.purple": "10.limitless",
  "10.automatic-infinity": "10.limitless",
  "13.mask-creator": "13.mask",
  "13.arata-creator": "13.custom-arata",
};
/** Report only the parent of an unrelated branch. Visible cards are evaluated separately for purchase eligibility. */
export function branchGate(
  row: {
    id: string;
    section: string;
    groupId: string;
    visibleWhen?: VisibilityRule | null;
    requires?: VisibilityRule | null;
    conflicts?: VisibilityRule | null;
  },
  build: Intent,
  ownedIds: string[],
  knownFacts: string[],
): string {
  if (build.ignoreRequirements && build.difficulty === "creative") return "";
  const { id, section, groupId } = row,
    owned = new Set(ownedIds),
    facts = new Set(knownFacts);
  if (owned.has(id)) return "";
  if (
    groupId === "14.group-custom-organization" &&
    !["14.custom-organization", "14.member-groups"].includes(id) &&
    !owned.has("14.custom-organization")
  )
    return "14.custom-organization";
  if (id === "00.ignore-requirements")
    return build.difficulty === "creative" ? "" : "00.creative";
  if (section === "10" && !owned.has("04.out-of-context-powers"))
    return "04.out-of-context-powers";
  const parent =
    hiddenUntil[groupId] ?? subtree[groupId] ?? parentsByChoice[id];
  if (parent && id !== parent && !owned.has(parent)) return parent;
  if (id === "07.evolution-route")
    return facts.has("eligible-ghoul-physiology") ? "" : "03.natural-ghoul";
  if (
    section === "08" &&
    row.requires?.fact === "compatible-quinx" &&
    !owned.has("03.quinx")
  )
    return "03.quinx";
  if (id === "06.lunar-compulsion" && !owned.has("03.werewolf"))
    return "03.werewolf";
  if (id === "06.biomass-hunger" && !owned.has("10.blacklight"))
    return "10.blacklight";
  if (id === "06.blood-frenzy" && !facts.has("compatible-vampire"))
    return "03.vampire";
  if (id === "06.extreme-photosensitivity" && !facts.has("compatible-vampire"))
    return "03.vampire";
  if (id === "10.spatial-development" && !facts.has("owned-dimensional-power"))
    return "10.limitless";
  if (
    section === "13" &&
    (groupId.includes("quinque") ||
      row.conflicts?.fact === "world-without-quinques") &&
    build.configurations?.["16.no-quinques"]
  )
    return "16.no-quinques";
  if (
    section === "16" &&
    groupId === "16.group-crossover-presence" &&
    !build.configurations?.["16.crossover-inclusion"] &&
    !owned.has("16.crossover-inclusion")
  )
    return "16.crossover-inclusion";
  if (row.visibleWhen && !relevant(row.visibleWhen, owned, facts))
    return row.visibleWhen.owned ?? sectionEntry[section] ?? "03.natural-ghoul";
  return "";
}
