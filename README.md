# Portfolio Studio

- [Visit Hasti’s portfolio and résumé](https://hasti-hasani.github.io/portfolio-room/?nosw=home)
- [Open the 3D fashion studio directly](https://hasti-hasani.github.io/portfolio-room/studio/)

## Commands

```
npm install        # once
npm run dev        # local site with live reload: http://localhost:5173
npm run build      # production build into dist/
npm run preview    # serve the build: http://localhost:4173
npm run lint
```

Pushing to `main` builds and publishes the site automatically (`.github/workflows/deploy.yml`).

The production build uses relative links and can be served at a domain root or under `/portfolio-room/`.

## Where things are

- `src/content/portfolio.js`: homepage and résumé content. See [the content guide](CONTENT_GUIDE.md).
- `public/cv/`: upload your PDF here and set its path in the homepage content file.
- `src/content.js`: studio text, links and images.
- `public/studio/assets/`: photos, textures, models, sounds and music, served as they are.
- `src/world/`: one file per part of the room (desk, bookshelf, rack, lounge…).
- `src/systems/`: walking, clicking, sound, music, day and night, the render loop, performance.
- `src/ui/`: the side panel, the 3D garment viewer, and the plain 2D fallback page.
- `src/core/`: renderer, loaders, materials and shared building helpers.

Add `?stats` to the address to see the frame rate and draw calls.
`_source/` (not published) keeps the original files of compressed assets.

