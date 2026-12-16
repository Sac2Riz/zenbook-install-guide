# zenbook-install-guide

Static, bilingual (FR/EN) website: a beginner's tutorial to install Arch Linux + Hyprland on an
ASUS ZenBook Flip 13 (UX362FA) with the [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles).
Live on GitHub Pages since 2026-12-15: https://sac2riz.github.io/zenbook-install-guide/ (repository
`Sac2Riz/zenbook-install-guide`, branch `main`, root folder). The full requirements are in
[SPECIFICATIONS.md](SPECIFICATIONS.md): read it before changing the site, and keep it up to date.

## Audience

- A real beginner who has never used a Linux terminal.
- French AZERTY keyboard: the site must tell them how to type `/ . \ | ~` and similar characters.
- They usually follow the guide **on a phone** (or another PC) while the ZenBook is in text
  mode. Mobile (375 px wide) is the main target, not an afterthought.

## Talking to the user

- **Always talk to the user in French**: questions, explanations, summaries, plans.
- Everything written into the repository stays in English (code, comments, commit messages,
  this file, SPECIFICATIONS.md, README.md). The only French content is `i18n/fr.json` and
  `README.fr.md`.

## Sources of truth

1. **zenbook-dotfiles** (https://github.com/Sac2Riz/zenbook-dotfiles): README.md,
   docs/README.fr.md, docs/keybinds.md, docs/packages.md, docs/updating.md, docs/changes.md,
   pre-install.sh, install.sh, post-install.sh, system/. It is the truth for everything from
   cloning the dotfiles onwards, and for the pacstrap package list.
2. **sources/guide-base.md**: faithful transcription of the author's PDF guide (the PDF is in
   the root folder). The truth for the Arch base install (USB stick, BIOS, partitioning, btrfs,
   pacstrap, chroot, systemd-boot), *except* steps now done by `pre-install.sh` or
   `post-install.sh`: there, the scripts win (see SPECIFICATIONS.md, « Source decisions »).

Last zenbook-dotfiles commit reviewed: **5d6b0d9** (2026-12-15).

### Hard rule: never invent a command

- Every command shown on the site must come, character for character, from one of the
  sources above. The only allowed changes are the generic placeholders listed in
  SPECIFICATIONS.md (user name, hostname, Wi-Fi network name), which the user can personalise.
- If a source looks wrong, or the two sources contradict each other, **stop and ask the user**
  before choosing. Record each decision in SPECIFICATIONS.md, « Source decisions ».
- Never put personal data in the site or its repository: real user name, Wi-Fi name,
  e-mail, tokens.

## Code conventions

- All code is in English: file and folder names, variables, functions, CSS classes, comments,
  commit messages.
- **No displayed text in HTML or JavaScript.** Every visible string lives in `i18n/en.json`
  and `i18n/fr.json`. Both files have exactly the same keys and the same content (translated).
- **Only exception:** the `<noscript>` message in `index.html` and `express/index.html` (a short FR + EN sentence with a
  link to the zenbook-dotfiles README, since the site repository is private), because
  translations need JavaScript.
- Translation keys are English and describe the content: `steps.partitioning.warning`,
  `glossary.btrfs.definition`, `ui.copy.done`.
- Commands are **not** translated: they live once in `data/guide.json`, never in the i18n
  files. Only explanations change between languages. Single exception: the default of the
  ‹github› placeholder (`your-username` / `ton-pseudo`) comes from `personal.github.default`.
- User input (the « Personalise commands » panel) is always inserted as text (`textContent`),
  never as HTML.
- Plain HTML, CSS and JavaScript (ES modules), no build step, no framework, no runtime
  dependency. Fonts are self-hosted in `assets/fonts/`.
- Short comments, only where the code is not obvious.

## Folder structure

```
index.html            empty shell: layout landmarks, <noscript>, script/style links
express/index.html    shell of the express version (same layout, paths start with ../)
css/base.css          layout, typography scale, components shared by both themes
css/theme-trame.css   « Trame » theme (light, Swiss grid, red)
css/theme-essaim.css  « Essaim » theme (dark green, cream, vermilion)
js/app.js             hash router, rendering of pages from data + i18n
js/express.js         rendering of the one-page express version
js/ui.js              header, dialogs, callouts, tables, command blocks (both versions), progress panel
js/i18n.js            language detection, loading, lookup
js/store.js           safe localStorage wrapper and storage keys
js/dom.js             element and SVG icon helpers
js/rich.js            safe inline mini-markup (code, bold, links, tokens) rendered as text
js/progress.js        checkboxes, progress bar (localStorage)
js/copy.js            Copy buttons
js/personalise.js     user name / hostname / Wi-Fi placeholders (localStorage)
js/fx-trame.js        Trame header effects (Truchet tiling, noise rules)
js/fx-essaim.js       Essaim header effects (particle titles, scramble)
data/guide.json       structure of the guide: parts, steps, commands, flags (no prose)
data/express.json     structure of the express version: references to guide.json commands only
i18n/en.json          all English text
i18n/fr.json          all French text (same keys)
assets/fonts/         self-hosted woff2 fonts (OFL)
sources/guide-base.md source of truth for the Arch base install (do not edit commands)
tools/serve.mjs       zero-dependency local static server
tools/check.mjs       i18n key parity, hardcoded-text scan, command-vs-source report
tools/browser-check.mjs headless Edge/Chrome: every route × theme × language × width,
                      console errors, overflow, copy, personalise, progress, links, screenshots
```

## Express version

A short one-page version at `express/` (http://localhost:8000/express/), in the tone and length
of sources/guide-base.md: one sentence per section, then steps « **Title.** one short
sentence » with their commands, a « Check: … » line only when useful, normal messages in
one line, critical warnings in one bold line. No link to the full guide (removed on the
author's request); the full guide links to the express version.

- **No command in `data/express.json`**: a step names a page of `data/guide.json` and
  optionally the indexes of its command blocks (`cmds`, `verify`). A missing command is
  added to `guide.json` first. Both versions therefore always show the same commands.
- Texts live under `express.*` in both i18n files. Step texts are keyed by step id
  (`step.id`, or the page id).
- Same themes, language and theme memory as the full guide (shared code in `js/ui.js`),
  but no « Keyboard » and no « Personalise » button. No progress bar and no checkboxes; a back-to-top button
  appears at the bottom right once the reader scrolls down.
- One reading column at every width; on desktop the fixed left column holds the
  sections and the « Keys and pitfalls » table. On phones the Copy button is icon-only.
- When a page or a command of `guide.json` changes, check the indexes in `express.json`:
  `node tools/check.mjs` fails when an index no longer points to a command.
- `node tools/browser-check.mjs <dir> --express-only` runs only the express checks.

## Run locally

Python is not installed on this PC; use Node:

```
node tools/serve.mjs        # http://localhost:8000
node tools/check.mjs        # checks before each push
node tools/browser-check.mjs <screenshot dir>   # needs the server running
```

The site must be served over HTTP (it loads JSON with `fetch`); opening `index.html` as a
file does not work.

## Checklist before each push

- [ ] `node tools/check.mjs` passes: same keys in `en.json` and `fr.json`, no displayed text
      hardcoded in HTML/JS, every command found in the sources.
- [ ] Served locally and checked for **2 themes × 2 languages**, at **375 px** and desktop width.
- [ ] No error in the browser console.
- [ ] Every link works (internal anchors and external URLs).
- [ ] Copy buttons copy the exact command (with personalised values).
- [ ] Progress survives a reload; « Reset progress » works.
- [ ] Keyboard only: everything reachable, focus visible; `prefers-reduced-motion` stops
      the animations.
- [ ] SPECIFICATIONS.md still matches the site.

## When zenbook-dotfiles changes

1. Clone it to a temporary folder and run `git diff <last reviewed commit>..HEAD`, looking at
   the README, docs/ and the three scripts first.
2. For each change that affects the guide (commands, script order, prompts, packages,
   keybindings, update procedure), update `data/guide.json` and **both** i18n files.
3. If a change contradicts sources/guide-base.md or a decision in SPECIFICATIONS.md, ask the
   user before choosing.
4. Run the checklist, update « Last zenbook-dotfiles commit reviewed » above, and commit with a
   message that names the upstream commit.
