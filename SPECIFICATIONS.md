# zenbook-install-guide: specifications

Status: **v2, one-page site** (2026-12-16). The step-by-step guide published on 2026-12-15
(v1.1, many pages with explanations, progress and a Personalise panel) was replaced by this
short page on the author's request; it remains in the git history (commit `4f4720a`).
Sources reviewed: zenbook-dotfiles commit `5d6b0d9`, `sources/guide-base.md` (PDF of 14/12/2026).

## 1. Goals

- Take a reader from a Windows ZenBook Flip 13 (UX362FA) to a working Arch Linux + Hyprland
  desktop configured with [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles).
- One page, in the tone and length of `sources/guide-base.md`: every command needed, one short
  sentence per step, no long explanations.
- Readable on a phone held next to the laptop: that is how the page is used.

### Audience

- Knows how to use Windows and a web browser; little or no Linux experience.
- French AZERTY keyboard (the ZenBook's).
- Reads in French or English.
- Follows the page on a phone (portrait, ~375 px) or a second PC, while the ZenBook shows a
  text console.

### In scope

- Before you start (USB stick, BIOS), the manual Arch base install (from
  `sources/guide-base.md`), minus the steps now done by the dotfiles scripts (§ 6).
- Installing the dotfiles with `pre-install.sh`, `install.sh`, `post-install.sh`.
- After the install: essential keybindings, updating, rolling back with snapper.

### Out of scope

- Dual boot with Windows, other laptops, other disk layouts, encryption (LUKS).
- Glossary, troubleshooting boxes, progress tracking, personalisation of the commands.
- Commands that are not in the sources (see CLAUDE.md, « never invent a command »).
- Analytics, cookies, accounts, server-side code.

## 2. Page content

`index.html` is the only page. Three parts, each with numbered sections; section anchors are
`#x-<section id>`, step anchors `#x-step-<step id>`.

| Part | Section (id) | Steps (id) |
| --- | --- | --- |
| 1. Arch base | Before you start (`before`): a two-line list (USB stick in Rufus DD mode, BIOS) | — |
| | On the USB stick (`usb`) | `keyboard`, `uefi-check`, `wifi-live` |
| | The disk (`disk`) ⚠️ | `find-disk`, `partition` ⚠️, `format` ⚠️, `subvolumes`, `mount` (+ check) |
| | The base system (`base`) | `pacstrap`, `fstab` (+ check), `chroot-locale`, `users`, `network-service` |
| | The boot loader (`boot`) | `bootloader` |
| | Restart (`reboot`) | `reboot-base` |
| 2. The dotfiles | Log in and Wi-Fi (`login`) | `first-login` |
| | The dotfiles (`clone`) ⚠️ | `clone` |
| | The three scripts (`scripts`) | `pre-install` (+ check), `install`, `post-install` |
| | First desktop start (`desktop`) | `desktop-reboot`, `desktop-snapshot`, `desktop-github` (optional) |
| 3. After the installation | Essential keybindings (`keys`): a table | — |
| | Updating (`update`) ⚠️ | `update-snapshot`, `update-run` |
| | Rolling back with snapper (`rollback`) | `rollback-undo` |

- **Format**: each section starts with one sentence saying what we do. Each step: bold title,
  at most one short sentence, its commands with Copy. « Check: … » only when useful (lsblk,
  cat fstab, findmnt). Normal messages (bootctl « Not booted with EFI », « security hole »,
  Flathub warning, post-install name / e-mail prompt) in one line where they appear.
- **Critical warnings** (⚠️ above) stay visible, one bold line: whole disk erased, sgdisk and
  mkfs destructive, never move `~/dotfiles`, no partial update.
- **Keys and pitfalls** table, four rows: Wi-Fi card (`wlan0` on the stick, `wlo1` once
  installed), Rufus DD mode, copy / paste in kitty (Ctrl + Shift + C / V), and the terminal
  showing `>` (unclosed quote, Ctrl + C). Desktop: in the fixed left column; phone: at the top
  of the page.
- **Placeholders**: commands show generic values, `‹user›` = `user`, `‹host›` = `zenbook`,
  `‹wifi›` = `MyWiFi` (`data/guide.json` → `defaults`); the step texts say what to replace.
- Footer: « Commands taken from zenbook-dotfiles and the base guide », link to
  zenbook-dotfiles.

## 3. Features

### 3.1 Copy buttons
- Every command block has a Copy button (keyboard accessible, `aria-label` with the command).
- Copies exactly the command (**raw**): no prompt marker, no « ↪ » marker, no line break added
  by the display. One command per block, except the `arch.conf` here-document (6 lines).
- Feedback « Copied » for ~2 s, announced through an `aria-live` region; if the Clipboard API
  is unavailable, select the text and say « press Ctrl + C ».
- Phones (≤ 480 px): icon-only button beside the command.

### 3.2 Command display
- Monospace, high contrast, never under an effect.
- Each logical line starts with a non-copyable prompt marker; long lines **wrap** (no
  horizontal scroll on mobile), and continuation rows carry a « ↪ » marker.
- Comments from the sources (`# …`) are not part of the command; their content is in the text.

### 3.3 Navigation
- Section list: fixed left column on desktop (≥ 1024 px), drawer opened by the menu button on
  phones. In the Essaim theme its links scramble on hover / focus.
- Back-to-top button at the bottom right, shown once the reader has scrolled 400 px; it
  scrolls back to the top (smoothly unless reduced motion) and focuses the title.
- Skip link « Skip to content ».

### 3.4 Themes
- Two themes, « Trame » and « Essaim » (§ 4), switched with a header button.
- Default: `prefers-color-scheme: dark` → Essaim, otherwise Trame. The choice is saved
  (`zig.theme.v1`) and applied before first paint (no flash).

### 3.5 Languages
- French and English, header button « FR / EN », saved (`zig.lang.v1`).
- Default: browser language (`navigator.languages`: any `fr*` → French, otherwise English).
- `i18n/en.json` and `i18n/fr.json` have exactly the same keys; commands are identical in both
  languages.

### 3.6 No JavaScript
- `<noscript>`: short FR + EN sentence « This guide needs JavaScript » with a link to the
  zenbook-dotfiles README (Installation section). Only hardcoded text of the site.

## 4. Design

Both themes keep the identity of the author's designs « 05-trame » and « 10-essaim »:
**text and commands are always on a plain background; the generative effect lives only in the
page header, small, never behind text to read.**

- Header bar: menu (phones), brand « ZenBook · Arch », theme and language buttons.
- Page header: kicker, title « Arch + Hyprland ». Trame: small vector-field figure and a noise
  rule. Essaim: particle-character word « ZENBOOK » (canvas, `aria-hidden`).
- One reading column (46rem) at every width; dense « sheet » layout.

### 4.1 Trame (light) — from `05-trame`
- Colors: paper `#f1efe8`, ink `#111`, red `#e5321e`, gray `#77746b`; darker variants for small
  text (≥ 4.5:1 on paper).
- Fonts: Inter Tight for text and titles, Space Mono for commands, labels and metadata.
- 2 px ink rules; red section numbers; command blocks ink background, paper text.

### 4.2 Essaim (dark) — from `10-essaim`
- Colors: fir `#10281f` / `#163628`, cream `#f1e7d0`, vermilion `#ff5a36`, sage `#9fbfa8`.
- Fonts: Bricolage Grotesque 800 for titles, Red Hat Mono (weight 400) for text.
- Pill-shaped floating header with blur; 1 px translucent rules; command blocks on `#163628`.

## 5. Accessibility, mobile and performance

- Semantic landmarks (`header`, `nav`, `main`, `footer`), one `h1`, ordered `h2` (parts) and
  `h3` (sections).
- Everything works with the keyboard; visible focus ring in both themes; the drawer closes
  with Escape.
- Text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI components); touch targets ≥ 44 × 44 px.
- Effects are `aria-hidden`, run only while visible, and stop entirely with
  `prefers-reduced-motion: reduce`.
- Designed first for 375 px portrait; no horizontal scroll; tested at 375 px and 1440 px.
- No runtime dependency, no third-party request; fonts self-hosted (woff2, Latin subset).

## 6. Source decisions

Decisions taken with the author on 2026-12-15, where the sources differ.

| Topic | guide-base.md (PDF) | zenbook-dotfiles | Decision |
| --- | --- | --- | --- |
| pacstrap packages | `… sof-firmware btrfs-progs networkmanager sudo nano git base-devel zram-generator man-db` | README list with `mesa vulkan-intel intel-media-driver intel-gpu-tools`, no `base-devel` / `zram-generator` | **README list**, on one line; `install.sh` installs `base-devel`, `pre-install.sh` installs `zram-generator`. |
| fstab `subvolid=` | manual `sed 's/subvolid=[0-9]*,//g'` | done by `pre-install.sh` (`s/,subvolid=[0-9]*//`) | **Script**; removed from the manual steps. |
| fstab `/boot` `fmask=0077` | manual `sed` | script only says « check by hand » | **Keep the manual `sed`** (step `fstab`). |
| zram | manual `printf` in chroot | `pre-install.sh` | **Script**; removed. |
| snapper + snap-pac, first snapshot | manual commands (`rm -r`, cleanup timer only) | `pre-install.sh` (`rmdir`, timeline + cleanup timers, reference config) | **Script**; removed. |
| Repository to clone | your fork of 43PR/dotfiles | README clones Sac2Riz/zenbook-dotfiles | **README**. |
| yay | install yay-bin by hand first | `install.sh` bootstraps yay-bin | **Script**. |
| `kb_layout = "fr"` sed | manual | already `"fr"` in the repository | Removed. |
| `~/.local/share/zsh`, `.zprofile` | manual | `post-install.sh` (+ greetd login screen) | **Script**; removed. |
| Script order / reboot | — | README: pre → install → post; `install.sh` reboots by itself after 15 s | `./install.sh --no-reboot` (documented option), then `./post-install.sh`, then `reboot`. |
| Names | personal user name, `zenbook`, `MaBox` | — | Generic values `user`, `zenbook`, `MyWiFi`; guide-base.md is anonymised (`user`). |
| Source comments in commands | `# …` inline in some blocks | — | Stripped from commands; explained in the text. |

Related change in zenbook-dotfiles (merged by the author, 5d6b0d9): `post-install.sh` step 7
asks for the git name and e-mail instead of setting Sac2Riz; README.md and docs/README.fr.md
link to this site.

## 7. Technical constraints

- Static HTML, CSS, JavaScript (ES modules), no build step, served as-is by GitHub Pages from
  `main` / root. Relative URLs only (the site lives under `/zenbook-install-guide/`).
- Content model:
  - `data/guide.json`: the commands, grouped by page id (`prompt`, then `commands`: text with
    `{{user}}`, `{{host}}`, `{{wifi}}` tokens, source letter, optional `derived` note and
    `heredoc` flag), plus the generic `defaults` and the `sourceValues` used by the checks.
  - `data/express.json`: parts → sections (`warn`, `list`, `table` flags) → steps. A step names
    a page of `guide.json` and optionally the indexes of its commands (`cmds`, `verify`);
    without `cmds`, every command of the page not listed in `verify` is shown. No command text.
  - `i18n/*.json`: `ui.*`, `themes.*`, `languages.*`, and the page texts under `express.*`
    (step texts keyed by step id, or the page id).
- `tools/check.mjs`: i18n key parity; every reference of `express.json` points to a command and
  every command of `guide.json` is shown; no hardcoded visible text; every command found in the
  sources (placeholders mapped back) or a documented derivation.
- `tools/browser-check.mjs`: 2 themes × 2 languages × 375 / 1440 px, console, overflow, raw
  i18n keys, Essaim scramble, every Copy button, internal anchors, back-to-top, reduced motion,
  external links, screenshots.

## 8. Validation checklist

Content
- [x] Every section and step of § 2, with its commands and texts in both languages.
- [x] Critical warnings before `sgdisk` and `mkfs`, for `~/dotfiles` and for updates.
- [x] Pitfalls table: Wi-Fi card, Rufus DD mode, kitty copy / paste, `>` prompt.
- [x] `tools/check.mjs`: every command found in the sources; derivations documented (§ 6).

Features
- [x] Copy puts the raw command in the clipboard, for every block, and announces « Copied ».
- [x] Theme and language switches remembered; defaults follow the system / browser.
- [x] Section list and back-to-top button work; every internal anchor exists.
- [x] `<noscript>` message present.

Quality
- [x] 2 themes × 2 languages at 375 px and 1440 px, no horizontal scroll, no console error,
      no third-party request, no broken link.
- [x] `en.json` and `fr.json` have the same keys; no hardcoded visible text.
- [x] `prefers-reduced-motion` stops the effects.
- [x] Screenshots approved by the author (2026-12-16).

Publication
- [x] Public repository `Sac2Riz/zenbook-install-guide`, GitHub Pages on `main` / root:
      https://sac2riz.github.io/zenbook-install-guide/
