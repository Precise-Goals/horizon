# Horizon web app

React 19, Vite, Tailwind and TypeScript, run with Bun.

```bash
bun install
cp .env.example .env    # Firebase web settings, never secrets
bun run dev             # http://localhost:5173, use `bun run start` in the root folder to start the API too
bun test
bun run build
```

- **Add a page:** add the route in `src/App.tsx` and its title and description in `src/lib/seo.ts`. A test fails if one is missing.
- **Page title band:** use `components/tech/PageHeader`.
- **Colours:** cream `#FFF8F0`, ink `#1A1A1A`, cobalt `#0047AB`, amber `#FFD166` for highlights.
- **Text:** no smaller than 12px, no heavier than semibold.

See [Docs/ARCHITECTURE.md](../../Docs/ARCHITECTURE.md) for how the parts fit together.
