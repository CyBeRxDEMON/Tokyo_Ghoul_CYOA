export const kinds = ["Ukaku", "Koukaku", "Rinkaku", "Bikaku"] as const;
export type Kind = (typeof kinds)[number];
export const styles = {
  Ukaku: ["Fan", "Swept", "Quills"],
  Koukaku: ["Shield", "Blade", "Mantle"],
  Rinkaku: ["Coil", "Whip", "Hook"],
  Bikaku: ["Crescent", "Lance", "Crest"],
};
export const anatomy = {
  Ukaku: "Crystalline wings · upper back",
  Koukaku: "Layered armor · shoulder blades",
  Rinkaku: "Muscular tendrils · lower back",
  Bikaku: "Segmented tail · tailbone",
};
export type Form = {
  style: number;
  count: number;
  length: number;
  spread: number;
  curl: number;
  color: string;
  accent: string;
  finish: number;
};
export type Forms = Partial<Record<Kind, Form>>;
export function defaultForm(k: Kind): Form {
  return {
    style: 0,
    count: { Ukaku: 2, Koukaku: 1, Rinkaku: 4, Bikaku: 1 }[k],
    length: 100,
    spread: 45,
    curl: 0,
    color: {
      Ukaku: "#943749",
      Koukaku: "#60464b",
      Rinkaku: "#8c2635",
      Bikaku: "#684047",
    }[k],
    accent: {
      Ukaku: "#c18b83",
      Koukaku: "#985747",
      Rinkaku: "#ac6558",
      Bikaku: "#ac7964",
    }[k],
    finish: 55,
  };
}
export function readForms(input: unknown): Forms {
  const result: Forms = {};
  if (!input || typeof input !== "object") return result;
  for (const kind of kinds) {
    const value = (input as Record<string, unknown>)[kind];
    if (!value || typeof value !== "object") continue;
    const f = defaultForm(kind);
    for (const [key, min, max] of [
      ["count", 1, 8],
      ["style", 0, 2],
      ["length", 55, 175],
      ["spread", 0, 100],
      ["curl", -75, 75],
      ["finish", 0, 100],
    ] as const) {
      const n = (value as Form)[key];
      if (Number.isFinite(n))
        f[key] = Math.round(Math.max(min, Math.min(n, max)));
    }
    for (const key of ["color", "accent"] as const) {
      const color = (value as Form)[key];
      if (typeof color === "string" && /^#[a-f0-9]{6}$/i.test(color))
        f[key] = color;
    }
    result[kind] = f;
  }
  return result;
}
