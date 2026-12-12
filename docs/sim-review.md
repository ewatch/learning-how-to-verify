# Reviewing the simulators

Three checks, from cheap to expensive. Run them in this order: each finds what the one before cannot.

## 1. Engine: every setting, many samples

`npx vitest run tests/unit/sim-scenarios.test.ts` runs every engine against `src/sim/scenarios.ts`. The table lists each setting a learner can pick and the outcome codes that teach its lesson. Simulators with random samples are run over many samples, from the sample the page shows first.

A setting marked `known` does not meet its expectation yet. Its test expects the mismatch and fails once the fix lands; remove the marker with the fix.

## 2. Page: every setting, recorded

```sh
npm run build
npm run record:sims -- --scenarios --out reports/sim-recordings-main
```

For each setting the recorder loads a fresh page, makes the setting through the UI, records the frames and reads the outcome code the page shows (`data-cause` on the result panel, `data-outcome` on simulators without it). `findings.json` lists expected and shown codes; the player marks each setting ✓ or ✗ and jumps to its frames on click. Settings that need typed code are listed as "not driven".

This finds pages that compute or show a different result than the engine, and settings a learner cannot reach.

## 3. People: look at the frames

Open `reports/sim-recordings-main/index.html` and check each setting against this list. Record a finding with the simulator, the setting id and the frame time.

- **One story.** The diagram, the table and the result panel say the same thing. A red element means a failure the learner caused or found, not noise.
- **Order.** Animations finish before the result appears. The result does not change after it appears.
- **Numbers.** Every number in the text matches the table or the diagram (counts, rates, limits, line numbers).
- **Lesson.** The verdict names what this setting shows. "Next" suggests a setting that teaches something new.
- **Mobile.** Record again with `--mobile`. Nothing overlaps, nothing is cut off, no horizontal scroll.
- **German.** Record again with `--lang de`. The German text says the same as the English, technical terms stay English.
- **Reduced motion.** Record again with `--reduced-motion`. The result is the same, without movement.

Fix findings in one branch: engine logic in `src/sim/engine/` with a test, rendering in `src/sim/ui/`. Record again and compare the old and new recordings side by side.
