# Skills used by the script check

Unchanged copies, downloaded on 24 December 2026. Both are under the MIT licence, kept in each folder.

- `content-skills/` from https://github.com/vyralcontent/content-skills (Vyral): openings, closing asks, short videos
- `marketingskills/` from https://github.com/coreyhaines31/marketingskills (Corey Haines): copywriting, copy editing

The app does not read these files. Their advice was turned into rules for Nepali and English in `src/coach.js`, which runs on this computer with no AI and no internet. The files are here as the source of those rules, and for anyone using Claude Code in this folder. They are other people's general advice, not a promise of views.

# Animation skills

- `animation-skills/` is an unchanged copy of https://github.com/artemnovitckii/claude-animation-skills (MIT licence, kept in the folder), downloaded on 27 December 2026.
- `animation-lib/` holds what the scenes run on: GSAP 3.12.5 (GSAP's standard no-charge licence, https://gsap.com/standard-license; read it before turning this app into a public animation tool for others) and three.js 0.169.0 (MIT, see `THREE-LICENSE`).
- `previews/` holds one sample video per skill, made on this computer from those files.

The app does read these. `src/skill-list.js` says what can be changed in each scene, and `src/skills.js` fills in a copy, adds Nepali letters and makes the clip. The author's own tools (HyperFrames, Playwright, voice models) are not needed and not installed.

# Handmade styles and caption looks

Downloaded on 28 December 2026. Their licence texts are in `licences/`.

- **Subtle** (MIT, © 2026 Refs): the ideas for the caption looks in `render/captions.jsx`, and the Poppins letters (Open Font License).
- **papercut-explainer** (MIT, © 2026 sanat): the 24 rooms in `render/assets/paper/`, 14 sounds in `brand/sfx/` (made louder) and the page turn in `render/formats/craft.jsx`. Its author states that 16 of the rooms were made with an AI image model and 8 were drawn in code (see `licences/papercut-explainer-THIRD_PARTY.md`).
- **animation-styles** (MIT, © 2026 Deenu Khan): the ideas for the chalkboard, crayon, red paper, shadow puppet, pixel and clay styles. The drawings were made for this project.
