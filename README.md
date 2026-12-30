# Pop World

Run a music company. Hold auditions, sign solo singers and bands from all over the world, record songs, release them and climb the world chart.

Play it at [pop-world.progamestore.online](https://pop-world.progamestore.online).

- Every artist, song and company in the game is invented.
- Everyone's acts share one world chart. There is no chat, only ready-made comments.
- Company names are one ordinary word. People's names and swearing are refused, in the game and again on the server.

## Run it

```sh
pnpm install
pnpm build
pnpm exec wrangler dev
```

`pnpm test` plays many weeks of the game by itself and checks the rules and the names.

## Where things are

- `web/src/game`: the rules, songs, places and name checks
- `web/src/ui`: the screens
- `web/src/art`, `web/public/cast`: the stages and the 3D people
- `web/public/audio`: the singing, made with `web/scripts/songs.py` and `voices.py`
- `src`: the server, one Cloudflare Durable Object that holds the shared world

## Credits

Songs, words and beats are original and MIT licensed with the code. Singing voices come from Kokoro (Apache 2.0). The people are built from VRoid sample models (CC0). Name safety uses obscenity (MIT) and the LDNOOBW word list (CC BY 4.0). Fonts are Manrope and Fraunces (OFL).
