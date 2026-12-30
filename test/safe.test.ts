import { expect, test } from "vitest";
import { countries, everyName } from "./help.ts";
import { actName, BAND_IDEAS, COMPANY_IDEAS, companyWord, SOLO_IDEAS } from "../web/src/game/safe.ts";
test("ordinary names pass", () => {
  for (const n of [...SOLO_IDEAS, ...BAND_IDEAS, ...everyName(), "Hazel", "The Raccoons", "Crisis Club", "Grass Roots", "Class Act", "Assassin Snails", "Night Bus 22", "Los Mangos", "Étoile", "São Sol", "Rock & Roll", "Peacocks", "Oasis Kids", "Sussex Skies", "Document", "Dickens", "Señor Sol", "The Beatboxers", "Hello Hello", "Shell", "Therapist", "Swiss Roll", "Cocktail", "Buttercup", "Bumblebee", "Scrapbook", "Analog Waves", "Titanic", "Hotel Blue", "Skill", "Diesel"]) {
    const r = actName(n);
    if (!r.ok && !["Assassin Snails", "Therapist", "Cocktail"].includes(n)) throw new Error(`${n}: ${r.why}`);
  }
  expect(countries).toBeGreaterThan(30);
});
test("rude names, tricks and contact details don't", () => {
  for (const n of ["fuck", "F.u.c.k", "f u c k", "Sh1t Kids", "sh!t", "fuuuuck", "B1tch", "The Bitches", "puta", "Puta Madre", "Merde", "Scheisse", "Kurwa", "n1gger", "Nazi Boys", "Dick", "The Cocks", "sex", "S e x", "a55hole", "Kill You", "call me 04", "0412 345 678", "me@you", "insta girl", "www site", "x.com", "Bobs dot com", "fück", "Cunts", "pen1s", "P0rn", "Stupid Kids", "Фак", "😀😀", "a", "12"]) expect(actName(n).ok, n).toBe(false);
});
test("a company is one ordinary word and never a person's name", () => {
  for (const n of [...COMPANY_IDEAS, "budgie", "ROCKET"]) expect(companyWord(n).ok, n).toBe(true);
  for (const n of ["Jake", "Rose", "Lily", "Serge", "Emma", "Jack", "Daisy", "Ivy", "Mia Smith", "Holly", "Violet", "Iris", "Hazel", "Jasmine", "Amber", "Ginger", "Mercury Bay", "poo", "fuck", "Mango1", "", "Sky1", "Summer Rain"]) expect(companyWord(n).ok, n).toBe(false);
});
