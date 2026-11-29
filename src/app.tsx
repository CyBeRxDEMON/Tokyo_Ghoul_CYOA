import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Layers3,
  LockKeyhole,
  Menu,
  NotebookPen,
  Plus,
  Redo2,
  Search,
  Settings2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import {
  budgets,
  evaluate,
  family,
  fresh,
  hasOrgan,
  parseBuild,
  points,
  rows,
  sections,
  types,
  toggle,
  cleanChange,
  hidden,
  identity,
  isConfig,
  describeRule,
  ruleLinks,
  targetLabel,
  tierLabel,
  usesPerkScale,
  coveringPackage,
  availableKagune,
  extraKagune,
  primaryKagune,
  unrestrictedKagune,
} from "./domain";
import {
  CoverPlates,
  Editor,
  ChapterTurn,
  chapterPic,
  hasEditor,
  fieldText,
  needsPrice,
  realmLabel,
  ruleName,
  useDepth,
} from "./edition";
import type { Build, Pic, Row } from "./domain";
import { abilityChapterHelp, abilityHelp } from "./ability-help";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/baskervville/latin-400.css";
import "./style.css";

const KEY = "tg-wards.build.v1",
  PREF = "tg-wards.preferences.v1";
const all = Object.values(rows);
const titles: Record<string, string> = {
  human: "Human",
  ghoul: "Ghoul",
  supernatural: "Supernatural",
};
const intros: Record<string, string> = {
  human:
    "Walk the wards in daylight. Training, technology, and a few rare bloodlines can take you beyond an ordinary human life.",
  ghoul:
    "Live behind a human face. Beneath it, a kakuhou shapes the way you hunt, heal, and survive.",
  supernatural:
    "Older hungers find a home in Tokyo. Choose the bloodline you carry into the wards.",
};
const getSection = () =>
  sections.find((s) => location.hash.split("/")[1] === s.id)?.id ?? "00";
const getSave = () => {
  try {
    return parseBuild(localStorage.getItem(KEY) ?? "");
  } catch {
    return fresh();
  }
};
const getPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(PREF) ?? "{}") ?? {};
  } catch {
    return {};
  }
};
function download(name: string, data: string, type: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([data], { type }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const media = (file: string) =>
  (window as any).__tgMedia?.[file] ??
  "./art/" + file.replace(/^\.?\/?art\//, "");
function Picture({ art, className = "" }: { art: Pic; className?: string }) {
  return (
    <img
      className={className}
      src={media(art.file)}
      alt={art.alt}
      style={{ objectPosition: art.position || undefined }}
      loading={className === "cover-art" ? "eager" : "lazy"}
    />
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <article className="dialoginner">
        <header>
          <h2>{title}</h2>
          <button
            autoFocus
            className="iconbtn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}
function App({ credits }: { credits: Pic[] }) {
  const pics: Record<string, Pic> = Object.fromEntries(
    credits.flatMap((p) => p.ids.map((id) => [id, p])),
  );
  const [build, setBuild] = useState<Build>(getSave),
    [section, setSection] = useState(getSection),
    [panel, setPanel] = useState(""),
    [opened, setOpened] = useState(""),
    [groupId, setGroupId] = useState(""),
    [previewKagune, setPreviewKagune] = useState(""),
    [reduced, setReduced] = useState(!!getPrefs().reduced),
    [query, setQuery] = useState(""),
    [searchAll, setSearchAll] = useState(false),
    [editor, setEditor] = useState<Row | null>(null),
    [toast, setToast] = useState(""),
    [storageError, setStorageError] = useState(false);
  const [past, setPast] = useState<Build[]>([]),
    [future, setFuture] = useState<Build[]>([]),
    [pending, setPending] = useState<{ next: Build; lost: string[] } | null>(
      null,
    );
  const [artZoom, setArtZoom] = useState<Pic | null>(null),
    [slotRev, setSlotRev] = useState(0);
  const file = useRef<HTMLInputElement>(null),
    libraryKey = "tg-wards.slots.v1";
  function slots(): Build[] {
    try {
      return JSON.parse(localStorage.getItem(libraryKey) ?? "[]").map(
        (b: any) => parseBuild(JSON.stringify(b)),
      );
    } catch {
      return [];
    }
  }
  function saveSlots(s: Build[]) {
    try {
      localStorage.setItem(libraryKey, JSON.stringify(s));
      setSlotRev(slotRev + 1);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }
  useDepth(reduced);
  const state = evaluate(build),
    owned = state.owned as string[],
    bypass = build.difficulty === "creative" && build.ignoreRequirements;
  const selectedKagune = availableKagune(build, state);
  const baseKagune = primaryKagune(build, owned);
  const unrestricted = owned.includes(unrestrictedKagune);
  const displayedKagune = selectedKagune.includes(previewKagune)
    ? previewKagune
    : baseKagune || selectedKagune[0];
  const kaguneArt = pics[displayedKagune || "07.rinkaku"];
  const current = sections.find((s) => s.id === section)!;
  const lineage = build.selections.find((p) => p.id.startsWith("03."));
  const expanded = opened || (lineage ? family(rows[lineage.id]) : "");
  const cover = pics["hero-manga"] ?? pics.hero;
  const report = (msg: string) => setToast(msg);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(build));
    } catch {
      setStorageError(true);
    }
  }, [build]);
  useEffect(() => {
    document.documentElement.dataset.reduced = String(reduced);
    try {
      localStorage.setItem(PREF, JSON.stringify({ reduced }));
    } catch {
      setStorageError(true);
    }
  }, [reduced]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 2900);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    const fn = () => {
      setSection(getSection());
      setOpened("");
      setGroupId("");
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  function commit(next: Build) {
    setPast((p) => [...p.slice(-39), build]);
    setFuture([]);
    setBuild(next);
    setPending(null);
  }
  function jump(id: string, card = "") {
    setPanel("");
    setSearchAll(false);
    setQuery("");
    setGroupId("");
    setSection(id);
    setGroupId(card && rows[card] ? rows[card].groupId : "");
    history.pushState(null, "", "#chapter/" + id);
    if (card && rows[card]?.section === "03") setOpened(family(rows[card]));
    else setOpened("");
    requestAnimationFrame(() => {
      const el =
        (card && document.getElementById(card)) ||
        document.getElementById("chapter");
      el?.scrollIntoView({ block: "start" });
      if (el instanceof HTMLElement) el.focus({ preventScroll: true });
    });
  }
  function historyStep(back: boolean) {
    const list = back ? past : future;
    if (!list.length) return;
    (back ? setFuture : setPast)((v) => [...v, build]);
    (back ? setPast : setFuture)(list.slice(0, -1));
    setBuild(list[list.length - 1]);
  }
  function apply(next: Build, direct: string) {
    const result = cleanChange(next),
      candidate = evaluate(next);
    const fail = candidate.issues.find(
      (i: any) => i.id === direct && i.reason !== "drawback-neutralized",
    );
    if (
      fail &&
      next.selections.some((p) => p.id === direct) &&
      !build.selections.some((p) => p.id === direct)
    ) {
      report("This choice conflicts with your current build.");
      return;
    }
    if (
      Object.values(evaluate(result).balance).some((n) => n < 0) &&
      !Object.values(state.balance).some((n) => n < 0)
    ) {
      report("Your remaining points do not cover this change.");
      return;
    }
    const lost = [
      ...build.selections
        .filter(
          (x) =>
            !result.selections.some((y) => identity(y) === identity(x)) &&
            x.id !== direct &&
            !(x.id === extraKagune && x.target === direct),
        )
        .map((x) => (x.id === extraKagune ? (x.target ?? x.id) : x.id)),
      ...Object.keys(build.configurations).filter(
        (id) => !result.configurations[id] && id !== direct,
      ),
    ];
    if (build.kagune && !result.kagune && direct !== build.kagune)
      lost.push(build.kagune);
    setEditor(null);
    if (lost.length) {
      setPending({ next: result, lost: [...new Set(lost)] });
      return;
    }
    commit(result);
    if (
      !build.selections.some((p) => p.id === direct) &&
      result.selections.some((p) => p.id === direct)
    ) {
      const unlock: Record<string, string> = {
        "04.supernatural-species": "Supernatural lineages unlocked in Species.",
        "04.out-of-context-powers": "Crossover powers unlocked.",
        "10.blacklight": "Blacklight development unlocked.",
        "01.reincarnation":
          "Your birth circumstances and family are now available.",
      };
      if (unlock[direct]) report(unlock[direct]);
    }
  }
  function undoBtn(redo = false) {
    return (
      <button
        className="iconbtn"
        aria-label={redo ? "Redo" : "Undo"}
        disabled={!(redo ? future : past).length}
        onClick={() => historyStep(!redo)}
      >
        {redo ? <Redo2 size={17} /> : <Undo2 size={17} />}
      </button>
    );
  }
  function card(r: Row) {
    const pic = pics[r.id] ?? chapterPic(section, pics),
      isType = types.includes(r.id);
    const mode = r.section === "00" && r.id !== "00.ignore-requirements";
    const configured = build.configurations[r.id],
      picks = build.selections.filter((p) => p.id === r.id);
    const perkScale = usesPerkScale(r);
    const packageRank = r.tiers ? (coveringPackage(r, owned)?.rank ?? 0) : 0;
    const chosen =
      !!configured ||
      picks.length > 0 ||
      (isType && selectedKagune.includes(r.id)) ||
      (mode && build.difficultyChosen && r.id === "00." + build.difficulty) ||
      (r.id === "00.ignore-requirements" && bypass);
    const inherited =
      !chosen &&
      !r.tiers?.length &&
      ((!r.targetKind && owned.includes(r.id)) ||
        (r.id === "04.eternal-youth" &&
          state.satisfies({ effect: "eternal-youth" })));
    const editorNeeded = hasEditor(r);
    const needsTarget = !!r.targetKind;
    const missingOwnership =
      needsTarget && !chosen && !bypass
        ? ruleLinks(r.requires, (rule) => state.satisfies(rule)).filter(
            (id) => !owned.includes(id),
          )
        : [];
    const defineFirst = [
      "14.custom-companion",
      "15.established-title",
    ].includes(r.id);
    const missing =
      !build.difficultyChosen && r.section !== "00"
        ? "a starting difficulty"
        : missingOwnership.length && r.id === "14.soulmates"
          ? "Soulmates permission from Cheats"
          : r.groupId === "01.group-insert-tiers" &&
              !state.facts.includes("eligible-insert-profile") &&
              !bypass
            ? "a character available in your chosen era"
            : !bypass &&
                !defineFirst &&
                !needsTarget &&
                !chosen &&
                !inherited &&
                r.id !== "07.evolution-route" &&
                !state.satisfies(r.requires, r.kind === "reference" ? r.id : "")
              ? describeRule(r.requires, (rule: any) =>
                  state.satisfies(rule, r.kind === "reference" ? r.id : ""),
                )
              : "";
    const conflict =
      !bypass &&
      ((r.conflicts && state.satisfies(r.conflicts)) ||
        (isType &&
          owned.includes("03.oggai") &&
          r.id !== "07.rinkaku" &&
          !state.satisfies(rows[extraKagune].requires)));
    const reason =
      conflict && !chosen
        ? isType
          ? "Oggai begins with Rinkaku."
          : "Incompatible with another selected choice."
        : missing
          ? "Requires " + missing + "."
          : "";
    const next = !editorNeeded ? toggle(build, r) : null;
    const nextBalance =
      next && !chosen && !reason && !inherited && !isConfig(r)
        ? evaluate(next).balance
        : null;
    const short = nextBalance
      ? ["CP", "RP"]
          .filter((k) => nextBalance[k] < 0)
          .map((k) => points(-nextBalance[k]) + " " + k)
          .join(" / ")
      : "";
    const prior = r.tierFamily
      ? build.selections.find((p) => rows[p.id].tierFamily === r.tierFamily)
      : null;
    const price = mode
      ? points(budgets[r.id.slice(3)].CP) +
        " CP · " +
        points(budgets[r.id.slice(3)].RP) +
        " RP"
      : isType
        ? unrestricted
          ? "Included in Unrestricted Kagune"
          : selectedKagune.includes(r.id) && r.id !== baseKagune
            ? "Acquired · " + rows[extraKagune].price + " CP"
            : baseKagune &&
                r.id !== baseKagune &&
                (bypass || state.satisfies(rows[extraKagune].requires))
              ? "+" + rows[extraKagune].price + " CP"
              : "Starting type"
        : r.id === "09.shared-blood-techniques"
          ? "Browse techniques"
          : isConfig(r)
            ? ruleName(r)
            : r.formula
              ? "Variable RP"
              : r.tiers
                ? perkScale
                  ? Math.max(packageRank, picks[0]?.rank ?? 0) === 0
                    ? "Normal · 0 CP"
                    : tierLabel(r, Math.max(packageRank, picks[0]?.rank ?? 0)) +
                      (packageRank >= (picks[0]?.rank ?? 0)
                        ? " · Included"
                        : "")
                  : r.tiers.map((t) => Math.abs(t.amount)).join(" / ") +
                    " " +
                    r.currency
                : r.price
                  ? Math.abs(r.price) +
                    " " +
                    r.currency +
                    (r.price < 0 ? " grant" : "")
                  : "Free";
    const labels = chosen
      ? "Selected"
      : inherited
        ? "Included"
        : conflict
          ? "Incompatible"
          : reason
            ? "Locked"
            : short
              ? "Short " + short
              : editorNeeded
                ? "Configure"
                : mode
                  ? "Starting budget"
                  : "Available";
    const dest =
      !build.difficultyChosen && r.section !== "00"
        ? "00.normal"
        : ruleLinks(r.requires, (rule) =>
            state.satisfies(rule, r.kind === "reference" ? r.id : ""),
          )[0];
    function activate() {
      if (mode && chosen) return;
      if (r.id === "09.shared-blood-techniques") {
        if (owned.includes("04.out-of-context-powers"))
          jump("10", "10.blood-manipulation");
        else jump("04", "04.out-of-context-powers");
        return;
      }
      if (editorNeeded) {
        setEditor(r);
        return;
      }
      if (next) apply(next, r.id);
    }
    return (
      <article
        key={r.id}
        id={r.id}
        tabIndex={-1}
        className={
          "choice reveal depth " +
          (reason ? "locked " : "") +
          (chosen ? "chosen " : "") +
          (inherited ? "included" : "")
        }
      >
        <button
          className="card-hit"
          aria-label={r.name}
          aria-pressed={chosen}
          disabled={
            !!reason ||
            !!short ||
            inherited ||
            (isType &&
              (unrestricted ||
                (r.id === baseKagune &&
                  (selectedKagune.length > 1 ||
                    (owned.includes("03.oggai") && !bypass)))))
          }
          onClick={activate}
        />
        <div className="choice-img">
          <Picture art={pic} />
          <span className="image-light" />
        </div>
        <button
          className="art-inspect"
          aria-label={"Inspect artwork for " + r.name}
          onClick={() => setArtZoom(pic)}
        >
          <Search size={15} />
        </button>
        <div className="choice-copy">
          <div className="meta">
            <span>
              {reason ? (
                <LockKeyhole size={13} />
              ) : chosen || inherited ? (
                <Check size={13} />
              ) : (
                <Layers3 size={13} />
              )}{" "}
              {labels}
            </span>
            <b>{price}</b>
          </div>
          <h3>{r.name}</h3>
          <p>{r.description}</p>
          {r.workingBenchmark && (
            <small className="ability-basis">CYOA benchmark</small>
          )}
          {r.guideSource && (
            <a
              className="ability-reference"
              href={r.guideSource}
              target="_blank"
              rel="noreferrer"
            >
              Canon reference ↗
            </a>
          )}
          {chosen && r.section === "01" && r.kind === "reference" && (
            <small>
              Era ·{" "}
              {rows[
                Object.keys(build.configurations).find(
                  (id) =>
                    id.startsWith("16.timeline-") &&
                    id !== "16.timeline-event-offset",
                ) ?? ""
              ]?.name ?? "Custom"}{" "}
              · Inheritance details depend on this starting point.
            </small>
          )}
          {reason && (
            <small>
              {reason}{" "}
              {dest && (
                <button
                  className="link"
                  onClick={() => jump(rows[dest].section, dest)}
                >
                  View requirement ↗
                </button>
              )}
            </small>
          )}
          {inherited && (
            <small>
              Included with{" "}
              {rows[
                build.selections.find(
                  (p) =>
                    rows[p.id].includeChoices?.includes(r.id) ||
                    rows[p.id].coverage?.some((c) => c.track === r.id) ||
                    (r.tierFamily && r.tierFamily === rows[p.id].tierFamily),
                )?.id ?? ""
              ]?.name ?? "your physiology"}
              .
            </small>
          )}
          {prior &&
            prior.id !== r.id &&
            r.price != null &&
            r.price > (rows[prior.id].price ?? 0) && (
              <small>
                Upgrade · {r.price - (rows[prior.id].price ?? 0)} {r.currency}
              </small>
            )}
          {picks.length > 0 && editorNeeded && (
            <small>
              {picks
                .map((p) =>
                  [
                    p.target ? targetLabel(p.target) : "",
                    r.tiers ? tierLabel(r, p.rank) : "",
                    p.quantity ? "×" + p.quantity : "",
                  ]
                    .filter(Boolean)
                    .join(" · "),
                )
                .filter(Boolean)
                .join(" / ")}
            </small>
          )}
          {configured && configured !== r.name && (
            <small>{fieldText(build, r.id)}</small>
          )}
          {chosen && r.id === "04.supernatural-species" && (
            <button
              className="nextbranch"
              onClick={() => {
                jump("03");
                setOpened("supernatural");
              }}
            >
              Explore supernatural lineages <ArrowRight size={14} />
            </button>
          )}
          {chosen && r.id === "04.out-of-context-powers" && (
            <button className="nextbranch" onClick={() => jump("10")}>
              Explore crossover powers <ArrowRight size={14} />
            </button>
          )}
          {chosen && r.section === "03" && hasOrgan([r.id]) && (
            <button className="nextbranch" onClick={() => jump("07")}>
              Open Ghoul Abilities <ArrowRight size={14} />
            </button>
          )}
        </div>
      </article>
    );
  }
  const show = (r: Row) => !hidden(r, build, state);
  const chapterRows = all.filter((r) => r.section === section);
  const isPlayerCard = (r: Row) =>
    !["00.cp-to-rp", "00.rp-to-cp", "00.reverse-trade", extraKagune].includes(
      r.id,
    );
  const playable = chapterRows.filter(isPlayerCard);
  const visibleGroups = current.groups.filter((g) =>
    playable.some((r) => r.groupId === g.id && show(r)),
  );
  const shownGroup =
    visibleGroups.find((g) => g.id === groupId)?.id ?? visibleGroups[0]?.id;
  const familyIds = [
    "human",
    "ghoul",
    ...(owned.includes("04.supernatural-species") || bypass
      ? ["supernatural"]
      : []),
  ];
  const queryRows = (searchAll ? all : chapterRows).filter(
    (r) =>
      r.name.toLowerCase().includes(query.toLowerCase()) &&
      show(r) &&
      isPlayerCard(r),
  );
  const jumpFeature = (r: Row) => jump(r.section, r.id);
  const sheetGaps = [
    ...(!build.difficultyChosen ? ["Choose a difficulty."] : []),
    ...(owned.includes("01.character-insert") &&
    !state.facts.includes("selected-insert-tier")
      ? ["Choose an eligible character and Insert tier."]
      : []),
  ];
  const pendingPrice = Object.keys(build.configurations).filter(
    (id) =>
      needsPrice(rows[id]) ||
      (rows[id].section === "16" && rows[id].requiresDefinition),
  );
  function sheetText() {
    const ledgerLines = build.selections.map((p) => {
      const r = rows[p.id],
        amount = state.prices
          .filter(
            (line: any) =>
              line.id === p.id && (line.target ?? "") === (p.target ?? ""),
          )
          .reduce((sum: number, line: any) => sum + line.amount, 0);
      const sticker = r.tiers?.[p.rank - 1].amount ?? r.price ?? 0;
      const cost =
        sticker < 0
          ? "eligible award up to " + Math.abs(sticker) + " " + r.currency
          : amount + " " + (r.currency ?? "");
      return [
        r.name,
        p.target ? targetLabel(p.target) : "",
        r.tiers ? tierLabel(r, p.rank) : "",
        p.quantity ? "×" + p.quantity : "",
        cost,
      ]
        .filter(Boolean)
        .join(" · ");
    });
    return [
      build.name,
      ...sheetGaps,
      rows["00." + build.difficulty].name,
      "Remaining " +
        points(state.balance.CP) +
        " CP / " +
        points(state.balance.RP) +
        " RP",
      "Drawback awards applied · " +
        state.rewards.CP.eligible +
        " CP / " +
        state.rewards.RP.eligible +
        " RP",
      ...ledgerLines,
      ...Object.keys(build.configurations).map(
        (id) => rows[id].name + " · " + fieldText(build, id),
      ),
      selectedKagune.length
        ? "Kagune types · " +
          selectedKagune.map((id) => rows[id].name).join(", ")
        : "",
      build.kagune ? build.notes : "",
      ...pendingPrice.map((id) => "Unpriced · " + rows[id].name),
    ]
      .filter(Boolean)
      .join("\n");
  }
  const library = slots();
  return (
    <>
      <a className="skip" href="#chapter">
        Skip to choices
      </a>
      <header className="top">
        <div className="topin">
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0 });
            }}
          >
            <span className="seal" aria-hidden="true">
              喰
            </span>
            <span>
              TOKYO GHOUL<small>INTERACTIVE CYOA</small>
            </span>
          </a>
          <nav aria-label="Main">
            <button className="nav-active" onClick={() => jump(section)}>
              Builder
            </button>
            <button onClick={() => setPanel("index")}>Chapter index</button>
            <button onClick={() => setPanel("sheet")}>Build sheet</button>
          </nav>
          <div
            className="wallet"
            aria-live="polite"
            aria-label="Remaining points"
          >
            <span>
              <b>{build.difficultyChosen ? points(state.balance.CP) : "—"}</b>{" "}
              CP
            </span>
            <i />
            <span>
              <b>{build.difficultyChosen ? points(state.balance.RP) : "—"}</b>{" "}
              RP
            </span>
          </div>
          <button
            className="mobilemenu iconbtn"
            aria-label="Open chapter index"
            onClick={() => setPanel("index")}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main>
        {section === "00" && (
          <section className="cover depth">
            {cover && <CoverPlates portrait={cover} city={pics.hero} />}
            <div className="cover-shade" />
            <div className="cover-ink" aria-hidden="true" />
            <div className="motes" aria-hidden="true">
              {Array.from({ length: 12 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: i * 8.7 + "%",
                    animationDelay: -(i * 1.3) + "s",
                    animationDuration: 8 + (i % 4) + "s",
                  }}
                />
              ))}
            </div>
            <div className="coverin">
              <div className="kicker">
                <i /> AN INTERACTIVE CYOA
              </div>
              <h1>
                Tokyo <em>Ghoul</em>
              </h1>
              <div className="jptitle" lang="ja">
                東京喰種
              </div>
              <p>
                The streets look different after dark.
                <br />
                Choose who you are when the lights go out.
              </p>
              <div className="herobuttons">
                <button className="primary" onClick={() => jump(section)}>
                  {section === "00"
                    ? "Choose your difficulty"
                    : "Return to chapter"}{" "}
                  <ArrowDown size={16} />
                </button>
                <button className="subtle" onClick={() => setPanel("index")}>
                  <BookOpen size={16} /> Chapters
                </button>
              </div>
            </div>
          </section>
        )}
        <div className="bar">
          <div className="barin">
            <button onClick={() => setPanel("index")}>
              <Menu size={16} /> Chapter index <ChevronDown size={13} />
            </button>
            <span className="crumb">/</span>
            <span className="currentname">{current.title}</span>
            <div className="barend">
              <button
                title="Search choices"
                aria-label="Search choices"
                onClick={() => {
                  setSearchAll(true);
                  setPanel("search");
                }}
              >
                <Search size={17} />
              </button>
              <button
                title="Builder settings"
                aria-label="Builder settings"
                onClick={() => setPanel("settings")}
              >
                <Settings2 size={17} />
              </button>
            </div>
          </div>
        </div>
        <section className="chapter" id="chapter" tabIndex={-1}>
          <div
            className={
              "chapterhead" + (section === "00" ? "" : " chapter-banner depth")
            }
          >
            {section !== "00" && <Picture art={chapterPic(section, pics)} />}
            <div>
              <div className="kicker">
                <i /> CHAPTER {section} <span>/</span>{" "}
                {+section < 4
                  ? "FOUNDATIONS"
                  : +section < 13
                    ? "DEVELOPMENT"
                    : +section < 16
                      ? "ESTABLISHMENT"
                      : "WORLD"}
              </div>
              <h2>
                {section === "03" ? "Choose your lineage" : current.title}
              </h2>
              <p>
                {section === "03"
                  ? "Open a lineage to explore its variants. Your physiology shapes which abilities appear throughout the builder."
                  : current.intro}
              </p>
            </div>
          </div>
          {section !== "03" && visibleGroups.length > 1 && (
            <nav className="topic-nav" aria-label={current.title + " topics"}>
              {visibleGroups.map((g) => (
                <button
                  key={g.id}
                  aria-label={
                    g.name === "Canon Research Profiles"
                      ? "More characters"
                      : g.name
                  }
                  aria-pressed={shownGroup === g.id}
                  className="topic-card depth"
                  onClick={() => setGroupId(g.id)}
                >
                  <Picture art={pics[g.id] ?? chapterPic(section, pics)} />
                  <span>
                    {g.name === "Canon Research Profiles"
                      ? "More characters"
                      : g.name}
                  </span>
                  {shownGroup === g.id ? (
                    <Check size={18} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={18} aria-hidden="true" />
                  )}
                </button>
              ))}
            </nav>
          )}
          {section === "03" && (
            <div className="lineages">
              {familyIds
                .filter((k) => pics[k])
                .map((k, i) => (
                  <button
                    key={k}
                    aria-expanded={expanded === k}
                    className={
                      "lineage reveal depth " +
                      (expanded === k ? "line-active" : "")
                    }
                    onClick={() => {
                      setOpened(expanded === k ? "closed" : k);
                    }}
                  >
                    <Picture art={pics[k]} />
                    <div className="lineage-shade" />
                    <div className="line-top">
                      <span>LINEAGE</span>
                      <span>{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <div className="line-bottom">
                      <div>
                        <div className="jp" lang="ja">
                          {k === "human"
                            ? "人間"
                            : k === "ghoul"
                              ? "喰種"
                              : "超自然"}
                        </div>
                        <h3>{titles[k]}</h3>
                        <p>{intros[k]}</p>
                      </div>
                      <b>
                        {expanded === k ? (
                          <ChevronDown size={18} />
                        ) : (
                          <ArrowUpRight size={18} />
                        )}
                      </b>
                    </div>
                  </button>
                ))}
            </div>
          )}
          {section === "03" && expanded && titles[expanded] && (
            <div className="grouphead">
              <h3>{titles[expanded]} variants</h3>
              <span>
                {playable.filter((r) => family(r) === expanded).length} entries
              </span>
            </div>
          )}
          {shownGroup === "07.group-kagune-types" && (
            <p className="group-help">
              {unrestricted
                ? "Unrestricted Kagune includes all four types."
                : baseKagune && state.satisfies(rows[extraKagune].requires)
                  ? "Choose additional types here. Each costs " +
                    rows[extraKagune].price +
                    " CP. Click an acquired type again to remove it."
                  : "Choose the starting type carried by your kakuhou. Additional types become available through Ghoul Perks or Cheats."}
            </p>
          )}
          {shownGroup === "07.group-kagune-creator" && kaguneArt && (
            <div className="creator reveal">
              <Picture art={kaguneArt} />
              <div>
                <div className="kicker">KAGUNE CREATOR</div>
                <h3>
                  {displayedKagune ? rows[displayedKagune].name : "Kagune form"}
                </h3>
                <p>
                  {displayedKagune
                    ? "Preview one of the types selected in Kagune Types."
                    : "Choose the Kagune type carried by your kakuhou."}
                </p>
                <small>Illustrated form study</small>
                {selectedKagune.length > 1 && (
                  <div
                    aria-label="Preview a selected Kagune type"
                    className="instances"
                  >
                    {selectedKagune.map((id) => (
                      <button
                        key={id}
                        aria-pressed={id === displayedKagune}
                        onClick={() => setPreviewKagune(id)}
                      >
                        {rows[id].name}
                      </button>
                    ))}
                  </div>
                )}
                {displayedKagune && (
                  <label>
                    Appearance notes
                    <textarea
                      value={build.notes}
                      maxLength={2000}
                      onChange={(e) =>
                        setBuild({ ...build, notes: e.target.value })
                      }
                      placeholder="Color, pattern, or asymmetry"
                    />
                  </label>
                )}
              </div>
            </div>
          )}
          {current.groups.map((g) => {
            const group = playable.filter(
              (r) =>
                r.groupId === g.id &&
                show(r) &&
                (section === "03"
                  ? family(r) === expanded
                  : g.id === shownGroup),
            );
            if (!group.length) return null;
            return (
              <div className="group" id={g.id} key={g.id}>
                {section !== "03" && visibleGroups.length > 1 && (
                  <div className="grouphead">
                    <h3>
                      {g.name === "Canon Research Profiles"
                        ? "Characters"
                        : g.name}
                    </h3>
                    <span>{group.length} entries</span>
                  </div>
                )}
                {(abilityHelp[g.id] || abilityChapterHelp[section]) && (
                  <p className="group-help ability-help">
                    {abilityHelp[g.id] ?? abilityChapterHelp[section]}
                  </p>
                )}
                <div className="grid">{group.map(card)}</div>
              </div>
            );
          })}
          {["07", "10"].includes(section) && !playable.some(show) && (
            <div className="gatebox">
              <LockKeyhole size={19} />
              <div>
                <b>
                  {section === "07"
                    ? "A functioning kakuhou is required."
                    : "Out-of-Context opens this chapter."}
                </b>
                <p>
                  {section === "07"
                    ? "Choose a Ghoul lineage or Quinx to configure your first Kagune."
                    : "Purchase the permission in Cheats to reveal crossover powers."}
                </p>
              </div>
              <button
                className="subtle"
                onClick={() =>
                  jump(
                    section === "07" ? "03" : "04",
                    section === "07"
                      ? "03.natural-ghoul"
                      : "04.out-of-context-powers",
                  )
                }
              >
                View requirement <ArrowRight size={15} />
              </button>
            </div>
          )}
          {section === "00" &&
            build.difficultyChosen &&
            build.difficulty !== "creative" && (
              <div className="exchange">
                <h3>Point exchange</h3>
                <div>
                  {[
                    ["CPtoRP", "1 CP → 2 RP"],
                    ["RPtoCP", "3 RP → 1 CP"],
                  ].map(([direction, label]) => (
                    <button
                      className="subtle trade"
                      key={direction}
                      disabled={
                        direction === "CPtoRP"
                          ? state.balance.CP < 1
                          : state.balance.RP < 3
                      }
                      onClick={() =>
                        commit({
                          ...build,
                          trades: [...build.trades, { direction, quantity: 1 }],
                        })
                      }
                    >
                      <Picture
                        art={
                          pics[
                            direction === "CPtoRP"
                              ? "00.normal"
                              : "04.perfect-health"
                          ]
                        }
                      />
                      {label}
                    </button>
                  ))}
                  {build.trades.length > 0 && (
                    <button
                      className="link"
                      onClick={() =>
                        commit({ ...build, trades: build.trades.slice(0, -1) })
                      }
                    >
                      <Picture art={pics["00.normal"]} />
                      Reverse last trade
                    </button>
                  )}
                </div>
              </div>
            )}
          {!playable.some(show) && !["07", "10"].includes(section) && (
            <div className="gatebox">
              <LockKeyhole />
              <div>
                <b>{current.title} opens as your build develops.</b>
                <p>
                  {section === "09"
                    ? "Choose a supernatural lineage in Species."
                    : section === "08"
                      ? "Choose a compatible human or Quinx physiology."
                      : "Choose the parent abilities to reveal their combinations."}
                </p>
              </div>
              <button
                className="subtle"
                onClick={() => jump(section === "11" ? "04" : "03")}
              >
                Browse prerequisites <ArrowRight size={16} />
              </button>
            </div>
          )}
          <nav className="chapterfoot" aria-label="Chapter navigation">
            {+section > 0 && (
              <ChapterTurn
                id={sections[+section - 1].id}
                direction="Previous"
                onGo={() => jump(sections[+section - 1].id)}
                pics={pics}
              />
            )}
            {section !== "17" ? (
              <ChapterTurn
                id={sections[+section + 1].id}
                direction="Next"
                onGo={() => jump(sections[+section + 1].id)}
                pics={pics}
              />
            ) : (
              <ChapterTurn
                id={section}
                direction="Review"
                onGo={() => setPanel("sheet")}
                pics={pics}
              />
            )}
          </nav>
        </section>
      </main>
      <footer>
        <span>
          Tokyo Ghoul <i>/</i> Interactive CYOA
        </span>
        <button onClick={() => setPanel("credits")}>
          Artwork & credits <ArrowUpRight size={13} />
        </button>
      </footer>
      {panel === "index" && (
        <Modal title="Chapter index" onClose={() => setPanel("")}>
          <div className="chapterlist illustrated-index">
            {sections.map((s) => (
              <button
                key={s.id}
                aria-label={s.title}
                className={s.id === section ? "current" : ""}
                onClick={() => jump(s.id)}
              >
                <Picture art={chapterPic(s.id, pics)} />
                <span>{s.id}</span>
                <strong>{s.title}</strong>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {panel === "settings" && (
        <Modal title="Builder settings" onClose={() => setPanel("")}>
          <label className="field">
            <input
              type="checkbox"
              checked={reduced}
              onChange={(e) => setReduced(e.target.checked)}
            />{" "}
            Reduce motion
          </label>
          <p>Your system’s reduced-motion preference also applies.</p>
          <div className="actions">
            {undoBtn()}
            {undoBtn(true)}
            <button className="subtle" onClick={() => setPanel("library")}>
              <FolderOpen size={16} /> Build library
            </button>
          </div>
        </Modal>
      )}
      {panel === "search" && (
        <Modal title="Find a choice" onClose={() => setPanel("")}>
          <label className="search">
            <Search size={18} />
            <input
              aria-label="Choice name"
              placeholder="Search by choice name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="field">
            <input
              type="checkbox"
              checked={searchAll}
              onChange={(e) => setSearchAll(e.target.checked)}
            />{" "}
            All chapters
          </label>
          <div className="chapterlist">
            {queryRows.slice(0, 80).map((r) => (
              <button key={r.id} onClick={() => jumpFeature(r)}>
                <span>{r.section}</span>
                {r.name}
                <small>
                  {r.kind === "goal" ? "Mission" : "Chapter " + r.section}
                </small>
              </button>
            ))}
          </div>
          {!queryRows.length && <p>No matching choices in this view.</p>}
        </Modal>
      )}
      {panel === "credits" && (
        <Modal title="Artwork & credits" onClose={() => setPanel("")}>
          <p>
            Tokyo Ghoul was created by Sui Ishida. This unofficial, local fan
            project draws inspiration from{" "}
            <a
              href="https://gastons-cyoa.neocities.org/"
              target="_blank"
              rel="noreferrer"
            >
              Gaston’s CYOAs
            </a>
            .
          </p>
          {[...new Map(credits.map((p) => [p.file, p])).values()].map(
            (p, i) => (
              <div key={i} className="credit">
                <Picture art={p} />
                <div>
                  <a href={p.url} target="_blank" rel="noreferrer">
                    {p.title} ↗
                  </a>
                  <small>
                    {p.creator} · {p.permission}
                  </small>
                </div>
              </div>
            ),
          )}
        </Modal>
      )}
      {panel === "sheet" && (
        <Modal title="Build sheet" onClose={() => setPanel("")}>
          <label>
            Build name
            <input
              maxLength={90}
              value={build.name}
              onChange={(e) => setBuild({ ...build, name: e.target.value })}
            />
          </label>
          <div className="sheetbudget">
            <b>{points(state.balance.CP)} CP</b>
            <b>{points(state.balance.RP)} RP</b>
            <span>{rows["00." + build.difficulty].name}</span>
          </div>
          <div className="ledger-summary">
            <span>
              Spent{" "}
              <b>
                {state.spending.CP} CP / {state.spending.RP} RP
              </b>
            </span>
            <span>
              Drawback awards applied{" "}
              <b>
                {state.rewards.CP.eligible} CP / {state.rewards.RP.eligible} RP
              </b>
            </span>
            {build.trades.length > 0 && (
              <span>
                Exchange{" "}
                <b>
                  {state.exchange.CP} CP / {state.exchange.RP} RP
                </b>
              </span>
            )}
          </div>
          {Object.entries(build.configurations).map(([id]) => (
            <div className="sheetrow" key={id}>
              <span>
                {rows[id].name}
                <small>
                  {fieldText(build, id) !== rows[id].name
                    ? fieldText(build, id)
                    : realmLabel(rows[id])}
                </small>
              </span>
            </div>
          ))}
          {build.selections.map((p) => (
            <div className="sheetrow" key={identity(p)}>
              <span>
                {rows[p.id].name}
                {p.target ? " · " + targetLabel(p.target) : ""}
                {p.quantity ? " ×" + p.quantity : ""}
                {rows[p.id].tiers ? " · " + tierLabel(rows[p.id], p.rank) : ""}
              </span>
              <b>
                {(rows[p.id].tiers?.[p.rank - 1].amount ??
                  rows[p.id].price ??
                  0) < 0
                  ? "Award ≤ " +
                    Math.abs(
                      rows[p.id].tiers?.[p.rank - 1].amount ??
                        rows[p.id].price ??
                        0,
                    )
                  : (state.prices.find(
                      (a: any) =>
                        a.id === p.id && (a.target ?? "") === (p.target ?? ""),
                    )?.amount ?? 0)}{" "}
                {rows[p.id].currency}
              </b>
            </div>
          ))}
          {!build.selections.length && <p>Your selections will appear here.</p>}
          {selectedKagune.length > 0 && (
            <p>
              Kagune types ·{" "}
              {selectedKagune.map((id) => rows[id].name).join(", ")}
            </p>
          )}
          {build.notes && selectedKagune.length > 0 && <p>{build.notes}</p>}
          {sheetGaps.length > 0 && (
            <p className="alert">{sheetGaps.join(" ")}</p>
          )}
          {pendingPrice.length > 0 && (
            <p className="alert">
              Pricing pending for{" "}
              {pendingPrice.map((id) => rows[id].name).join(", ")}. Your draft
              keeps these choices separately from your point balance.
            </p>
          )}
          {!state.valid && (
            <p className="alert">
              Draft needs attention.{" "}
              {state.issues
                .map((i: any) =>
                  i.currency
                    ? i.amount + " " + i.currency + " short"
                    : i.reason,
                )
                .join(" · ")}
            </p>
          )}
          <div className="actions">
            <button className="subtle" onClick={() => setPanel("library")}>
              <FolderOpen size={16} /> Build library
            </button>
            <button
              className="subtle"
              onClick={() =>
                download(
                  "tokyo-ghoul-build.json",
                  JSON.stringify(build, null, 2),
                  "application/json",
                )
              }
            >
              <Download size={16} /> Export draft
            </button>
            <button
              className="primary"
              onClick={() =>
                download("tokyo-ghoul-sheet.txt", sheetText(), "text/plain")
              }
            >
              {state.valid && !sheetGaps.length && !pendingPrice.length
                ? "Export sheet"
                : "Export draft sheet"}
            </button>
          </div>
        </Modal>
      )}
      {panel === "library" && (
        <Modal title="Build library" onClose={() => setPanel("")}>
          <p>
            Your active build saves in this browser. Keep a named snapshot here
            or import an exported draft.
          </p>
          <div className="actions">
            <button
              className="primary"
              onClick={() => {
                if (saveSlots([...library, build])) report("Snapshot saved");
              }}
            >
              Save snapshot
            </button>
            <button className="subtle" onClick={() => file.current?.click()}>
              <Upload size={15} /> Import draft
            </button>
            <button
              className="subtle"
              onClick={() =>
                setPending({ next: fresh(), lost: ["Start a fresh build"] })
              }
            >
              New build
            </button>
          </div>
          {library.map((b, i) => (
            <div className="sheetrow" key={i}>
              <span>
                {b.name || "Untitled build"}{" "}
                <small>{b.selections.length} choices</small>
              </span>
              <button
                className="link"
                onClick={() => {
                  setPending({
                    next: b,
                    lost: ["Load this snapshot in the active slot"],
                  });
                }}
              >
                Load
              </button>
            </div>
          ))}
          <input
            type="file"
            hidden
            accept=".json"
            ref={file}
            onChange={async (e) => {
              const input = e.currentTarget;
              const item = input.files?.[0];
              if (!item) return;
              try {
                if (item.size > 1000000) throw Error();
                const imported = parseBuild(await item.text());
                setPending({
                  next: imported,
                  lost: ["Load the imported draft in the active slot"],
                });
              } catch {
                report("This file is not a supported build.");
              }
              input.value = "";
            }}
          />
        </Modal>
      )}
      {pending && (
        <Modal title="Review change" onClose={() => setPending(null)}>
          <p>
            {pending.lost.some((id) => rows[id])
              ? "This change removes the following choices."
              : "This change replaces your active draft. Undo is available."}
          </p>
          <ul>
            {pending.lost.map((id) => (
              <li key={id}>{rows[id]?.name ?? id}</li>
            ))}
          </ul>
          <p>
            Remaining after change · {points(evaluate(pending.next).balance.CP)}{" "}
            CP / {points(evaluate(pending.next).balance.RP)} RP
          </p>
          <div className="actions">
            <button className="subtle" onClick={() => setPending(null)}>
              Keep current build
            </button>
            <button
              className="primary"
              onClick={() => {
                commit(pending.next);
                setPanel("");
                if (!pending.next.difficultyChosen) jump("00");
              }}
            >
              Apply change
            </button>
          </div>
        </Modal>
      )}
      {editor && (
        <Modal title={editor.name} onClose={() => setEditor(null)}>
          <Editor
            key={editor.id}
            b={build}
            r={editor}
            pics={pics}
            onClose={() => setEditor(null)}
            onApply={(next) => apply(next, editor.id)}
          />
        </Modal>
      )}
      {artZoom && (
        <Modal title={artZoom.title} onClose={() => setArtZoom(null)}>
          <img
            className="fullart"
            src={media(artZoom.file)}
            alt={artZoom.alt}
          />
          <p>
            {artZoom.creator} ·{" "}
            <a href={artZoom.url} target="_blank" rel="noreferrer">
              Illustration source ↗
            </a>
          </p>
        </Modal>
      )}
      {storageError && (
        <p className="storagealert" role="alert">
          Browser storage is unavailable. Export your draft from the build
          sheet.
        </p>
      )}
      <div role="status" className={"toast " + (toast ? "show" : "")}>
        {toast}
      </div>
    </>
  );
}
async function init() {
  const credits: Pic[] =
    (window as any).__tgCredits ??
    (
      await Promise.all(
        [
          "credits.json",
          "native-credits.json",
          "external-credits.json",
          "curated-credits.json",
          "choice-photo-credits.json",
          "editorial-art-credits.json",
        ].map(async (f) => {
          const r = await fetch("./art/" + f);
          if (!r.ok) throw Error(f);
          return (await r.json()) as Pic[];
        }),
      )
    ).flat();
  createRoot(document.getElementById("root")!).render(
    <App credits={credits} />,
  );
}
init().catch(() => {
  document.getElementById("root")!.textContent =
    "The artwork catalog could not load. Reopen the complete website file or refresh the local preview.";
});
