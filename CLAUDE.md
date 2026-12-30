# pop-world

A music company game on ProGameStore: solo artists and bands from all over the world.

- Subdomain: `pop-world.progamestore.online`
- Dev: `pnpm install && pnpm dev`
- Build: `pnpm build`
- Test: `pnpm typecheck && pnpm test`
- Deploy: `git push origin main` (GitHub Actions runs `wrangler deploy`)

MIT-licensed, no tracking. For platform conventions, read
https://raw.githubusercontent.com/progamestore-online/storefront/main/SKILLS.md
before writing or changing anything.

## Notes

- One shared world for all players. No chat, no joining or leaving.
- No player types their own name. Company names are one ordinary word, checked in `web/src/game/safe.ts` on the client and the server.
- All artists are invented. Keep clothes modest and stories free of romance.
