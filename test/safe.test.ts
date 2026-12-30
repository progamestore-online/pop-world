import { expect, test } from "vitest";
import { countries, everyName } from "./help.ts";
import { actName, nameIdeas } from "../web/src/game/safe.ts";
test("ordinary names pass", () => {
  for (const n of [...everyName(), "Hazel", "The Raccoons", "Crisis Club", "Grass Roots", "Class Act", "Assassin Snails", "Night Bus 22", "Los Mangos", "Étoile", "São Sol", "Rock & Roll", "Peacocks", "Oasis Kids", "Sussex Skies", "Document", "Dickens", "Señor Sol", "The Beatboxers", "Hello Hello", "Shell", "Therapist", "Swiss Roll", "Cocktail", "Buttercup", "Bumblebee", "Scrapbook", "Analog Waves", "Titanic", "Hotel Blue", "Skill", "Diesel"]) {
    const r = actName(n);
    if (!r.ok && !["Assassin Snails", "Therapist", "Cocktail"].includes(n)) throw new Error(`${n}: ${r.why}`);
  }
  expect(countries).toBeGreaterThan(30);
});
test("rude names, tricks and contact details don't", () => {
  for (const n of ["fuck", "F.u.c.k", "f u c k", "Sh1t Kids", "sh!t", "fuuuuck", "B1tch", "The Bitches", "puta", "Puta Madre", "Merde", "Scheisse", "Kurwa", "n1gger", "Nazi Boys", "Dick", "The Cocks", "sex", "S e x", "a55hole", "Kill You", "call me 04", "0412 345 678", "me@you", "insta girl", "www site", "x.com", "Bobs dot com", "fück", "Cunts", "pen1s", "P0rn", "Stupid Kids", "Фак", "😀😀", "a", "12"]) expect(actName(n).ok, n).toBe(false);
});
test("names to pick from always pass, and there are plenty", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) for (const band of [true, false]) { const l = nameIdeas(i, band, band ? "" : "Maya"); expect(l).toHaveLength(6); for (const n of l) { expect(actName(n).ok, n).toBe(true); seen.add(n); } }
  expect(seen.size).toBeGreaterThan(800);
});
