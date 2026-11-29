import { styles, type Kind } from "./forms";
import { useId } from "react";
import { ChevronRight, Download, FolderOpen } from "lucide-react";
import {
  availableKagune,
  describeRule,
  extraKagune,
  identity,
  points,
  primaryKagune,
  quality,
  rows,
  sections,
  targetLabel,
  tierLabel,
  unrestrictedKagune,
} from "./domain";
import type { Build, evaluate, Pic, Purchase, Row } from "./domain";
import { fieldText, media } from "./edition";
import "./build-sheet.css";

type Ledger = ReturnType<typeof evaluate>;
type Benefit = { name: string; description: string };
type Entry = {
  key: string;
  row: Row;
  rank?: number;
  meta: string[];
  notes: string[];
  included?: Benefit[];
};
type SheetIssue = {
  id?: string;
  target?: string;
  currency?: string;
  amount?: number;
  reason: string;
  rule?: Row["requires"];
};

function describeIssue(issue: SheetIssue, ledger: Ledger) {
  const name = issue.id && rows[issue.id]?.name;
  const subject = name
    ? [name, issue.target && targetLabel(issue.target)]
        .filter(Boolean)
        .join(" · ")
    : "";
  const requirement =
    issue.rule &&
    describeRule(issue.rule, (rule) => ledger.satisfies(rule, issue.target));
  const reasons: Record<string, string> = {
    "missing-requirement": requirement
      ? "Needs " + requirement
      : "A prerequisite is missing",
    "exclusive-selection": "Conflicts with another selected choice",
    "conflict-or-invalidated-requirement":
      "A conflict or a missing prerequisite prevents this choice",
    "drawback-neutralized":
      "Another choice removes the drawback, so it contributes no points",
    "formula-input-unresolved-or-invalid":
      "The selected options could not be priced",
  };
  const message =
    issue.reason === "insufficient-budget"
      ? Math.abs(issue.amount ?? 0) + " " + issue.currency + " short"
      : (reasons[issue.reason] ?? issue.reason.replaceAll("-", " "));
  return subject ? subject + " · " + message : message;
}

function packageBenefits(row: Row): Benefit[] {
  return [
    ...(row.coverage ?? []).flatMap(({ track, rank }) => {
      const benefit = rows[track];
      return benefit
        ? [
            {
              name: benefit.name + " · " + tierLabel(benefit, rank),
              description:
                benefit.tiers?.[rank - 1]?.detail ?? benefit.description,
            },
          ]
        : [];
    }),
    ...(row.includeChoices ?? []).flatMap((id) =>
      rows[id]
        ? [
            {
              name: rows[id].name,
              description: rows[id].description,
            },
          ]
        : [],
    ),
  ];
}

function purchaseDetails(purchase: Purchase): string[] {
  const detail = purchase.details;
  if (!detail) return [];
  if (purchase.id === "13.renewable-supplies") {
    const item = rows[String(detail.baseItem)]?.name;
    return [
      item,
      typeof detail.cadence === "string" ? detail.cadence + " delivery" : "",
    ].filter(Boolean);
  }
  if (purchase.id === "14.member-groups") {
    const species = String(detail.species ?? "").replaceAll("-", " ");
    const training = quality[Number(detail.quality) - 1];
    return [
      species && "Physiology · " + species,
      training && "Training · " + training,
    ].filter(Boolean);
  }
  return [];
}

function assembleSheet(
  build: Build,
  ledger: Ledger,
  gaps: string[],
  pending: string[],
) {
  const eligible = new Set(ledger.eligibleSelections.map(identity));
  const totals = new Map<string, number>();
  for (const line of ledger.prices) {
    const key = identity(line);
    totals.set(key, (totals.get(key) ?? 0) + line.amount);
  }
  const neutralized = new Set(
    ledger.issues
      .filter((i: SheetIssue) => i.id && i.reason === "drawback-neutralized")
      .map((i) => identity({ id: i.id!, target: i.target })),
  );
  const entries: Entry[] = [];
  const configNotes = (row: Row) => {
    const value = fieldText(build, row.id);
    return value && value !== row.name ? [value] : [];
  };
  const primary = primaryKagune(build, ledger.owned);
  const allTypes = ledger.owned.includes(unrestrictedKagune);
  const extraTypes = new Map(
    build.selections
      .filter((p) => p.id === extraKagune && p.target)
      .map((p) => [p.target!, p]),
  );
  const kaguneTypes = new Set(availableKagune(build, ledger));
  const purchased = new Set(build.selections.map((p) => p.id));
  const difficulty = build.difficultyChosen
    ? rows["00." + build.difficulty]
    : undefined;
  if (difficulty) {
    entries.push({ key: difficulty.id, row: difficulty, notes: [], meta: [] });
  }
  for (const p of build.selections) {
    const key = identity(p);
    const row = rows[p.id];
    if (!row || (p.id === extraKagune && p.target && kaguneTypes.has(p.target)))
      continue;
    const sticker = row.tiers?.[p.rank - 1]?.amount ?? row.price ?? 0;
    const cost = !eligible.has(key)
      ? "Inactive"
      : neutralized.has(key)
        ? "No award applied"
        : sticker < 0
          ? "Award up to " + -sticker + " " + row.currency
          : row.currency
            ? (totals.get(key) ?? 0) + " " + row.currency
            : "Selected";
    entries.push({
      key,
      row,
      rank: p.rank,
      meta: [
        ...(row.tiers ? [tierLabel(row, p.rank)] : []),
        ...(p.target ? [targetLabel(p.target)] : []),
        ...(p.quantity && p.quantity > 1 ? ["Quantity " + p.quantity] : []),
        cost,
      ],
      notes: [
        ...configNotes(row),
        ...purchaseDetails(p),
        ...(row.targetKind === "character" && p.target?.startsWith("custom:")
          ? (build.originalCharacters ?? [])
              .filter(
                (person) =>
                  person.name.toLowerCase() ===
                    targetLabel(p.target!).toLowerCase() && person.profile,
              )
              .map((person) => person.profile)
          : []),
      ],
      included: eligible.has(key) ? packageBenefits(row) : [],
    });
  }
  for (const id of Object.keys(build.configurations)) {
    const row = rows[id];
    if (!row || purchased.has(id)) continue;
    entries.push({
      key: id,
      row,
      notes: configNotes(row),
      meta:
        row.activePurchase && row.evidence === "release-balance"
          ? ["Saved draft"]
          : pending.includes(id)
            ? ["Pricing pending"]
            : [],
    });
  }
  for (const id of kaguneTypes) {
    const p = extraTypes.get(id);
    const cost = allTypes
      ? "Included with Unrestricted Kagune"
      : id === primary
        ? "Starting Kagune"
        : (p ? (totals.get(identity(p)) ?? 0) : 0) + " CP";
    const kind = rows[id].name as Kind;
    const form = build.kaguneForms?.[kind];
    const notes = form
      ? [
          styles[kind][form.style] +
            " silhouette · " +
            form.count +
            " visible appendages · " +
            form.length +
            "% length scale",
          "Tissue " +
            form.color +
            " · Veins " +
            form.accent +
            " · Gloss " +
            form.finish +
            "% · Spread " +
            form.spread +
            "% · Tip curve " +
            form.curl,
        ]
      : [];
    entries.push({ key: id, row: rows[id], meta: [cost], notes });
  }
  const order = new Map(Object.keys(rows).map((id, index) => [id, index]));
  entries.sort(
    (a, b) => (order.get(a.row.id) ?? 0) - (order.get(b.row.id) ?? 0),
  );
  const groups = sections
    .map((section) => ({
      ...section,
      entries: entries.filter((entry) => entry.row.section === section.id),
    }))
    .filter((group) => group.entries.length);
  const warnings = [
    ...gaps,
    ...ledger.issues.map((issue: SheetIssue) => describeIssue(issue, ledger)),
    ...(pending.length
      ? ["Pricing pending · " + pending.map((id) => rows[id].name).join(", ")]
      : []),
  ];
  return {
    groups,
    warnings,
    profile: [
      difficulty?.name ?? "Difficulty unset",
      ...build.selections
        .filter((p) => p.id.startsWith("03.") && eligible.has(identity(p)))
        .map((p) => rows[p.id].name),
    ],
    totals: [
      {
        label: "Remaining",
        cp: points(ledger.balance.CP),
        rp: points(ledger.balance.RP),
      },
      {
        label: "Spent",
        cp: points(ledger.spending.CP),
        rp: points(ledger.spending.RP),
      },
      {
        label: "Awards applied",
        cp: points(ledger.rewards.CP.eligible + ledger.rewards.CP.origin),
        rp: points(ledger.rewards.RP.eligible + ledger.rewards.RP.origin),
      },
      ...(build.trades.length
        ? [
            {
              label: "Exchange",
              cp: points(ledger.exchange.CP),
              rp: points(ledger.exchange.RP),
            },
          ]
        : []),
    ],
  };
}

type Sheet = ReturnType<typeof assembleSheet>;

function selectedTier(entry: Entry) {
  const detail = entry.rank ? entry.row.tiers?.[entry.rank - 1]?.detail : "";
  return detail === entry.row.description ? undefined : detail;
}

function sheetText(build: Build, sheet: Sheet) {
  const lines = [
    build.name || "Untitled build",
    sheet.profile.join(" · "),
    ...sheet.totals.map(
      (total) => total.label + " · " + total.cp + " CP / " + total.rp + " RP",
    ),
  ];
  if (sheet.warnings.length)
    lines.push(
      "",
      "Build notes",
      ...sheet.warnings.map((warning) => "- " + warning),
    );
  for (const group of sheet.groups) {
    lines.push("", group.id + " " + group.title, "");
    for (const entry of group.entries) {
      lines.push(
        [entry.row.name, ...entry.meta].join(" · "),
        entry.row.description,
      );
      const tier = selectedTier(entry);
      if (tier) lines.push(tier);
      if (entry.row.workingBenchmark) lines.push("Uses CYOA benchmarks.");
      lines.push(...entry.notes);
      for (const benefit of entry.included ?? [])
        lines.push(
          "  Included · " + benefit.name + " — " + benefit.description,
        );
      lines.push("");
    }
    if (group.id === "07" && build.notes)
      lines.push("Kagune appearance notes", build.notes, "");
  }
  return lines.join("\n").trimEnd() + "\n";
}

export function BuildSheet({
  build,
  ledger,
  pics,
  gaps,
  pending,
  onRename,
  onLibrary,
  onDraft,
  onExport,
  onChoice,
}: {
  build: Build;
  ledger: Ledger;
  pics: Record<string, Pic>;
  gaps: string[];
  pending: string[];
  onRename: (name: string) => void;
  onLibrary: () => void;
  onDraft: () => void;
  onExport: (text: string) => void;
  onChoice: (row: Row) => void;
}) {
  const sheet = assembleSheet(build, ledger, gaps, pending);
  const indexId = useId();
  return (
    <div className="build-sheet">
      <section className="dossier-overview" aria-label="Build overview">
        <label className="dossier-name">
          Build name
          <input
            maxLength={90}
            value={build.name}
            onChange={(event) => onRename(event.target.value)}
          />
        </label>
        <p className="dossier-profile">{sheet.profile.join(" · ")}</p>
        <div className="dossier-budget" aria-label="Point ledger">
          {sheet.totals.map((total) => (
            <div key={total.label}>
              <span>{total.label}</span>
              <strong>
                {total.cp} <small>CP</small>
                <i aria-hidden="true">/</i>
                {total.rp} <small>RP</small>
              </strong>
            </div>
          ))}
        </div>
        <div className="actions dossier-actions">
          <button
            className="primary"
            onClick={() => onExport(sheetText(build, sheet))}
          >
            <Download size={16} />
            {sheet.warnings.length ? "Export draft sheet" : "Export sheet"}
          </button>
          <button
            className="subtle"
            onClick={onDraft}
            title="Export editable JSON draft"
          >
            Export draft
          </button>
          <button className="subtle" onClick={onLibrary}>
            <FolderOpen size={16} /> Build library
          </button>
        </div>
      </section>
      {sheet.warnings.length > 0 && (
        <aside className="dossier-warnings" aria-label="Build notes">
          <h3>Build notes</h3>
          <ul>
            {sheet.warnings.map((warning, i) => (
              <li key={i}>{warning}</li>
            ))}
          </ul>
        </aside>
      )}
      {sheet.groups.length > 1 && (
        <nav className="dossier-index" aria-label="Build sheet chapters">
          {sheet.groups.map((group) => (
            <a
              key={group.id}
              href={"#" + indexId + group.id}
              onClick={(event) => {
                event.preventDefault();
                const heading = document.getElementById(indexId + group.id);
                heading?.scrollIntoView({ block: "start" });
                heading?.focus({ preventScroll: true });
              }}
            >
              {group.title}
            </a>
          ))}
        </nav>
      )}
      {!sheet.groups.length && (
        <p>Your choices will appear here as you make them.</p>
      )}
      {sheet.groups.map((group) => (
        <section className="dossier-section" key={group.id}>
          <h3 id={indexId + group.id} tabIndex={-1}>
            {group.title}
          </h3>
          {group.entries.map((entry) => {
            const art =
              (entry.rank
                ? pics[entry.row.id + "@" + entry.rank]
                : undefined) ?? pics[entry.row.id];
            const tier = selectedTier(entry);
            return (
              <article className="dossier-entry" key={entry.key}>
                {art && (
                  <img
                    src={media(art.file)}
                    alt=""
                    loading="lazy"
                    width="104"
                    height="94"
                    style={{ objectPosition: art.position }}
                  />
                )}
                <div>
                  <button
                    className="dossier-choice"
                    onClick={() => onChoice(entry.row)}
                  >
                    {entry.row.name}
                    <ChevronRight size={16} />
                  </button>
                  {entry.meta.length > 0 && (
                    <p className="dossier-meta">{entry.meta.join(" · ")}</p>
                  )}
                  <p>{entry.row.description}</p>
                  {tier && <p className="dossier-tier">{tier}</p>}
                  {entry.row.workingBenchmark && (
                    <small className="dossier-benchmark">CYOA benchmark</small>
                  )}
                  {entry.notes.map((note, i) => (
                    <p className="dossier-config" key={i}>
                      {note}
                    </p>
                  ))}
                  {!!entry.included?.length && (
                    <details className="dossier-includes">
                      <summary>
                        Included benefits ({entry.included.length})
                      </summary>
                      <dl>
                        {entry.included.map((benefit) => (
                          <div key={benefit.name}>
                            <dt>{benefit.name}</dt>
                            <dd>{benefit.description}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  )}
                </div>
              </article>
            );
          })}
          {group.id === "07" && build.notes && (
            <div className="dossier-appearance">
              <h4>Kagune appearance notes</h4>
              <p>{build.notes}</p>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
