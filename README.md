# Augustine Championship 5.0

Tournament site for AC 5.0 (DSYM Karol Bagh · tech support by CAC). Next.js (App Router, TypeScript) + Tailwind.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Where things live

- `lib/content.ts`: edition, venue, dates, links and contact (moves to Supabase in phase 2)
- `components/story/config.js`: story intro text, chapters, shop signs, banners, palettes, photos
- `components/story/engine.js`: story intro drawing code (ported from `story-intro.html`)
- `public/logos`, `public/photos`, `public/banners`: web images

The original prototypes (`story-intro.html`, `register.html`, `teams.js`) are kept as they are.

Credits: Illustration style adapted from Lemo-Opuscar by Lemomo (LemoLab), Silkscreen Travel Poster, CC BY-NC 4.0; engine code MIT.
