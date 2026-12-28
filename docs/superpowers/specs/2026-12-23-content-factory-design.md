# Content Factory: design (approved 2026-12-23)

**Intent.** Run the user's own Nepali-English tech explainer channel: one 60-75 s vertical reel a day, with a person approving only the script and the final video.

**Goals.** Topic bank -> research -> script -> second-vendor review -> approval -> voice -> visuals -> render -> quality check -> approval -> posting pack -> optional Instagram post -> learn from views. Telegram bot and local dashboard are two front ends over the same job actions.
**Extras.** Demo mode without keys, local dashboard, automatic quality check, monthly spending cap, SRT subtitles and sources in each pack.
**Non-goals.** Browser-driven posting to other platforms. Cloud hosting.
**Anti-goals.** Spending money or posting publicly without approval; silent fallbacks that pass a mock off as real output.

**Approaches.**
1. Node.js + Remotion (picked): closest to the original, rich animation. Trade-off: companies over three people need a paid Remotion licence.
2. Chrome + ffmpeg custom renderer: no licence, more work, simpler animation.
3. Copying the MIT source: fastest, but the user asked not to clone or download.

**Constraints.** Node 20+, macOS, ffmpeg. Keys are entered by the user in `.env`. Dashboard listens on 127.0.0.1 only. All identity lives in `channel.json`.

**Builder's calls.** ESM JavaScript, Node's built-in test runner, plain `fetch` for every service (few dependencies), one folder per job under `output/`.
