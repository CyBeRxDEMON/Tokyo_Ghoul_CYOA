import { useEffect, useRef, useState } from "react";
import { RotateCcw, Download, Orbit, Pause, Play, Focus } from "lucide-react";
import { Stage } from "./kagune-stage";
import {
  anatomy,
  defaultForm,
  styles,
  type Form,
  type Forms,
  type Kind,
} from "./forms";
import "./kagune-studio.css";

function saveFile(blob: Blob, name: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
type Props = {
  allowed: readonly Kind[];
  forms?: Forms;
  change: (forms: Forms) => void;
};
const emptyForms: Forms = {};
export default function Studio({ allowed, forms = emptyForms, change }: Props) {
  const [selection, setSelection] = useState<Kind[]>(() => [allowed[0]]);
  const visible = allowed.filter((k) => selection.includes(k));
  if (!visible.length) visible.push(allowed[0]);
  const [picked, pick] = useState<Kind>(visible[0]);
  const kind = visible.includes(picked) ? picked : visible[0];
  const f = forms[kind] ?? defaultForm(kind);
  const [compare, setCompare] = useState(true);
  const [surface, setSurface] = useState(false);
  const separated = compare && visible.length > 1;
  const [deployed, deploy] = useState(true);
  function show(next: Kind[]) {
    if (!next.length) return;
    setSelection(next);
  }
  function toggleVisible(k: Kind) {
    if (visible.includes(k)) show(visible.filter((item) => item !== k));
    else {
      show([...visible, k]);
      pick(k);
    }
  }
  const [motion, animate] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const viewport = useRef<HTMLDivElement>(null),
    stage = useRef<Stage | null>(null);
  const activeKey = visible.join(",");
  useEffect(() => {
    let live = true;
    try {
      const rig = new Stage(viewport.current!);
      stage.current = rig;
      rig
        .load(allowed)
        .then(() => {
          if (live) setReady(true);
        })
        .catch(() => {
          if (live)
            setError(
              "The model files could not load. Reopen the local edition to try again.",
            );
        });
    } catch {
      setError(
        "The 3D preview needs WebGL 2. Enable hardware acceleration in your browser and reopen the studio.",
      );
    }
    return () => {
      live = false;
      stage.current?.dispose();
      stage.current = null;
    };
    // The parent remounts the lab when the set of owned forms changes.
  }, []);
  useEffect(() => {
    if (ready) stage.current?.update(activeKey.split(",") as Kind[], forms);
  }, [ready, forms, activeKey]);
  useEffect(() => {
    if (stage.current) {
      stage.current.motion = motion;
      stage.current.deployed = deployed;
    }
  }, [ready, motion, deployed]);
  function edit<K extends keyof Form>(key: K, value: Form[K]) {
    change({ ...forms, [kind]: { ...f, [key]: value } });
  }
  function slider(
    key: "count" | "length" | "spread" | "curl" | "finish",
    title: string,
    min: number,
    max: number,
    unit = "",
  ) {
    return (
      <label className="ks-slider">
        <span>
          {title}
          <output>
            {f[key]}
            {unit}
          </output>
        </span>
        <input
          aria-label={title}
          type="range"
          min={min}
          max={max}
          value={f[key]}
          onChange={(e) => edit(key, Number(e.target.value))}
        />
      </label>
    );
  }
  async function exportModel() {
    if (!stage.current) return;
    setBusy(true);
    try {
      saveFile(
        await stage.current.exportMesh(),
        "Kagune-" + activeKey + ".glb",
      );
    } catch {
      setError("Model export failed. Try exporting again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ks" aria-label="Kagune Lab">
      <header className="ks-head">
        <div>
          <h3>Kagune Lab</h3>
        </div>
        <button
          className="ks-export"
          disabled={!ready || busy}
          onClick={exportModel}
        >
          <Download size={16} />
          {busy ? "Exporting…" : "Export 3D model"}
        </button>
      </header>
      <div className="ks-visibility" role="group" aria-label="Visible types">
        <strong>Visible types</strong>
        {allowed.map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={visible.includes(k)}
              disabled={visible.length === 1 && visible[0] === k}
              onChange={() => toggleVisible(k)}
            />
            {k}
          </label>
        ))}
        {visible.length > 1 && (
          <button onClick={() => show([kind])}>Solo {kind}</button>
        )}
      </div>
      <div className="ks-layout">
        <div className="ks-viewwrap">
          {visible.length > 1 && (
            <div
              className="ks-viewmode"
              role="group"
              aria-label="Preview layout"
            >
              <button aria-pressed={compare} onClick={() => setCompare(true)}>
                Compare forms
              </button>
              <button aria-pressed={!compare} onClick={() => setCompare(false)}>
                One host
              </button>
            </div>
          )}
          <div className={"ks-stage" + (separated ? " ks-separated" : "")}>
            {!separated && (
              <div className="ks-caption">
                <span>{visible.join(" + ")}</span>
                <small>
                  {visible.length === 1 ? anatomy[kind] : "Editing " + kind}
                </small>
              </div>
            )}
            <div
              className="ks-canvas"
              ref={viewport}
              aria-label={"Interactive " + kind + " model"}
            />
            {separated && (
              <div
                className={"ks-panels ks-n" + visible.length}
                aria-label="Comparison panels"
              >
                {visible.map((k) => (
                  <div className="ks-panel" data-kagune-cell={k} key={k}>
                    <button
                      aria-label={"Edit " + k}
                      aria-pressed={k === kind}
                      onClick={() => pick(k)}
                    >
                      {k}
                    </button>
                  </div>
                ))}
              </div>
            )}
            {(!ready || error) && (
              <p className="ks-status" role="status">
                {error || "Loading Blender models…"}
              </p>
            )}
          </div>
          <div className="ks-viewfooter">
            <div className="ks-viewtools">
              <button
                onClick={() => stage.current?.home()}
                title="Reset camera"
              >
                <Focus size={16} /> Center
              </button>
              <button aria-pressed={motion} onClick={() => animate(!motion)}>
                {motion ? <Pause size={14} /> : <Play size={14} />} Motion
              </button>
              <button aria-pressed={deployed} onClick={() => deploy(!deployed)}>
                {deployed ? "Retract" : "Deploy"}
              </button>
            </div>
            <div className="ks-hint">
              <Orbit size={14} /> Drag to orbit · Scroll or pinch to zoom
            </div>
          </div>
        </div>
        <div className="ks-controls">
          {visible.length > 1 && (
            <label className="ks-edit-type">
              Editing{" "}
              <select
                value={kind}
                onChange={(e) => pick(e.target.value as Kind)}
              >
                {visible.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          <div
            className="ks-settings-tabs"
            role="group"
            aria-label="Edit controls"
          >
            <button aria-pressed={!surface} onClick={() => setSurface(false)}>
              Silhouette
            </button>
            <button aria-pressed={surface} onClick={() => setSurface(true)}>
              Surface
            </button>
          </div>
          {!surface && (
            <>
              <div className="ks-styles">
                {styles[kind].map((s, i) => (
                  <button
                    key={s}
                    aria-pressed={i === f.style}
                    onClick={() => edit("style", i)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {slider("count", "Visible appendages", 1, 8)}
              {slider("length", "Length scale", 55, 175, "%")}
              {slider("spread", "Spread", 0, 100, "%")}
              {slider("curl", "Tip curve", -75, 75)}
            </>
          )}
          {surface && (
            <>
              <div
                className="ks-palettes"
                role="group"
                aria-label="Pigment pairs"
              >
                {[
                  ["Oxblood", "#882d3c", "#bd776a"],
                  ["Umber", "#735045", "#a87a60"],
                  ["Aubergine", "#5e4056", "#aa7787"],
                  ["Ivory", "#c8b7a1", "#925e51"],
                ].map(([name, color, accent]) => (
                  <button
                    key={name}
                    aria-pressed={f.color === color && f.accent === accent}
                    onClick={() =>
                      change({ ...forms, [kind]: { ...f, color, accent } })
                    }
                  >
                    <i
                      aria-hidden="true"
                      style={{
                        background:
                          "linear-gradient(120deg," +
                          color +
                          " 64%," +
                          accent +
                          " 64%)",
                      }}
                    />
                    {name}
                  </button>
                ))}
              </div>
              <div className="ks-colors">
                {(["color", "accent"] as const).map((k, i) => (
                  <label key={k}>
                    <input
                      type="color"
                      value={f[k]}
                      onChange={(e) => edit(k, e.target.value)}
                    />
                    {i ? "Veins" : "Tissue"}
                  </label>
                ))}
              </div>
              {slider("finish", "Gloss", 0, 100, "%")}
            </>
          )}
          <button
            className="ks-reset"
            onClick={() => change({ ...forms, [kind]: defaultForm(kind) })}
          >
            <RotateCcw size={14} /> Reset {kind} appearance
          </button>
        </div>
      </div>
      <p className="ks-foot">
        Appearance controls shape the preview. Gameplay reach and working limbs
        use the upgrades below.
      </p>
    </section>
  );
}
