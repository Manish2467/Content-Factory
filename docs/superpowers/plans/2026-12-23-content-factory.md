# Content Factory Implementation Plan

> Executed natively in one session; the user said "build it". No git commits (not a repository, none requested).

**Goal:** a daily Nepali-English explainer reel pipeline with two human approvals.
**Architecture:** `src/pipeline.js` owns the job state machine and every action. The CLI, Telegram bot and dashboard only call it. Each stage reads and writes plain files in `output/<id>/`.
**Tech stack:** Node 20+ ESM, Remotion 4, ffmpeg, Anthropic SDK, fetch for other services.
**Spec:** ../specs/2026-12-23-content-factory-design.md

## Global constraints
- 1080x1920, 30 fps, H.264 CRF 17, AAC; seven beats; 600-900 narration characters.
- Dashboard binds 127.0.0.1 and rejects foreign Host/Origin.
- Paid calls pass `assertBudget()` first and are recorded after.
- Demo and unreviewed output is always labelled; demo reels cannot be posted.

## Review focus
1. Numbers in mixed scripts are misread -> `test/normalize.test.js`
2. Captions drift when spoken text differs from displayed text -> `test/timeline.test.js`
3. Double tap or stale button repeats an action -> `test/pipeline.test.js`
4. A stranger messages the bot, or a website calls the dashboard -> `test/security.test.js`
5. Crash mid-render leaves a job stuck -> `test/pipeline.test.js`

## Tasks
- [x] 1 Core: `config.js`, `util.js`, `normalize.js` (`speak(text) -> {display, spoken, pieces}`), `script.js` (`validateScript`, `sanitizeScript`), `usage.js`, `jobs.js`, `bank.js`
- [x] 2 Stages: `llm.js`, `research.js`, `write.js` (writer + reviewer), `tts.js`, `broll.js`, `sound.js`
- [x] 3 Render: `timeline.js` (`buildTimeline`), `render/`, `render.js`
- [x] 4 Finish: `qc.js`, `pack.js`, `instagram.js`
- [x] 5 Front ends: `pipeline.js`, `cli.js`, `bot.js`, `dashboard.js`, `autostart.js`
- [x] 6 Verify: `npm test`, demo render, look at frames, drive the dashboard
