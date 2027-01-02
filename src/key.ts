// The only thing that says who a player is: a random key that stays on their device.
export const hexOf = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
/** A one-way mark of the key, which is all the server keeps. Empty when there is no proper key. */
export async function markOf(req: Request): Promise<string> {
  const key = req.headers.get("x-key") ?? "";
  if (!/^[0-9a-f]{32}$/.test(key)) return "";
  return hexOf(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`pop-world ${key}`))).slice(0, 8));
}
