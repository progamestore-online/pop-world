import { COUNTRIES } from "../web/src/game/atlas.ts";
export const countries = COUNTRIES.length;
export const everyName = () => COUNTRIES.flatMap((c) => [...c.her.split(" "), ...c.him.split(" ")]);
