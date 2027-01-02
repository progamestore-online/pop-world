# Pop World

Be a singer or a band. Make songs, covers, clips and videos, and release them whenever you like, as many as you want. Follow other artists and see the charts for the whole world, a region or a country. One profile is one artist.

Play it at [pop-world.progamestore.online](https://pop-world.progamestore.online).

- Every artist and song in the game is invented.
- Everyone's acts share one world chart. There is no chat, only ready-made comments.
- Artist names are picked, never typed, and the server checks them again. Children's names and swearing are refused.

## Run it

```sh
pnpm install
pnpm build
pnpm exec wrangler dev
```

`pnpm test` plays the game by itself for many days and checks the rules and the names.

## Where things are

- `web/src/game`: the rules, songs, places and name checks
- `web/src/ui`: the screens
- `web/src/art`, `web/public/cast`: the stages and the 3D people
- `web/public/audio`: the singing, made with `web/scripts/songs.py` and `voices.py`
- `src`: the server, one Cloudflare Durable Object that holds the shared world

## Credits

Songs, words and beats are original and MIT licensed with the code. Singing voices come from Kokoro (Apache 2.0). Instrument sounds come from FluidR3 GM, © 2000-2002, 2008 Frank Wen (MIT). The people are built from VRoid sample models (CC0). Name safety uses obscenity (MIT) and the LDNOOBW word list (CC BY 4.0). Fonts are Manrope and Fraunces (OFL).

## Songs from an AI assistant

A player can link their own AI assistant (any app that takes a remote MCP connector) to their artist, at `https://pop-world.progamestore.online/mcp`. The player allows it on a page of the game, `/link`, on the device where the artist is, or with an eight digit code from Me, Settings, AI songs.

- `src/mcp.ts` holds the tools: see the artist, browse the words and music, make a song, take back a waiting song. They pick from the ready parts only, so no text from outside gets into the game.
- `src/studio.ts` keeps the links, codes and waiting songs. A song waits for the player, who listens, changes, records and releases it. An assistant can't release, post or delete.
