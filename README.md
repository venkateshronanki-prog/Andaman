# My Trips

A family travel app (installable web app for iPhone). It opens on a trip shelf, keeps finished trips as
read-only memories, and gives every new trip its own look.

- **Home (`index.html`, `home.js`, `home.css`)**: trip shelf, Passport (stats, map, badges), Family
  (people and an encrypted documents vault), Kit (reusable packing lists, currency helper).
- **Trip (`trip.html?t=<id>`, `app.js`, `app.css`)**: day plans with a live Now card, bookings and
  offline documents, lists, money, photos, Kiana and Mother modes. Completed trips open as Memories
  (photo timeline, slideshow, trip book) and stay read-only unless Edit is switched on.
- **Trips**: Andaman is built in (`payload.js`). Other trips are encrypted files listed in
  `trips.json`, each with an optional stylesheet (`t-<id>.css`). Add them with `tools/mktrip.py`.

Everything personal is encrypted with the family passphrase before it reaches this repo or Firestore.
Tests live in `tools/tests`.
