import { readForms, type Forms } from "./forms";
import raw from "./data/catalog.json";
import { buildContext, branchGate } from "./context";
import sections from "./data/sections.json";
import { evaluateBuild } from "./data/evaluate-build.mjs";

export { sections };
export type Row = {
  id: string;
  name: string;
  section: string;
  groupId: string;
  description: string;
  price: number | null;
  sourceDisplay: string | null;
  currency: string | null;
  activePurchase: boolean;
  priceKind: string;
  tierFamily?: string;
  familyRank?: number;
  tiers: { amount: number; label?: string | number; detail?: string }[] | null;
  requires: any;
  visibleWhen: any;
  conflicts: any;
  formula?: string;
  targetKind?: string | null;
  kind: string;
  requiresDefinition?: string | null;
  evidence?: string;
  configuration?: any;
  coverage?: { track: string; rank: number }[];
  includeChoices?: string[];
  effectKey?: string;
  guideSource?: string;
  companionCyoa?: { title: string; url: string };
  workingBenchmark?: boolean;
};
export type Pic = {
  file: string;
  ids: string[];
  title: string;
  creator: string;
  url: string;
  permission: string;
  alt: string;
  position?: string;
};
export const rows: Record<string, Row> = raw.choices;
export const budgets: Record<
  string,
  {
    CP: number | string;
    RP: number | string;
    caps: { CP: number | string; RP: number | string };
  }
> = raw.budgets;
export const types = ["07.ukaku", "07.koukaku", "07.rinkaku", "07.bikaku"];
export const extraKagune = "07.additional-distinct-kagune-type";
export const unrestrictedKagune = "04.unrestricted-kagune";
export type Purchase = {
  id: string;
  rank: number;
  target?: string;
  quantity?: number;
  details?: Record<string, string | number>;
};
export type Portrait = {
  tint: string;
  light: number;
  framing: number;
  pan: number;
  caption: string;
};
export type Build = {
  version: 1;
  difficultyChosen: boolean;
  name: string;
  difficulty: string;
  selections: Purchase[];
  kagune: string;
  kaguneForms?: Forms;
  originalCharacters?: { name: string; profile: string }[];
  notes: string;
  ignoreRequirements: boolean;
  trades: { direction: string; quantity: number }[];
  configurations: Record<string, string>;
  portraits: Record<string, Portrait>;
};
export const canvasDefaults: Portrait = {
  tint: "#a52446",
  light: 100,
  framing: 100,
  pan: 50,
  caption: "",
};
export const fresh = (): Build => ({
  version: 1,
  difficultyChosen: false,
  name: "Untitled build",
  difficulty: "normal",
  selections: [],
  kagune: "",
  notes: "",
  ignoreRequirements: false,
  trades: [],
  configurations: {
    "16.manga": "Manga",
    "16.timeline-beginning-of-canon": "Beginning of Canon",
  },
  portraits: {},
});
export function normalizeTarget(id: string, target: string) {
  const name = target.trim().replace(/\s+/g, " ");
  if (rows[id]?.targetKind === "eye") return name.toLowerCase();
  if (rows[id]?.targetKind === "faction")
    return (
      Object.values(rows).find(
        (row) =>
          row.targetKind === "faction" &&
          row.id !== "14.faction-rank" &&
          [row.name.toLowerCase(), row.id].includes(name.toLowerCase()),
      )?.id ?? name
    );
  if (id === extraKagune)
    return (
      types.find(
        (type) =>
          type.toLowerCase() === name.toLowerCase() ||
          rows[type].name.toLowerCase() === name.toLowerCase(),
      ) ?? name
    );
  if (rows[id]?.targetKind !== "character" || !name) return name;
  const cleaned = name.replace(/^custom:\s*/i, "");
  if (!cleaned) return "";
  const canon = Object.values(rows).find(
    (row) =>
      row.section === "01" &&
      row.kind === "reference" &&
      [row.id.toLowerCase(), row.name.toLowerCase()].includes(
        cleaned.toLowerCase(),
      ),
  );
  return /^custom:/i.test(name) || !canon ? "custom:" + cleaned : canon.id;
}
export const targetLabel = (id: string) =>
  rows[id]?.name ?? id.replace(/^custom:\s*/i, "");
export const identity = (p: { id: string; target?: string }) =>
  JSON.stringify([p.id, normalizeTarget(p.id, p.target ?? "").toLowerCase()]);
export const points = (v: number | string) =>
  v === Infinity || v === "unlimited" ? "∞" : String(v);
export function tierLabel(row: Row, rank: number) {
  const label = row.tiers?.[rank - 1]?.label;
  return typeof label === "number"
    ? "¥" + label.toLocaleString("en-US")
    : (label ?? row.name);
}
export function usesPerkScale(row: Row) {
  return (
    !!row.tiers &&
    [
      "05.group-general-physical-perks",
      "05.group-general-mental-perks",
      "05.group-talents",
    ].includes(row.groupId)
  );
}
export function coveringPackage(row: Row, owned: readonly string[]) {
  let match: { rank: number; name: string } | undefined;
  for (const id of owned) {
    const pkg = rows[id];
    const benefit = pkg?.coverage?.find((track) => track.track === row.id);
    if (benefit && benefit.rank > (match?.rank ?? 0))
      match = { rank: benefit.rank, name: pkg.name };
  }
  return match;
}
export const family = (r: Row) => r.groupId.split("-")[1];
export const hasOrgan = (ids: string[]) =>
  ids.some(
    (id) => id === "03.quinx" || rows[id]?.groupId === "03.group-ghoul-lineage",
  );
export function primaryKagune(build: Build, owned: readonly string[]) {
  return owned.includes("03.oggai") && !build.ignoreRequirements
    ? "07.rinkaku"
    : build.kagune;
}
export function availableKagune(
  build: Build,
  state: ReturnType<typeof evaluate>,
) {
  if (state.owned.includes(unrestrictedKagune)) return types;
  const acquired = state.eligibleSelections
    .filter((p) => p.id === extraKagune)
    .map((p) => p.target);
  return [...new Set([primaryKagune(build, state.owned), ...acquired])].filter(
    (id) => types.includes(id),
  );
}
export const isConfig = (r: Row) =>
  r.section === "16" ||
  (!r.activePurchase && r.section !== "00" && !types.includes(r.id));
export const quality = [
  "Ordinary",
  "Trained",
  "Veteran",
  "Elite",
  "Exceptional",
  "Legendary",
];
export const species = Object.keys(raw.groups);
export const supplies = [
  "13.ghoul-food",
  "13.synthetic-food",
  "13.blood",
  "13.biomass",
  "13.rc-supplies",
  "13.ordinary-provisions",
];
const configsExclusive = [
  "16.group-location",
  "16.group-timeline-anchors",
  "16.group-crossover-presence",
  "16.group-story-momentum",
];
function configGroup(r: Row) {
  if (r.id === "16.timeline-event-offset") return "";
  if (configsExclusive.includes(r.groupId)) return r.groupId;
  if (["16.manga", "16.anime", "16.expanded-au"].includes(r.id))
    return "continuity";
  if (r.kind === "reference" && r.section === "01") return "insert-character";
  if (
    [
      "15.undiscovered",
      "15.rumored",
      "15.partially-identified",
      "15.publicly-identified",
    ].includes(r.id)
  )
    return "exposure";
  return "";
}
export function configure(b: Build, r: Row, value: string | null) {
  const c = { ...b.configurations },
    group = configGroup(r);
  if (value && group)
    for (const id of Object.keys(c))
      if (rows[id] && configGroup(rows[id]) === group) delete c[id];
  if (value) c[r.id] = value.slice(0, 2400);
  else delete c[r.id];
  return { ...b, configurations: c };
}
export function parseBuild(source: string): Build {
  const input = JSON.parse(source);
  if (
    input?.version !== 1 ||
    !Object.hasOwn(budgets, input.difficulty) ||
    !Array.isArray(input.selections) ||
    input.selections.length > 3000
  )
    throw Error("Invalid build.");
  const b = fresh();
  b.name = String(input.name ?? b.name).slice(0, 90);
  b.difficulty = input.difficulty;
  b.difficultyChosen = input.difficultyChosen !== false;
  b.notes = String(input.notes ?? "").slice(0, 2000);
  b.ignoreRequirements =
    b.difficultyChosen &&
    b.difficulty === "creative" &&
    input.ignoreRequirements === true;
  b.kagune = types.includes(input.kagune) ? input.kagune : "";
  if (input.kaguneForms) b.kaguneForms = readForms(input.kaguneForms);
  if (Array.isArray(input.originalCharacters)) {
    const names = new Set<string>();
    b.originalCharacters = input.originalCharacters
      .slice(0, 3000)
      .flatMap((person: any) => {
        if (typeof person?.name !== "string") return [];
        const name = person.name.trim().replace(/\s+/g, " ").slice(0, 93);
        if (!name || names.has(name.toLowerCase())) return [];
        names.add(name.toLowerCase());
        return [
          {
            name,
            profile:
              typeof person.profile === "string"
                ? person.profile.slice(0, 500)
                : "",
          },
        ];
      });
  }
  const seen = new Set<string>();
  for (const p of input.selections) {
    // The old general learning multiplier had four paid ranks. Keep the perk and refund the difference.
    if (
      p?.id === "05.fast-learner" &&
      Number.isInteger(p.rank) &&
      p.rank >= 2 &&
      p.rank <= 4
    )
      p.rank = 1;
    if (
      !p ||
      !Object.hasOwn(rows, p.id) ||
      !rows[p.id].activePurchase ||
      !Number.isInteger(p.rank) ||
      p.rank < 1 ||
      p.rank > (rows[p.id].tiers?.length ?? 1)
    )
      throw Error("Invalid purchase.");
    const r = rows[p.id];
    if (
      r.targetKind
        ? typeof p.target !== "string" ||
          !p.target.trim() ||
          p.target.length > 100
        : !!p.target
    )
      throw Error("Invalid target.");
    if (
      p.quantity != null &&
      (!Number.isSafeInteger(p.quantity) ||
        p.quantity < 1 ||
        p.quantity > 100000)
    )
      throw Error("Invalid quantity.");
    const key = identity(p);
    if (seen.has(key)) {
      // Older editors accepted both the faction name and its catalog ID as separate targets.
      const prior =
        r.targetKind === "faction" &&
        b.selections.find((item) => identity(item) === key);
      if (!prior) throw Error("Duplicate purchase.");
      prior.rank = Math.max(prior.rank, p.rank);
      continue;
    }
    seen.add(key);
    const item: Purchase = { id: p.id, rank: p.rank };
    if (p.target) item.target = normalizeTarget(p.id, p.target);
    if (p.quantity) item.quantity = p.quantity;
    if (r.formula === "member-group") {
      if (
        !species.includes(p.details?.species) ||
        !Number.isInteger(p.details.quality) ||
        !quality[p.details.quality - 1]
      )
        throw Error("Invalid roster.");
      item.details = { species: p.details.species, quality: p.details.quality };
    }
    if (r.formula === "renewable-supply") {
      if (
        !supplies.includes(p.details?.baseItem) ||
        !["monthly", "weekly", "daily"].includes(p.details?.cadence)
      )
        throw Error("Invalid supply.");
      item.details = {
        baseItem: p.details.baseItem,
        cadence: p.details.cadence,
      };
    }
    if (isConfig(r)) b.configurations[r.id] = r.name;
    else b.selections.push(item);
  }
  if (
    !Array.isArray(input.trades) ||
    input.trades.length > 5000 ||
    input.trades.some(
      (t: any) =>
        !t ||
        !["CPtoRP", "RPtoCP"].includes(t.direction) ||
        !Number.isSafeInteger(t.quantity) ||
        t.quantity < 1 ||
        t.quantity > 100000,
    )
  )
    throw Error("Invalid exchanges.");
  b.trades = input.trades.map((t: any) => ({
    direction: t.direction,
    quantity: t.quantity,
  }));
  if (input.configurations) {
    b.configurations = {};
    for (const [id, v] of Object.entries(input.configurations)) {
      if (!Object.hasOwn(rows, id) || typeof v !== "string" || v.length > 2400)
        throw Error("Invalid configuration.");
      if (v) b.configurations[id] = v;
    }
  }
  for (const [id, v] of Object.entries(input.portraits ?? {})) {
    if (!Object.hasOwn(rows, id) || !v || typeof v !== "object") continue;
    const x = v as Portrait;
    if (
      !/^#[0-9a-f]{6}$/i.test(x.tint) ||
      ![x.light, x.framing, x.pan].every(Number.isFinite)
    )
      continue;
    b.portraits[id] = {
      tint: x.tint,
      light: Math.max(60, Math.min(140, x.light)),
      framing: Math.max(100, Math.min(160, x.framing)),
      pan: Math.max(0, Math.min(100, x.pan)),
      caption: String(x.caption ?? "").slice(0, 500),
    };
  }
  return b;
}
function compute(b: Build) {
  const context = buildContext(b, raw);
  const result = evaluateBuild(b, raw, context);
  return { ...result, balance: result.balance as Record<string, number> };
}
const cache = new WeakMap<Build, ReturnType<typeof compute>>();
export function evaluate(b: Build) {
  const hit = cache.get(b);
  if (hit) return hit;
  const value = compute(b);
  cache.set(b, value);
  return value;
}
export function hidden(r: Row, b: Build, state: ReturnType<typeof evaluate>) {
  if (r.id === "00.ignore-requirements") return b.difficulty !== "creative";
  return Boolean(branchGate(r, b, state.owned, state.facts));
}
export function toggle(
  b: Build,
  r: Row,
  rank = 1,
  extra: Partial<Purchase> = {},
  removeEqual = true,
): Build {
  if (r.id === "00.ignore-requirements")
    return b.difficultyChosen && b.difficulty === "creative"
      ? { ...b, ignoreRequirements: !b.ignoreRequirements }
      : b;
  if (r.section === "00")
    return {
      ...b,
      difficultyChosen: true,
      difficulty: r.id.slice(3),
      ignoreRequirements: false,
      trades: r.id === "00.creative" ? [] : b.trades,
    };
  if (types.includes(r.id)) {
    const current = evaluate(b);
    const primary = primaryKagune(b, current.owned);
    if (current.owned.includes(unrestrictedKagune)) return b;
    const fixedPrimary =
      current.owned.includes("03.oggai") && !b.ignoreRequirements;
    if (primary === r.id) {
      if (fixedPrimary || availableKagune(b, current).length > 1) return b;
      return { ...b, kagune: "" };
    }
    if (
      primary &&
      (b.ignoreRequirements || current.satisfies(rows[extraKagune].requires))
    )
      return toggle(b, rows[extraKagune], 1, { target: r.id });
    return fixedPrimary ? b : { ...b, kagune: r.id };
  }
  if (isConfig(r))
    return configure(b, r, b.configurations[r.id] ? null : r.name);
  const item: Purchase = { ...extra, id: r.id, rank };
  const old = b.selections.find((p) => identity(p) === identity(item));
  let rest = b.selections.filter((p) => identity(p) !== identity(item));
  if (old?.rank === rank && removeEqual) return { ...b, selections: rest };
  const multi = b.selections.some((p) =>
    ["04.mary-sue", "04.hybridization"].includes(p.id),
  );
  rest = rest.filter((p) => {
    const other = rows[p.id];
    if (r.section === "03" && other.section === "03" && !multi) return false;
    if (
      r.tierFamily &&
      r.tierFamily === other.tierFamily &&
      p.target === item.target
    )
      return false;
    return !(
      r.groupId === other.groupId &&
      [
        "01.group-incarnation",
        "01.group-birth-circumstances",
        "01.group-family",
        "01.group-insert-tiers",
        "02.group-attractiveness",
      ].includes(r.groupId)
    );
  });
  return { ...b, selections: [...rest, item] };
}
export function cleanChange(b: Build) {
  let next = b;
  for (let pass = 0; pass < 12; pass++) {
    const result = evaluate(next);
    const invalid = new Set(
      result.issues
        .filter((i: any) => i.id && i.reason !== "drawback-neutralized")
        .map((i: any) => identity(i)),
    );
    const selections = next.selections.filter(
      (p) =>
        !invalid.has(identity(p)) &&
        (p.id !== extraKagune ||
          (types.includes(p.target ?? "") &&
            p.target !== primaryKagune(next, result.owned))) &&
        (!(
          rows[p.id].groupId === "14.group-custom-organization" &&
          !["14.custom-organization", "14.member-groups"].includes(p.id)
        ) ||
          result.owned.includes("14.custom-organization") ||
          next.ignoreRequirements) &&
        (!rows[p.id].groupId.endsWith("group-insert-tiers") ||
          result.facts.includes("eligible-insert-profile") ||
          next.ignoreRequirements),
    );
    const configurations = { ...next.configurations };
    for (const id of Object.keys(configurations)) {
      const r = rows[id];
      if (r.section === "16") continue;
      if (!isConfig(r)) {
        if (
          r.evidence !== "release-balance" &&
          !selections.some((p) => p.id === id)
        )
          delete configurations[id];
        continue;
      }
      if (
        (r.section === "01" &&
          r.kind === "reference" &&
          !result.satisfies(r.requires, r.id) &&
          !next.ignoreRequirements) ||
        hidden(r, next, result) ||
        (!next.ignoreRequirements &&
          r.kind === "control" &&
          id !== "07.evolution-route" &&
          !result.satisfies(r.requires))
      )
        delete configurations[id];
    }
    let kagune =
      hasOrgan(result.owned) || next.ignoreRequirements ? next.kagune : "";
    if (
      !next.ignoreRequirements &&
      result.owned.includes("03.oggai") &&
      kagune !== "07.rinkaku"
    )
      kagune = "";
    if (
      selections.length === next.selections.length &&
      Object.keys(configurations).length ===
        Object.keys(next.configurations).length &&
      kagune === next.kagune
    )
      return next;
    next = { ...next, selections, configurations, kagune };
  }
  return next;
}
export function describeRule(
  rule: any,
  satisfied: (r: any) => boolean,
): string {
  if (!rule || satisfied(rule)) return "";
  if (rule.all || rule.any)
    return (rule.all ?? rule.any)
      .map((r: any) => describeRule(r, satisfied))
      .filter(Boolean)
      .join(rule.all ? " and " : " or ");
  if (rule.not) return "without " + describeRule(rule.not, () => false);
  const id =
    rule.owned ?? rule.selected ?? rule.effect ?? rule.fact ?? "eligible build";
  const factLabels: Record<string, string> = {
    "eligible-kakuja-evolution-route": "a Kakuja evolution route",
    eligible_in_selected_timeline:
      "an era in which this character is available",
    "timeline-eligible-relationship-target":
      "a character available in your timeline or an original character",
    functioning_kakuhou: "a functioning kakuhou",
    "compatible-kakuhou": "a compatible kakuhou",
    "can-launch-kagune-projectiles":
      "Ukaku (Kagune Types) or Concentrated Projection (Kakuja Special Evolutions)",
    "flight-capable-morphology": "a flight-capable Ukaku form",
    "eligible-ghoul-physiology":
      "a Ghoul or eligible One-Eyed Ghoul in Species",
    "compatible-rc-physiology": "a species or implant with an RC reserve",
    "owned-kakuja": "Half-Kakuja or a higher Kakuja tier",
    "extraordinary-evolution-route": "Perfect Evolution in Cheats",
    "multiple-available-kagune-types": "two or more selected Kagune types",
    "compatible-vampire-mechanism": "a Vampire species",
    "owned-vampire-conversion": "Vampire or Greater Vampire in Species",
    "compatible-werewolf-mechanism": "Werewolf in Species",
    "compatible-xian-mechanism": "Xian in Species",
    "compatible-quinx": "Quinx in Species",
    "eligible-mangekyo-for-target": "the Mangekyō on this eye",
    "compatible-enhancement-recipient": "compatible human or Quinx physiology",
    "eligible-established-title": "Notable or higher recognition and a title",
  };
  return (
    (rows[id]?.name ?? factLabels[id] ?? String(id).replace(/[-_]/g, " ")) +
    (rule.rank
      ? " · " +
        (rows[id]?.tiers?.[rule.rank - 1]?.label ??
          "minimum development " + rule.rank)
      : "")
  );
}
export function ruleLinks(
  rule: any,
  satisfied: (rule: any) => boolean = () => false,
): string[] {
  if (!rule || satisfied(rule)) return [];
  if (rule.all || rule.any)
    return (rule.all ?? rule.any).flatMap((child: any) =>
      ruleLinks(child, satisfied),
    );
  const factLinks: Record<string, string> = {
    "eligible-kakuja-evolution-route": "07.evolution-route",
    functioning_kakuhou: "03.natural-ghoul",
    "compatible-kakuhou": "03.natural-ghoul",
    "can-launch-kagune-projectiles": "07.ukaku",
    "flight-capable-morphology": "07.ukaku",
    "owned-kakuja": "07.half-kakuja",
    "extraordinary-evolution-route": "04.perfect-evolution",
    "multiple-available-kagune-types": "07.ukaku",
    "compatible-quinx": "03.quinx",
    eligible_in_selected_timeline: "16.timeline-beginning-of-canon",
  };
  const id = rule.owned ?? rule.selected ?? rule.effect ?? factLinks[rule.fact];
  return rows[id] ? [id] : [];
}
