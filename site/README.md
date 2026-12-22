# Telltale product site

The launch page for Telltale. Its layout, type scale and pacing are rebuilt from Oryzo AI (Lusion, Awwwards
Site of the Month), with Telltale's own lamp, palette, copy and data. It's a product page, not a case study.

```
npm install
npm run data      # rebuilds src/data.json from ../src/core, the snapshots and the benchmark
npm run dev       # http://127.0.0.1:5180
npm run build && npm run preview   # production build on http://127.0.0.1:5181
```

Add `?calm` to the URL to see the reduced-motion layout (the same one `prefers-reduced-motion` gets).

## What is real
Every number, date, quote and chart comes from `src/data.json`, which `scripts/site_data.mjs` builds from the detector:
the 2013 Sonata engine signal (lit 31 Mar 2016, recall 17V226 365 days later), the 8 verbatim NHTSA quotes, the
month-by-month replay of the four demo lines, and the held-out benchmark (102 vehicle-years).
Sample values: the work item keys (TT-1, TT-2) in the product screens.

## Still needed from a human
- The two install buttons (`data-todo` in index.html) need the Marketplace listing and the public repo URL.

## Map from Oryzo
| Oryzo | Telltale |
|---|---|
| Blueprint of the coaster while loading | Blueprint of the engine telltale while loading |
| Coaster on a cutting mat | The lamp on a drafting mat |
| "Isn't just a coaster." | "Isn't just a warning light." |
| "Powered by AI*" | "Lit a year early*": the real Sonata replay, the lamp lights, the screen edge glows |
| "So portable, it's wearable" gallery | "In the drivers' own words": verbatim complaint cards |
| Feature panels and formulas | Wide net (PRR), strict check, 10x fewer false alarms |
| Smart flip encryption demo | Replay any vehicle on any month |
| Grip-locked antislip | One signal, one work item (crash map) |
| "sustainability" light chapter | "built in" (Forge) with three cards |
| Reviews table | Track record: recalls it lit early on cars it never saw |
| Choose your own ORYZO | Choose where you see Telltale: the real screens |
| Footer pitch | Every recall started as a complaint somebody filed |
