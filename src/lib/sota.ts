import { getCollection, type CollectionEntry } from "astro:content";
import { DEFAULT_LOCALE, LOCALE_TAG, type Locale } from "../i18n/ui";

export type Beitrag = CollectionEntry<"beitraege">;

/**
 * Alle veroeffentlichten Beitraege einer Sprache, neueste zuerst.
 *
 * Deutsch liegt direkt unter src/content/posts/*.md (kein Praefix, wie
 * bei den Seiten-Adressen selbst); Englisch und Spanisch je in einem
 * Unterordner (en/, es/), den derselbe Glob-Lader automatisch mitnimmt
 * — id traegt dann den Ordner mit ("en/hoellengebirge-ueberquerung").
 * Ein Beitrag, den es in einer Sprache noch nicht gibt, fehlt dort
 * einfach, statt als kaputter Link zu erscheinen.
 */
export async function alleBeitraege(lang: Locale = DEFAULT_LOCALE): Promise<Beitrag[]> {
  const alle = await getCollection("beitraege", ({ data, id }) => {
    if (data.entwurf) return false;
    const hatPraefix = id.includes("/");
    return lang === DEFAULT_LOCALE ? !hatPraefix : id.startsWith(`${lang}/`);
  });
  return alle.sort((a, b) => b.data.datum.valueOf() - a.data.datum.valueOf());
}

/** Ohne die zurueckgestellten — fuer alles, was Beitraege anbietet. */
export async function aktiveBeitraege(lang: Locale = DEFAULT_LOCALE): Promise<Beitrag[]> {
  return (await alleBeitraege(lang)).filter((b) => !b.data.ruht);
}

/** Die reine Kennung ohne Sprachordner, fuer Links auf denselben Beitrag. */
export function blossId(b: Beitrag): string {
  const i = b.id.indexOf("/");
  return i === -1 ? b.id : b.id.slice(i + 1);
}

/** Nur die Gipfelaktivierungen — Ausruestungsbeitraege fallen raus. */
export function nurAktivierungen(beitraege: Beitrag[]): Beitrag[] {
  return beitraege.filter((b) => b.data.sota);
}

/** Ein Gipfel, wie ihn die Tabelle braucht — samt Herkunftsbeitrag. */
export interface Gipfel {
  referenz: string;
  gipfel: string;
  hoehe?: number;
  punkte: number;
  datum: Date;
  beitrag: Beitrag;
}

/**
 * Alle Gipfel eines Beitrags, der Hauptgipfel zuerst.
 *
 * Eine Tour ueber drei Gipfel steht in EINEM Beitrag; die Tabelle
 * soll trotzdem drei Zeilen zeigen und die Jahressumme drei Gipfel
 * zaehlen.
 */
export function gipfelVon(b: Beitrag): Gipfel[] {
  const raus: Gipfel[] = [];
  if (b.data.sota) {
    raus.push({ ...b.data.sota, datum: b.data.sota.datum ?? b.data.datum, beitrag: b });
  }
  for (const w of b.data.weitereGipfel ?? []) {
    raus.push({ ...w, datum: w.datum ?? b.data.datum, beitrag: b });
  }
  return raus;
}

/** Alle Gipfel aus mehreren Beitraegen, neueste zuerst. */
export function alleGipfel(beitraege: Beitrag[]): Gipfel[] {
  return beitraege.flatMap(gipfelVon).sort((a, b) => b.datum.valueOf() - a.datum.valueOf());
}

/** Nach Jahr gruppiert, Jahre absteigend. */
export function nachJahr(beitraege: Beitrag[]): [number, Beitrag[]][] {
  const gruppen = new Map<number, Beitrag[]>();
  for (const b of beitraege) {
    const jahr = b.data.datum.getFullYear();
    if (!gruppen.has(jahr)) gruppen.set(jahr, []);
    gruppen.get(jahr)!.push(b);
  }
  return [...gruppen.entries()].sort((a, b) => b[0] - a[0]);
}

/** Summe eines Jahres fuer die Kopfzeile im Archiv. */
export function jahresbilanz(beitraege: Beitrag[]) {
  const g = alleGipfel(beitraege);

  return {
    beitraege: beitraege.length,
    gipfel: new Set(g.map((x) => x.referenz)).size,
    punkte: g.reduce((s, x) => s + x.punkte, 0),
  };
}

/** Alle vergebenen Schlagworte, nach Haeufigkeit. */
export function schlagworte(beitraege: Beitrag[]): string[] {
  const zaehler = new Map<string, number>();
  for (const b of beitraege)
    for (const s of b.data.schlagworte)
      zaehler.set(s, (zaehler.get(s) ?? 0) + 1);
  return [...zaehler.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
}

/**
 * Aus einem Schlagwort eine Adresse machen.
 * Umlaute werden ausgeschrieben, damit in der Adresszeile
 * /blog/schlagwort/ausruestung/ steht und nicht %C3%BC-Salat.
 */
export function alsAdresse(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Regel 7 — Unbekannt ist ein Strich, keine Null. */
export const STRICH = "——";
export function wert(v: number | string | undefined | null, einheit = "", lang: Locale = DEFAULT_LOCALE): string {
  if (v === undefined || v === null || v === "") return STRICH;
  return typeof v === "number"
    ? v.toLocaleString(LOCALE_TAG[lang]) + (einheit ? " " + einheit : "")
    : v;
}

export function datumLang(d: Date, lang: Locale = DEFAULT_LOCALE): string {
  return d.toLocaleDateString(LOCALE_TAG[lang], { day: "2-digit", month: "long", year: "numeric" });
}
export function datumKurz(d: Date, lang: Locale = DEFAULT_LOCALE): string {
  return d.toLocaleDateString(LOCALE_TAG[lang], { day: "2-digit", month: "short" });
}
export function datumIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
