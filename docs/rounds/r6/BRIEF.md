# Round 6: Robin's voice note 2026-12-05-223307 (days 1-12)

Project: ~/Projects/liminal-advent-calendar (three.js r187 WebGPU advent calendar, 24 doors, a horror behind each).
Robin's sandbox: work to completion without checking in.

## The note
- Transcript and timeline: ~/Notes/voice/2026-12-05-223307/note.md. Each sentence is interleaved with the frames
  (shots/) on screen as he said it. Your part is a line range of that file, given in your prompt.
- Open the frame just after every request's sentence. "This", "here" and "down here" only make sense from the frame,
  and his day numbers are spoken ("Levin" is eleven), so confirm WHICH door he is looking at from the frame
  (the calendar's door numbers, the address bar `?day=`), never from the words alone. If a frame doesn't match,
  look one or two either side; late in the note frames may run ahead of the sentence times.
- Write your list of requests, each with its frame file, to /tmp/liminal-r6/<your-name>.md before you start, and keep
  it current as a hand-over (done / partly / not done, what's next).

## Read first
docs/HORROR-CONTRACT.md (module shape `{name, presentFor, replayFrom?, build(kit) -> {root, update(s), look(s)}}`,
replay blends via s.fromStatic / s.fromWake), docs/MOTION.md (standards S1-S23, V*, J*), docs/PERFORMANCE.md,
docs/SOUND.md, docs/HORRORS.md, public/js/horrors/kit.js. Checks: tools/motion/run.mjs + analyse.mjs,
tools/clip.mjs (--wake checks the static restore). Robin's standing bar: every day at day 1's quality, movement that
looks good and satisfying, it should sound good, and nothing clips through walls.

## Working
- Your own git worktree on your own branch (git worktree add /tmp/<name>-wt -b <name> master). Commit each step with
  explicit paths and descriptive messages, no AI attribution of any kind (no Co-Authored-By, no Claude-Session line,
  no tool name). Never commit public/lab/days.json, deploy.json, tools/*-tmp.mjs. To land: git fetch, rebase on
  origin/master, run the checks for the days you touched, push to origin master. Other agents land on master too:
  rebase, never force-push. Push after each finished day so a stop loses little.
- Only touch your own days' files. Shared files (kit.js, main.js, audio, doors.js, render/, the day order) only where
  your prompt says so; keep those edits small and land them early.
- Verify from recorded data (motion run, clip check, sampled positions), screenshots only for the look. Desktop and
  portrait (?portrait) both. No console errors. Local server: pick a free port, serve public/, kill only your own
  processes (pgrep -fl first, options before the pattern).
- Tickets: tix project liminal-advent-calendar. export TIX_AUTHOR=<your-name> TIX_MODEL=opus-5.5. One ticket per day
  (or per request where big), note id 2026-12-05-223307 in the body, key frames attached with
  `tix attach REF voice:2026-12-05-223307/<file> --caption C`, `tix start` before editing, `tix note` as you go,
  `tix review` when landed. No `tix comment`.
- Usage: the weekly hard cap is 30% (`claude-usage`). At 30% stop where you stand: commit, push, hand-over current.
- Never invent facts. Real 3D models only from a small, licensed source, credited.

## Report
Per request: done / partly / not done, and why. Commits landed. The full https link to see each day
(http://... local server is fine, or https://liminal-advent-calendar.projects.localhost/?day=N if Caddy serves it).
Anything that needs Robin's decision. What you could not verify.
