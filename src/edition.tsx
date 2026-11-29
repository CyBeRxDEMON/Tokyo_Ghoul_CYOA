import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Layers3 } from "lucide-react";
import {
  canvasDefaults,
  configure,
  evaluate,
  identity,
  isConfig,
  points,
  quality,
  rows,
  sections,
  species,
  supplies,
  toggle,
  normalizeTarget,
  targetLabel,
  describeRule,
  tierLabel,
  usesPerkScale,
  coveringPackage,
} from "./domain";
import type { Build, Pic, Purchase, Row } from "./domain";
import { presets } from "./presets";

export const coverIds = [
  "00.normal",
  "01.reincarnation",
  "02.face",
  "ghoul",
  "04.out-of-context-powers",
  "05.strength",
  "06.wanted",
  "07.rinkaku",
  "08.arm-prosthesis",
  "03.vampire",
  "10.blacklight",
  "11.sanguine-relay",
  "12.rc-science",
  "13.quinque-creator",
  "14.ccg",
  "15.alias",
  "16.tokyo-wards",
  "17.unfallen-cafe",
];
export const media = (file: string) =>
  (window as any).__tgMedia?.[file] ??
  "./art/" + file.replace(/^\.?\/?art\//, "");
export function CoverPlates({ portrait, city }: { portrait: Pic; city: Pic }) {
  const plane = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let disposed = false;
    const image = new Image();
    image.onload = () => {
      const canvas = plane.current;
      if (disposed || !canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = 1280;
      canvas.height = Math.round((image.height * 1280) / image.width);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      // Lift the painted subject off the flat vermilion paper, keeping its original ink contour.
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height),
        data = pixels.data;
      const sample =
        (Math.floor(canvas.height * 0.03) * canvas.width +
          Math.floor(canvas.width * 0.92)) *
        4;
      const red = data[sample],
        green = data[sample + 1],
        blue = data[sample + 2];
      for (let i = 0; i < data.length; i += 4) {
        const distance = Math.max(
          Math.abs(data[i] - red),
          Math.abs(data[i + 1] - green),
          Math.abs(data[i + 2] - blue),
        );
        if (distance < 39)
          data[i + 3] = Math.round(255 * Math.max(0, (distance - 9) / 30));
      }
      ctx.putImageData(pixels, 0, 0);
      setReady(true);
    };
    image.src = media(portrait.file);
    return () => {
      disposed = true;
    };
  }, [portrait.file]);
  return (
    <div className={"cover-plates " + (ready ? "separated" : "")}>
      <div
        className="city-plate"
        style={{ backgroundImage: 'url("' + media(city.file) + '")' }}
      />
      <img
        className="cover-art original-plate"
        src={media(portrait.file)}
        alt={portrait.alt}
      />
      <canvas
        ref={plane}
        className="cover-art subject-plate"
        aria-hidden="true"
      />
    </div>
  );
}
export function chapterPic(id: string, pics: Record<string, Pic>) {
  return (
    pics["chapter-" + id] ??
    pics[coverIds[Number(id)]] ??
    Object.entries(pics).find(([key]) => key.startsWith(id + "."))?.[1] ??
    pics.hero
  );
}
export function ChapterTurn({
  id,
  direction,
  onGo,
  pics,
}: {
  id: string;
  direction: "Previous" | "Next" | "Review";
  onGo: () => void;
  pics: Record<string, Pic>;
}) {
  const p = pics["chapter-turn-" + id] ?? chapterPic(id, pics);
  return (
    <button className="chapter-turn depth" onClick={onGo}>
      <img src={media(p.file)} alt="" style={{ objectPosition: p.position }} />
      <span className="turn-copy">
        <small>
          {direction === "Review" ? "Finish" : direction + " chapter · " + id}
        </small>
        <strong>
          {direction === "Review" ? "Build sheet" : sections[Number(id)].title}
        </strong>
      </span>
      <span className="turn-arrow">
        {direction === "Previous" ? <ArrowLeft /> : <ArrowRight />}
      </span>
    </button>
  );
}
// Transform separate artwork, light and type planes. Touch devices keep their native scrolling.
export function useDepth(reduced: boolean) {
  useEffect(() => {
    if (
      reduced ||
      !matchMedia("(hover:hover) and (pointer:fine)").matches ||
      matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      return;
    let last: HTMLElement | null = null,
      frame = 0,
      px = 0,
      py = 0;
    function reset() {
      if (last) {
        last.style.removeProperty("--mx");
        last.style.removeProperty("--my");
        last = null;
      }
    }
    function move(e: PointerEvent) {
      const next = (e.target as Element).closest?.<HTMLElement>(".depth");
      if (!next) {
        reset();
        return;
      }
      if (last !== next) reset();
      last = next;
      px = e.clientX;
      py = e.clientY;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (!last) return;
          const r = last.getBoundingClientRect();
          last.style.setProperty("--mx", String((px - r.left) / r.width - 0.5));
          last.style.setProperty("--my", String((py - r.top) / r.height - 0.5));
        });
    }
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", reset);
      cancelAnimationFrame(frame);
      reset();
    };
  }, [reduced]);
}
const fields: Record<string, string[]> = {
  "16.global-power-scaling": ["Affected population", "Baseline", "Scale"],
  "16.timeline-event-offset": ["Offset from anchor"],
  "16.gender-ratio": ["Starting ratio", "Birth ratio"],
  "16.custom-location": ["Place", "Ward or region"],
  "02.body": ["Height", "Build and proportions", "Skin tone"],
  "02.face": ["Face shape", "Features"],
  "02.hair": ["Cut and length", "Hair color"],
  "02.eyes": ["Iris color", "Kakugan details"],
  "02.distinguishing-marks": ["Mark or scar", "Placement"],
  "02.name-and-portrait": ["Name", "Portrait description"],
  "07.kagune-appearance": ["Silhouette", "Pattern and texture", "Asymmetry"],
  "07.projectile-shape": ["Shape", "Visual signature"],
  "07.morphology": ["Armor silhouette", "Coverage", "Distinctive features"],
  "07.dragon-form-and-progression": ["Body form", "Core", "Offshoots"],
  "08.kakuhou-donor": ["Donor", "Implant history"],
  "09.supernatural-transformation-creator": [
    "Form",
    "Silhouette",
    "Signs of transformation",
  ],
  "09.war-form": ["Build", "Coat", "Markings"],
  "10.ibm-appearance": ["Silhouette", "Banding and texture"],
  "10.custom-mangekyo-technique": ["Technique", "Limits"],
  "10.custom-crossover-power": ["World of origin", "Ability", "Limits"],
  "13.quinque-creator": [
    "Weapon name",
    "Donor and material",
    "Shape and finish",
  ],
  "13.arata-creator": ["Suit name", "Plating", "Fit"],
  "13.mask-creator": ["Mask name", "Shape", "Surface and markings"],
  "14.custom-companion": ["Name", "Appearance", "Relationship and history"],
  "14.identity-and-membership": ["Organization name", "Purpose", "Membership"],
  "14.leadership": ["Leader", "Structure"],
  "14.organization-assets": ["Asset names", "Use and location"],
  "15.true-identity": ["Name", "Background"],
  "15.alias": ["Alias"],
  "15.intended-title": ["Title"],
  "15.established-title": ["Title"],
  "15.recognition-audience": ["Audience"],
  "17.custom-mission": ["Mission", "Starting situation", "Success condition"],
  "10.marvel-symbiote": [
    "Symbiote name",
    "Abilities from your companion build",
    "Weaknesses and limits",
  ],
};
export const hasEditor = (r: Row) =>
  !!(
    fields[r.id] ||
    r.targetKind ||
    r.tiers?.length ||
    r.formula ||
    (isConfig(r) &&
      (r.kind === "control" ||
        r.id.includes("custom") ||
        r.id === "16.timeline-event-offset" ||
        r.groupId === "16.group-development-and-population" ||
        r.groupId === "16.group-biology-and-society" ||
        r.groupId === "16.group-environment-and-reality" ||
        r.id === "16.global-power-scaling"))
  );
export function realmLabel(r: Row) {
  if (r.kind === "goal") return "Mission";
  if (r.kind === "reference")
    return r.section === "01"
      ? "Character profile"
      : r.section === "13"
        ? "Equipment profile"
        : "World setting";
  return r.section === "16"
    ? "World setting"
    : r.requiresDefinition
      ? "Unpriced"
      : "Configuration";
}
export function needsPrice(r: Row) {
  return !r.activePurchase && !!r.requiresDefinition && r.section !== "16";
}
export function ruleName(r: Row) {
  return r.section === "16" && r.price === 0
    ? "World setting · 0 CP / RP"
    : needsPrice(r)
      ? "Price unresolved"
      : realmLabel(r);
}
export function CompanionLink({ row }: { row: Row }) {
  const game = row.companionCyoa;
  return game ? (
    <a
      className="ability-reference"
      href={game.url}
      target="_blank"
      rel="noreferrer"
    >
      Open {game.title} ↗
    </a>
  ) : null;
}
export function fieldText(b: Build, id: string) {
  const v = b.configurations[id] ?? "";
  try {
    const fields = JSON.parse(v);
    if (fields && typeof fields === "object")
      return Object.entries(fields)
        .map(([k, v]) => k + " — " + v)
        .join(" · ");
  } catch {}
  return v;
}
const defaultTarget = (r: Row, b: Build) =>
  ({
    character: "",
    faction: r.groupId === "14.group-affiliations" ? r.id : "14.ccg",
    asset: r.id.includes("arata") ? "13.custom-arata" : "Asset 1",
    eye: "left",
    weakness: "sunlight",
    "kagune-component": "Main appendage",
    "implant-slot": r.name.replace(" Prosthesis", "") + " · left",
    material: "Steel",
    "supply-group": "Supply 1",
    "member-template": "Team 1",
    audience: "Tokyo",
  })[r.targetKind ?? ""] ?? "";
export function Editor({
  r,
  b,
  pics,
  onApply,
  onClose,
}: {
  r: Row;
  b: Build;
  pics: Record<string, Pic>;
  onApply: (b: Build) => void;
  onClose: () => void;
}) {
  const art = pics[r.id] ?? chapterPic(r.section, pics),
    existing = b.selections.filter((s) => s.id === r.id);
  const first = existing[0],
    initial = fieldText(b, r.id);
  const before = evaluate(b);
  const free = b.ignoreRequirements && b.difficulty === "creative";
  const faction = r.targetKind === "faction";
  const rankRow = rows["14.faction-rank"];
  const factions = Object.values(rows).filter(
    (row) =>
      row.targetKind === "faction" &&
      row !== rankRow &&
      (free || before.satisfies({ fact: "valid-faction-for-target" }, row.id)),
  );
  const firstFaction =
    r === rankRow ? (first?.target ?? factions[0]?.id ?? "") : r.id;
  const factionRank = (id: string) =>
    b.selections.find(
      (p) =>
        p.id === rankRow.id &&
        normalizeTarget(rankRow.id, p.target ?? "") === id,
    )?.rank ?? 1;
  const character = r.targetKind === "character";
  const canon = Object.values(rows).filter(
    (row) =>
      row.section === "01" &&
      row.kind === "reference" &&
      (free ||
        before.satisfies(
          { fact: "timeline-eligible-relationship-target" },
          row.id,
        )),
  );
  const originals = new Map<string, string>();
  for (const p of b.selections)
    if (
      p.target?.startsWith("custom:") &&
      rows[p.id]?.targetKind === "character"
    )
      originals.set(targetLabel(p.target), "");
  for (const person of b.originalCharacters ?? [])
    originals.set(person.name, person.profile);
  const companion = b.configurations["14.custom-companion"];
  if (companion && before.owned.includes("14.custom-companion")) {
    let name = companion;
    try {
      name = JSON.parse(companion).Name ?? "";
    } catch {}
    if (name && !originals.has(name)) originals.set(name, "");
  }
  const [creating, setCreating] = useState(false),
    [profile, setProfile] = useState("");
  const perkScale = usesPerkScale(r);
  const bundle = r.tiers ? coveringPackage(r, before.owned) : undefined;
  const includedRank = bundle?.rank ?? 0;
  const facilitySites =
    r.id === "13.facility-modules"
      ? [
          ...new Set(
            before.eligibleSelections
              .filter((p) =>
                [
                  "13.residences",
                  "13.business",
                  "13.land-and-compounds",
                  "13.base-scale",
                ].includes(p.id),
              )
              .map((p) => p.target)
              .filter(Boolean),
          ),
        ]
      : [];
  const fieldLabels =
    fields[r.id] ??
    (r.id === "07.evolution-route" ? [] : isConfig(r) ? [r.name] : []);
  function readInputs() {
    const value = b.configurations[r.id];
    if (value) {
      try {
        const obj = JSON.parse(value);
        if (typeof obj === "object" && obj) return obj;
      } catch {}
      if (value !== r.name && fieldLabels.length)
        return { [fieldLabels[0]]: value };
    }
    return {};
  }
  const [values, setValues] = useState<Record<string, string>>(readInputs),
    [portrait, setPortrait] = useState(b.portraits[r.id] ?? canvasDefaults),
    [rank, setRank] = useState(
      faction
        ? factionRank(firstFaction)
        : Math.max(first?.rank ?? (perkScale ? 0 : 1), includedRank),
    ),
    [target, setTarget] = useState(
      faction
        ? firstFaction
        : r.targetKind === "character"
          ? ""
          : (first?.target ?? facilitySites[0] ?? defaultTarget(r, b)),
    ),
    [quantity, setQuantity] = useState(first?.quantity ?? 1),
    [detail, setDetail] = useState<Record<string, string | number>>(
      first?.details ??
        (r.formula === "member-group"
          ? { species: "human", quality: 1 }
          : { baseItem: supplies[0], cadence: "monthly" }),
    ),
    [route, setRoute] = useState(initial || "Inheritance");
  const budgetField = "Companion budget";
  const budgetConfirmation = "Matured, Fledging, or Nascent";
  const confirmedBudget = values[budgetField] === budgetConfirmation;
  const normalizedTarget = normalizeTarget(
    r.id,
    creating ? "custom:" + target : target,
  );
  const validTarget = !r.targetKind || normalizedTarget.length > 0;
  const existingOriginal =
    creating &&
    [...originals.keys()].some(
      (name) =>
        name.toLowerCase() === targetLabel(normalizedTarget).toLowerCase(),
    );
  const extra: Partial<Purchase> = {
    ...(r.targetKind ? { target: normalizedTarget } : {}),
    ...(r.formula ? { quantity, details: detail } : {}),
  };
  const same = existing.find(
    (p) => identity(p) === identity({ id: r.id, target: extra.target }),
  );
  const currentPresets = presets(r.id, b, evaluate(b).owned);
  const pickedArt =
    Object.entries(currentPresets)
      .flatMap(([field, options]) =>
        options.filter((item) => item.name === values[field]),
      )
      .map((item) => pics[item.art])
      .find((a) => a && a.file !== art.file) ?? art;
  const changing = !isConfig(r) && r.activePurchase;
  let candidate = changing
    ? rank <= includedRank
      ? { ...b, selections: b.selections.filter((p) => p.id !== r.id) }
      : toggle(b, r, rank, extra, false)
    : b;
  if (
    faction &&
    rows[normalizedTarget]?.targetKind === "faction" &&
    normalizedTarget !== rankRow.id
  ) {
    candidate = toggle(b, rankRow, rank, { target: normalizedTarget }, false);
    candidate = toggle(
      candidate,
      rows[normalizedTarget],
      1,
      { target: normalizedTarget },
      false,
    );
  }
  if (character && creating && normalizedTarget) {
    const name = targetLabel(normalizedTarget);
    candidate = {
      ...candidate,
      originalCharacters: [
        ...(b.originalCharacters ?? []).filter(
          (p) => p.name.toLowerCase() !== name.toLowerCase(),
        ),
        { name, profile: profile.trim() },
      ],
    };
  }
  const entries = Object.entries(values).filter(([, v]) => v.trim());
  const description =
    r.id === "07.evolution-route"
      ? route
      : entries.length === 1 &&
          (fieldLabels.length === 1 || entries[0][0] === fieldLabels[0])
        ? entries[0][1]
        : entries.length
          ? JSON.stringify(Object.fromEntries(entries))
          : r.name;
  if (isConfig(r) || fieldLabels.length)
    candidate = configure(candidate, r, description);
  if (fieldLabels.length || r.id === "07.evolution-route")
    candidate = {
      ...candidate,
      portraits: { ...candidate.portraits, [r.id]: portrait },
    };
  const after = evaluate(candidate),
    issue = after.issues.find(
      (i: any) =>
        i.id === r.id &&
        (i.target ?? "") === (extra.target ?? "") &&
        i.reason !== "drawback-neutralized",
    );
  const pay = ["CP", "RP"]
    .map((k) => ({
      k,
      n:
        before.balance[k] === after.balance[k]
          ? 0
          : before.balance[k] - after.balance[k],
    }))
    .filter(({ n }) => n !== 0);
  const short = ["CP", "RP"]
    .filter((k) => after.balance[k] < 0)
    .map((k) => points(-after.balance[k]) + " " + k);
  const needsText = [
    "14.custom-companion",
    "15.established-title",
    "17.custom-mission",
    "16.custom-location",
    "16.custom-timeline",
    "16.custom-reality-rule",
  ].includes(r.id);
  const valid =
    (!needsText || entries.length > 0) &&
    (!r.companionCyoa || confirmedBudget) &&
    validTarget &&
    !existingOriginal &&
    (!faction || factions.some((row) => row.id === normalizedTarget)) &&
    !issue &&
    !short.length &&
    Number.isSafeInteger(quantity) &&
    quantity > 0;
  function loadTarget(p: Purchase) {
    setCreating(false);
    setTarget(p.target ?? "");
    setRank(faction ? factionRank(p.target ?? "") : p.rank);
    setQuantity(p.quantity ?? 1);
    if (p.details) setDetail(p.details);
  }
  function choices(
    label: string,
    items: {
      id: string;
      name: string;
      pic?: Pic;
      detail?: string;
      disabled?: boolean;
    }[],
    value: string,
    on: (v: string) => void,
  ) {
    return (
      <fieldset className="optset">
        <legend>{label}</legend>
        <div>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={value === item.id}
              disabled={item.disabled}
              onClick={() => on(item.id)}
            >
              <img alt="" src={media((item.pic ?? art).file)} />
              <span>
                {item.name}
                {item.detail && <small>{item.detail}</small>}
              </span>
              {value === item.id && <Check size={14} />}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <div className="editbody">
      <div
        className="art-stage depth"
        style={
          {
            "--tone": portrait.tint,
            "--light": portrait.light + "%",
            "--zoom": portrait.framing / 100,
            "--crop": portrait.pan + "%",
          } as React.CSSProperties
        }
      >
        <div
          className="stage-back"
          style={{ backgroundImage: 'url("' + media(pickedArt.file) + '")' }}
        />
        <img src={media(pickedArt.file)} alt={pickedArt.alt} />
        <i />
        <span>{portrait.caption || r.name}</span>
      </div>
      <p>{r.description}</p>
      {r.companionCyoa && (
        <>
          <CompanionLink row={r} />
          <label className="field">
            <input
              type="checkbox"
              checked={confirmedBudget}
              onChange={(event) =>
                setValues({
                  ...values,
                  [budgetField]: event.target.checked ? budgetConfirmation : "",
                })
              }
            />
            My companion build uses {budgetConfirmation}.
          </label>
        </>
      )}
      {r.workingBenchmark && (
        <p className="tier-baseline">
          The numbers are working benchmarks for this CYOA.
        </p>
      )}
      {perkScale && (
        <p className="tier-baseline">
          Baseline ·{" "}
          {b.selections
            .filter((p) => p.id.startsWith("03."))
            .map((p) => targetLabel(p.id))
            .join(" / ") || "Your selected species"}
          . Normal uses your species’ starting capability. Peak reaches its
          natural limit. Transcendent goes beyond it.
        </p>
      )}
      {r.id === "16.global-power-scaling" && (
        <p>
          Enter the group and what counts as 1×. For example, choose 2× to
          double the stated baseline for that whole group. This costs 0 CP and 0
          RP.
        </p>
      )}
      {existing.length > 0 && r.targetKind && (
        <div className="instances">
          {existing.map((p) => (
            <button key={identity(p)} onClick={() => loadTarget(p)}>
              {targetLabel(p.target ?? "")}
            </button>
          ))}
          {!faction && (
            <button
              onClick={() => {
                setTarget("");
                setCreating(false);
              }}
            >
              + Add another
            </button>
          )}
        </div>
      )}
      {character && (
        <>
          <p>
            Choose someone your character can know at the start. A bond can
            predate that person's first appearance in the story.
          </p>
          <label>
            Choose character
            <select
              aria-label="Choose character"
              value={creating ? "new" : target}
              onChange={(e) => {
                setCreating(false);
                setTarget(e.target.value);
              }}
            >
              <option value="">Choose a person</option>
              {creating && <option value="new">New original character</option>}
              <optgroup label="Canon characters in this era">
                {canon.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Original characters">
                {[...originals.keys()].map((name) => (
                  <option key={name} value={"custom:" + name}>
                    {name}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <button
            className="subtle"
            onClick={() => {
              setTarget("");
              setProfile("");
              setCreating(true);
            }}
          >
            Create original character
          </button>
          {creating && (
            <>
              <label>
                Original character name
                <input
                  maxLength={93}
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
              </label>
              <label>
                Character background (optional)
                <input
                  maxLength={500}
                  value={profile}
                  onChange={(e) => setProfile(e.target.value)}
                />
              </label>
            </>
          )}
          {existingOriginal && (
            <p className="alert">
              This person already exists. Select them under Original characters.
            </p>
          )}
          {!creating &&
            pics[target] &&
            canon.some((row) => row.id === target) && (
              <img
                className="connection-portrait"
                src={media(pics[target].file)}
                alt={pics[target].alt}
              />
            )}
          {!creating && originals.get(targetLabel(target)) && (
            <p>{originals.get(targetLabel(target))}</p>
          )}
        </>
      )}
      {faction &&
        (r === rankRow ? (
          <label>
            Faction
            <select
              aria-label="Faction"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setRank(factionRank(e.target.value));
              }}
            >
              {!factions.length && (
                <option value="">No ranked factions in this era</option>
              )}
              {factions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>
            {factions.some((row) => row.id === r.id)
              ? "Choose your rank in " +
                r.name +
                ". The rank pays for your membership."
              : r.name + " is unavailable at this starting point."}
          </p>
        ))}
      {r.targetKind && !character && !faction && (
        <label>
          {r.targetKind.replaceAll("-", " ")} target
          <input
            aria-label="Target"
            value={targetLabel(target)}
            maxLength={100}
            onChange={(e) => setTarget(e.target.value)}
            list="target-hints"
          />
          <datalist id="target-hints">
            {(r.targetKind === "eye"
              ? ["left", "right"]
              : r.id === "13.facility-modules"
                ? facilitySites
                : r.targetKind === "weakness"
                  ? [
                      "sunlight",
                      "silver",
                      "lunar compulsion",
                      "RC suppressants",
                    ]
                  : []
            ).map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </label>
      )}
      {(faction || r.tiers) &&
        choices(
          "Choose a tier",
          [
            ...(perkScale
              ? [
                  {
                    id: "0",
                    name: "Normal · 0 CP",
                    pic: pics[r.id + "@normal"],
                    detail:
                      "Keep the ordinary starting level for your species.",
                    disabled: includedRank > 0,
                  },
                ]
              : []),
            ...(faction ? rankRow.tiers! : r.tiers!).map((t, i) => ({
              detail: t.detail,
              id: String(i + 1),
              name:
                tierLabel(faction ? rankRow : r, i + 1) +
                " · " +
                (includedRank >= i + 1
                  ? "Included in " + bundle?.name
                  : Math.abs(
                      t.amount -
                        (includedRank ? r.tiers![includedRank - 1].amount : 0),
                    ) +
                    " " +
                    r.currency +
                    (t.amount < 0 ? " grant" : "")),
              pic: pics[(faction ? rankRow.id : r.id) + "@" + (i + 1)],
              disabled: includedRank > i + 1,
            })),
          ],
          String(rank),
          (v) => setRank(Number(v)),
        )}
      {r.formula === "member-group" && (
        <>
          {choices(
            "Member physiology",
            species.map((id) => ({
              id,
              name: id.replaceAll("-", " "),
              pic:
                pics["03." + id] ??
                pics[
                  id === "human"
                    ? "human"
                    : id === "ghoul"
                      ? "ghoul"
                      : "supernatural"
                ],
            })),
            String(detail.species),
            (v) => setDetail({ ...detail, species: v }),
          )}
          {choices(
            "Training",
            quality.map((name, i) => ({ id: String(i + 1), name })),
            String(detail.quality),
            (v) => setDetail({ ...detail, quality: Number(v) }),
          )}
        </>
      )}
      {r.formula === "renewable-supply" && (
        <>
          {choices(
            "Supply",
            supplies.map((id) => ({ id, name: rows[id].name, pic: pics[id] })),
            String(detail.baseItem),
            (v) => setDetail({ ...detail, baseItem: v }),
          )}
          {choices(
            "Delivery",
            ["monthly", "weekly", "daily"].map((id) => ({ id, name: id })),
            String(detail.cadence),
            (v) => setDetail({ ...detail, cadence: v }),
          )}
        </>
      )}
      {r.formula && (
        <label>
          {r.formula === "member-group" ? "Headcount" : "Quantity"}
          <input
            type="number"
            min="1"
            max="100000"
            value={quantity || ""}
            onChange={(e) =>
              setQuantity(Math.min(100000, Number(e.target.value)))
            }
          />
        </label>
      )}
      {r.id === "07.evolution-route" &&
        choices(
          "Evolution route",
          ["Inheritance", "Artificial evolution", "Cannibalism"].map((id) => ({
            id,
            name: id,
          })),
          route,
          setRoute,
        )}
      {r.id === "16.global-power-scaling" &&
        choices(
          "Relative scale",
          ["0.1×", "0.25×", "0.5×", "1×", "2×", "5×", "10×", "100×"].map(
            (id) => ({ id, name: id }),
          ),
          values.Scale ?? "",
          (v) => setValues({ ...values, Scale: v }),
        )}
      {Object.entries(currentPresets).map(
        ([field, list]) =>
          list.length > 0 && (
            <React.Fragment key={field}>
              {choices(
                field,
                list.map((item) => ({
                  id: item.name,
                  name: item.name,
                  pic: pics[item.art],
                })),
                values[field] ?? "",
                (value) => setValues({ ...values, [field]: value }),
              )}
            </React.Fragment>
          ),
      )}
      {fieldLabels
        .filter(
          (k) =>
            !(k === "Scale" && r.id === "16.global-power-scaling") &&
            !Object.hasOwn(currentPresets, k),
        )
        .map((label) => (
          <label key={label}>
            {label}
            <input
              maxLength={500}
              value={values[label] ?? ""}
              onChange={(e) =>
                setValues({ ...values, [label]: e.target.value })
              }
            />
          </label>
        ))}
      {((fieldLabels.length > 0 && r.section !== "16") ||
        r.id === "07.evolution-route") && (
        <details className="art-controls">
          <summary>
            <Layers3 size={16} /> Illustration lighting and crop
          </summary>
          <label>
            Accent
            <input
              type="color"
              value={portrait.tint}
              onChange={(e) =>
                setPortrait({ ...portrait, tint: e.target.value })
              }
            />
          </label>
          {(["light", "framing", "pan"] as const).map((prop, i) => (
            <label key={prop}>
              {["Lighting", "Crop", "Focal height"][i]}
              <input
                type="range"
                min={[60, 100, 0][i]}
                max={[140, 160, 100][i]}
                value={portrait[prop]}
                onChange={(e) =>
                  setPortrait({ ...portrait, [prop]: Number(e.target.value) })
                }
              />
            </label>
          ))}
          <label>
            Caption
            <input
              maxLength={180}
              value={portrait.caption}
              onChange={(e) =>
                setPortrait({ ...portrait, caption: e.target.value })
              }
            />
          </label>
        </details>
      )}
      {issue &&
        validTarget &&
        (!faction || factions.some((row) => row.id === normalizedTarget)) && (
          <p className="alert">
            {issue.reason === "exclusive-selection"
              ? "This target conflicts with another selected choice."
              : issue.rule
                ? "Requires " +
                  describeRule(issue.rule, (rule) =>
                    after.satisfies(rule, normalizedTarget),
                  ) +
                  "."
                : "This configuration needs a compatible target."}
          </p>
        )}
      {short.length > 0 && <p className="alert">Short {short.join(" / ")}.</p>}
      <div className="editactions">
        <button
          className="primary"
          disabled={!valid}
          onClick={() => onApply(candidate)}
        >
          Save {r.kind === "goal" ? "mission" : "choice"}{" "}
          {pay.length > 0 &&
            "· " +
              pay
                .map(({ n, k }) => (n < 0 ? "+" : "−") + Math.abs(n) + " " + k)
                .join(" / ")}
        </button>
        {(same || b.configurations[r.id]) && (
          <button
            className="subtle"
            onClick={() => {
              let next = configure(b, r, null);
              if (faction)
                next = {
                  ...next,
                  selections: next.selections.filter(
                    (p) =>
                      !(
                        (p.id === rankRow.id || p.id === normalizedTarget) &&
                        normalizeTarget(p.id, p.target ?? "") ===
                          normalizedTarget
                      ),
                  ),
                };
              if (same)
                next = {
                  ...next,
                  selections: next.selections.filter(
                    (p) => identity(p) !== identity(same),
                  ),
                };
              onApply(next);
            }}
          >
            {includedRank
              ? "Return to " + tierLabel(r, includedRank)
              : r.targetKind
                ? "Remove target"
                : "Remove choice"}
          </button>
        )}
        <button className="subtle" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
