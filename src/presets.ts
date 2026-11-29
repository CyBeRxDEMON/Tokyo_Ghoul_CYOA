import type { Build } from "./domain";
type Preset = { name: string; art: string; requires?: string };
type FieldPresets = Record<string, Preset[]>;
const entries = (values: string, art: string): Preset[] =>
  values.split("|").map((name) => ({ name, art }));
export function presets(id: string, b: Build, owned: string[]): FieldPresets {
  const kagune = b.kagune || "07.rinkaku";
  const methods: Record<string, FieldPresets> = {
    "02.body": {
      "Build and proportions": entries(
        "Lean|Balanced|Broad|Compact",
        "02.body",
      ),
      "Skin tone": entries("Pale|Light|Olive|Brown|Deep", "02.face"),
    },
    "02.face": {
      "Face shape": entries("Oval|Angular|Round|Square", "02.face"),
      Features: entries("Soft lines|Defined jaw|High cheekbones", "02.face"),
    },
    "02.hair": {
      "Cut and length": entries(
        "Short crop|Shoulder-length|Long|Undercut",
        "02.hair",
      ),
      "Hair color": entries("Black|Brown|White|Silver|Dyed", "02.hair"),
    },
    "02.eyes": {
      "Iris color": entries("Brown|Gray|Blue|Green|Amber", "02.eyes"),
      "Kakugan details": owned.some(
        (x) =>
          x === "03.quinx" ||
          ([
            "03.ordinary-human",
            "03.half-human",
            "03.werewolf",
            "03.xian-immortal-human",
          ].every((y) => x !== y) &&
            x.startsWith("03.") &&
            !x.includes("vampire")),
      )
        ? entries(
            "Classic red iris|Thin crimson ring|Broken crimson ring",
            "02.eyes",
          )
        : [],
    },
    "02.distinguishing-marks": {
      Placement: entries(
        "Brow|Cheek|Shoulder|Forearm",
        "02.distinguishing-marks",
      ),
    },
    "07.kagune-appearance": {
      Silhouette: entries(
        kagune === "07.ukaku"
          ? "Swept wing|Feathered wing|Tapered wing"
          : kagune === "07.koukaku"
            ? "Flat plate|Layered carapace|Angular shield"
            : kagune === "07.bikaku"
              ? "Tapered tail|Segmented tail|Ribbon tail"
              : "Rope-like tendril|Hooked tendril|Segmented tendril",
        kagune,
      ),
      "Pattern and texture": entries("Smooth|Ribbed|Veined|Mottled", kagune),
      Asymmetry: entries("Balanced|Left-biased|Right-biased", kagune),
    },
    "07.projectile-shape": {
      Shape: entries("Splinter|Needle|Facet", "07.projectile-shape"),
      "Visual signature": entries(
        "Matte crimson|Glassy red|Black with crimson edges",
        "07.projectile-shape",
      ),
    },
    "07.morphology": {
      "Armor silhouette": entries(
        "Ribbed carapace|Layered plates|Spined shell",
        "07.morphology",
      ),
      Coverage: owned.includes("07.full-kakuja")
        ? entries("Torso shell|Full-body shell", "07.full-kakuja")
        : entries("Torso shell", "07.half-kakuja"),
    },
    "07.dragon-form-and-progression": {
      "Body form": entries("Serpentine|Coiled|Radial", "07.dragon"),
      Core: entries("Central|Offset", "07.dragon"),
      Offshoots: owned.includes("07.controlled-dragon")
        ? entries("Clustered|Distributed", "07.controlled-dragon")
        : entries("Clustered", "07.dragon"),
    },
    "08.kakuhou-donor": {
      Donor: entries("Ukaku donor", "07.ukaku").concat(
        entries("Koukaku donor", "07.koukaku"),
        entries("Rinkaku donor", "07.rinkaku"),
        entries("Bikaku donor", "07.bikaku"),
      ),
    },
    "09.war-form": {
      Build: entries(
        "Lean hunter|Broad guardian|Long-limbed runner",
        "09.war-form",
      ),
      Coat: entries("Ash|Black|Russet|White", "09.war-form"),
    },
    "09.supernatural-transformation-creator": {
      Form: [
        { name: "War form", art: "09.war-form" },
        ...[
          ["Partial change", "09.partial-transformation"],
          ["Wolf form", "09.wolf-form"],
          ["Dire form", "09.dire-form"],
        ]
          .filter(([, key]) => owned.includes(key))
          .map(([name, art]) => ({ name, art })),
      ],
      Silhouette: entries("Lean|Broad|Long-limbed", "09.war-form"),
    },
    "10.ibm-appearance": {
      Silhouette: entries("Humanoid|Angular|Hunched", "10.ibm-appearance"),
      "Banding and texture": entries(
        "Tight banding|Loose strips|Layered bands",
        "10.ibm-appearance",
      ),
    },
    "10.kamui": {
      "Intended variant": entries(
        "Remote transfer|Self-transfer and intangibility",
        "10.kamui",
      ),
      Eye: entries("Left eye|Right eye", "10.sharingan"),
    },
    "13.quinque-creator": {
      "Shape and finish": entries(
        "Blade profile|Polearm profile|Shield profile",
        "13.quinque-creator",
      ),
      "Donor and material": entries("Ukaku", "07.ukaku").concat(
        entries("Koukaku", "07.koukaku"),
        entries("Rinkaku", "07.rinkaku"),
        entries("Bikaku", "07.bikaku"),
      ),
    },
    "13.arata-creator": {
      Plating: entries("Ribbed|Segmented|Layered", "13.arata-creator"),
      Fit: entries("Close-fit|Jointed|Padded", "13.arata-creator"),
    },
    "13.mask-creator": {
      Shape: entries("Half mask|Mouth cover|Full face", "13.mask-creator"),
      "Surface and markings": entries(
        "Flat black|Bone white|Crimson seams",
        "13.mask-creator",
      ),
    },
    "14.custom-companion": {
      Role: entries("Friend|Rival|Partner", "14.custom-companion"),
    },
  };
  return methods[id] ?? {};
}
