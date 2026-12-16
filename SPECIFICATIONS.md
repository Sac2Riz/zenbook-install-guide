# zenbook-install-guide: specifications

Status: **validated v1.1** (2026-12-15).
Sources reviewed: zenbook-dotfiles commit `5d6b0d9`, `sources/guide-base.md` (PDF of 14/12/2026).

## 1. Goals

- Take a **complete beginner** from a Windows ZenBook Flip 13 (UX362FA) to a working Arch
  Linux + Hyprland desktop configured with
  [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles), in about **2 hours**.
- No guessing: each step says what to do and why, the exact commands, what the screen should
  show, and what to do when it does not.
- Readable on a phone held next to the laptop: that is how the guide is used.

### Audience

- Has never used a Linux terminal; knows how to use Windows and a web browser.
- French AZERTY keyboard (the ZenBook's), on which `/ . \ | ~` are not where the guide's
  readers expect them.
- Reads in French or English.
- Follows the guide on a phone (portrait, ~375 px) or a second PC, while the ZenBook shows a
  text console.

### In scope

- Preparing the USB stick and the BIOS from Windows.
- The manual Arch base install (from `sources/guide-base.md`), minus the steps now done by
  the dotfiles scripts (§ 7).
- Installing the dotfiles with `pre-install.sh`, `install.sh`, `post-install.sh`.
- After the install: main keybindings, updating, rolling back with snapshots.
- Two clearly optional extras: using your own fork, and customising with Claude Code.
- Glossary, credits, links to the dotfiles repository.

### Out of scope

- Dual boot with Windows, other laptops, other disks layouts, encryption (LUKS).
- Explaining every package: the site links to the repository's
  [packages.md](https://github.com/Sac2Riz/zenbook-dotfiles/blob/main/docs/packages.md).
- Commands that are not in the sources (see CLAUDE.md, « never invent a command »).
- Analytics, cookies, accounts, server-side code.

## 2. Site map

Routes use the URL hash so that the site works on GitHub Pages without a server
(`#/`, `#/step/<id>`, `#/after/<id>`, `#/extra/<id>`, `#/glossary`, `#/credits`). Each route
is one view with a single `h1`; « Previous / Next » buttons follow the order below.

| Route | Content |
| --- | --- |
| `#/` | Home: what you get, before you start, the disk-erase warning, « Start » |
| `#/step/<id>` | One installation step (parts A to E below) |
| `#/after/<id>` | After the installation (part F) |
| `#/extra/<id>` | Optional extras (part G) |
| `#/glossary` | Glossary |
| `#/credits` | Credits and links |

### 2.1 Home

- One-sentence promise: « Arch Linux + Hyprland on your ZenBook Flip 13, step by step ».
- **Before you start** checklist (no progress tracking, just reminders):
  backup of everything **including drive D:** (the SSD has a large data partition that will be
  erased); a USB stick of **at least 2 GB** (it will be erased); charger plugged in; Wi-Fi
  password at hand; about **2 hours**; a phone or another PC to follow the guide.
- **Warning block**, very visible: the whole SSD will be erased, Windows and all files included;
  there is no undo.
- How to use the site: copy buttons, AZERTY help, tick each step when done, progress is kept
  in this browser.
- « Start » button → first step; « Resume » button if progress exists → first unticked step.

### 2.2 Installation steps

Each step has: id, part, title, **what and why** (1–2 simple sentences), **commands** (one per
block, with Copy), **what you should see**, **If it doesn't work** (known errors), a
« Done » checkbox. Steps marked ⚠️ show a destructive-action warning *before* the commands.
« Source » gives the origin of the commands (G = guide-base.md, R = dotfiles README,
S = scripts, U = updating.md, K = keybinds.md, C = changes.md).

Placeholders `‹user›`, `‹host›`, `‹wifi›`, `‹github›` are personalisable (§ 3.6). Defaults: `user`,
`zenbook`, `MyWiFi`, and `your-username` (EN) / `ton-pseudo` (FR).

**Part A — Prepare (on Windows)**

| id | Title | Commands | Source | Troubleshooting |
| --- | --- | --- | --- | --- |
| `download-iso` | Download Arch and write the USB stick | none (link to archlinux.org/download, Rufus) | G | Rufus proposes **ISO mode** by default: choose « Write in DD Image mode ». Stick ≥ 2 GB, it will be erased. |
| `bios` | Set the BIOS | none: F2, Security → Secure Boot *Disabled*, Boot → Fast Boot *Disabled*, F10 | G | — |
| `boot-usb` | Boot from the USB stick | none: Esc at power-on, pick the *UEFI* line with the stick's name | G | Expected: `root@archiso` prompt. |

**Part B — On the USB stick**

| id | Title | Commands | Source | Troubleshooting |
| --- | --- | --- | --- | --- |
| `keyboard` | French keyboard | `loadkeys fr` | G | The keyboard is still QWERTY: type `loqdkeys fr`. AZERTY key table (§ 3.5). A command shown on two lines is typed as one line; a `>` instead of the prompt means an unclosed quote: Ctrl + C. |
| `uefi-check` | Check UEFI mode | `cat /sys/firmware/efi/fw_platform_size` | G | Must print `64`; otherwise go back to `boot-usb` and choose the *UEFI* line. |
| `wifi-live` | Connect to Wi-Fi | `iwctl station wlan0 scan` · `iwctl station wlan0 get-networks` · `iwctl station wlan0 connect "‹wifi›"` · `ping -c 3 archlinux.org` · `timedatectl` | G | If `wlan0` does not exist: `iwctl device list` gives the right name. On the stick the card is `wlan0`; once installed it will be `wlo1`. `timedatectl` must say *System clock synchronized: yes*. |
| `ssh-optional` | *(Optional)* Control from another PC with SSH | `passwd` · `ip -brief addr` · then on the PC: `ssh root@192.168.1.42` (example address) | G | Read the `wlan0` address in `ip -brief addr`. |

**Part C — The disk** (⚠️ destructive)

| id | Title | Commands | Source | Troubleshooting |
| --- | --- | --- | --- | --- |
| `find-disk` | Find the SSD | `lsblk` | G | The SSD is `nvme0n1` (~477 GB, 5 Windows partitions **including D:**, all erased). The USB stick is `sda` (~15 GB, **RM column = 1**): never use it. If the SSD were `sda`, partitions become `sda1`/`sda2`. |
| `partition` ⚠️ | Erase and partition | `sgdisk --zap-all /dev/nvme0n1` · `sgdisk -n1:0:+1G -t1:ef00 -c1:EFI -n2:0:0 -t2:8300 -c2:ARCH /dev/nvme0n1` | G | Warning before the commands: last point of no return, check the disk name. |
| `format` ⚠️ | Format | `mkfs.fat -F32 -n EFI /dev/nvme0n1p1` · `mkfs.btrfs -f -L ARCH /dev/nvme0n1p2` | G | Same warning. |
| `subvolumes` | Create btrfs subvolumes | `mount /dev/nvme0n1p2 /mnt` · 5 × `btrfs subvolume create /mnt/@…` (`@`, `@home`, `@log`, `@pkg`, `@snapshots`) · `umount /mnt` | G | Explain `@` = system, `@home` = your files. |
| `mount` | Mount everything | `o=noatime,compress=zstd` · `mount -o $o,subvol=@ …` · `mkdir -p /mnt/{boot,home,var/log,var/cache/pacman/pkg,.snapshots}` · 4 × `mount -o $o,subvol=@… …` · `mount /dev/nvme0n1p1 /mnt/boot` | G | Expected (`lsblk`): `nvme0n1p2` on `/mnt` and sub-folders, `nvme0n1p1` on `/mnt/boot`. If `$o` is empty (new shell after SSH reconnect), retype the `o=` line. |

**Part D — Base system**

| id | Title | Commands | Source | Troubleshooting |
| --- | --- | --- | --- | --- |
| `pacstrap` | Install the base system | `pacstrap -K /mnt base linux linux-firmware intel-ucode btrfs-progs sudo nano man-db networkmanager git mesa vulkan-intel intel-media-driver sof-firmware intel-gpu-tools` | R (list), G (`pacstrap -K /mnt`) | The README shows this list on two lines with a final `\`: here it is one line; never copy a `\` into the middle of a line. Short table « why this package ». |
| `fstab` | Save the mount points | `genfstab -U /mnt >> /mnt/etc/fstab` · `cat /mnt/etc/fstab` · `sed -i 's/fmask=0022,dmask=0022/fmask=0077,dmask=0077/' /mnt/etc/fstab` | G | Expected: `/`, `/home`, `/var/log`, `/var/cache/pacman/pkg`, `/.snapshots`, `/boot`. The `subvolid=` clean-up is done later by `pre-install.sh` (§ 7). Without the `fmask` fix, bootctl prints a red « security hole ». |
| `chroot-locale` | Enter the system, language and time | `arch-chroot /mnt` · `ln -sf /usr/share/zoneinfo/Europe/Paris /etc/localtime` · `hwclock --systohc` · `sed -i 's/^#fr_FR.UTF-8/fr_FR.UTF-8/; s/^#en_US.UTF-8/en_US.UTF-8/' /etc/locale.gen` · `locale-gen` · `echo LANG=fr_FR.UTF-8 > /etc/locale.conf` · `echo KEYMAP=fr > /etc/vconsole.conf` · `echo ‹host› > /etc/hostname` | G | The prompt changes to `[root@archiso /]#`. Long `sed` line typed as one line. `>` prompt = unclosed quote → Ctrl + C. |
| `users` | Passwords and your account | `passwd` · `useradd -m -G wheel ‹user›` · `passwd ‹user›` · `echo '%wheel ALL=(ALL:ALL) ALL' > /etc/sudoers.d/wheel` · `chmod 440 /etc/sudoers.d/wheel` | G | Nothing is shown while typing a password: this is normal. User name: lowercase, no spaces or accents. |
| `network-service` | Network at boot | `systemctl enable NetworkManager` | G | Expected: « Created symlink … ». |
| `bootloader` | Install the boot loader | `bootctl install` · `printf 'default arch.conf\ntimeout 3\neditor no\n' > /boot/loader/loader.conf` · `cat > /boot/loader/entries/arch.conf << 'EOF'` … `EOF` (one block, 6 lines) · `mkinitcpio -P` | G | « Not booted with EFI or running in a container… » and red « security hole » messages are **normal**. In `printf` it is `\n` (AltGr + 8, then n), not `/n`. For the `EOF` block: type line by line, the terminal shows `>` until `EOF`; one space between keyword and value is enough. |
| `reboot-base` | Reboot into the new system | `exit` · `umount -R /mnt` · `reboot` | G | Remove the stick when the screen goes black. If nothing boots: BIOS (F2) → Boot → put *Linux Boot Manager* first. |

**Part E — The dotfiles**

| id | Title | Commands | Source | Troubleshooting |
| --- | --- | --- | --- | --- |
| `first-login` | First login and Wi-Fi | `nmcli device wifi connect "‹wifi›" --ask` | G (login, nmcli), K | Log in with `‹user›` (text console, no desktop yet). The Wi-Fi card is now `wlo1`, no longer `wlan0`: `iwctl` commands from part B no longer apply. List networks: `nmcli device wifi list` (K). |
| `clone` | Download the dotfiles | `git clone https://github.com/Sac2Riz/zenbook-dotfiles.git ~/dotfiles` · `cd ~/dotfiles` | R | **Never move or rename `~/dotfiles` afterwards**: every file in `~/.config` is a symbolic link into it. `~` = AltGr + 2, then Space. |
| `pre-install` | Run pre-install.sh | `./pre-install.sh` | R, S | What it does: fstab `subvolid=` removal, snapper + snap-pac, zram. Each step asks `[O/n]`: press Enter to accept. Run as your user, not root (sudo password asked). If « /.snapshots n'est pas monté » appears, check `findmnt /.snapshots` (S). |
| `install` | Run install.sh | `./install.sh --no-reboot` | R, S (`--no-reboot` option) | Asks the sudo password **once**, then 10–30 min unattended. « Could not add the Flathub remote » can be ignored (C). If there are failures, run it again: it only redoes what is missing. If « Could not build yay automatically; AUR packages will be skipped »: install yay-bin by hand (`cd /tmp` · `git clone https://aur.archlinux.org/yay-bin.git` · `cd yay-bin` · `makepkg -si`, G/C), then `cd ~/dotfiles` and rerun. |
| `post-install` | Run post-install.sh | `./post-install.sh` | R, S | Links, wallpapers, default apps, keyring, greetd login screen. « theme.py apply a échoué » outside Hyprland is expected: rerun `./post-install.sh` once in Hyprland. |
| `reboot-desktop` | Reboot into Hyprland | `reboot` · then, in the desktop (Super + T for a terminal): `sudo snapper -c root create -d "Hyprland fonctionne"` | S, G | Expected: tuigreet login screen, then Hyprland. If the login screen fails: Ctrl + Alt + F2 for a rescue console (K). In kitty, copy / paste = **Ctrl + Shift + C / V**. Optional: `gh auth login` (R). |

### 2.3 After the installation (part F)

| id | Content | Source |
| --- | --- | --- |
| `keybinds` | The README's main table (Super + T/D/E/B/Q/F/Space, workspaces `& é " '…`, W, V, L, ², F1/F2/F3), kitty copy/paste (Ctrl + Shift + C / V), **wlctl: the `d` key deletes a saved network**, Ctrl + Alt + F2, link to the full keybinds.md. | R, K, G |
| `update` | When (weekly, charger plugged in), before (optional snapshot `sudo snapper create -d "before update"`), update (`maj`), after (`sudo snapper list \| tail -4`, reboot, `hyprctl configerrors`, `.pacnew`, orphans), golden rule « never `pacman -Sy` alone ». | U |
| `rollback` | Three levels: (1) config broken → `git log --oneline`, `git revert HEAD` in `~/dotfiles`; (2) failed update → `sudo snapper list`, `sudo snapper undochange 41..42`, `reboot`, kernel note (`ls /var/cache/pacman/pkg/linux-[0-9]*.pkg.tar.zst`, `sudo pacman -U …`); (3) does not boot → from the USB stick: `loadkeys fr`, `mount /dev/nvme0n1p2 /mnt`, `mv /mnt/@ /mnt/@casse`, `btrfs subvolume snapshot /mnt/@snapshots/12/snapshot /mnt/@`, `umount /mnt`, `reboot`. Keep the USB stick in a drawer. | G, U |

### 2.4 Optional extras (part G)

Both pages start with an « Optional: the installation does not need this » banner and are
not counted in the progress bar.

| id | Content | Source |
| --- | --- | --- |
| `fork` | « Make it yours »: fork Sac2Riz/zenbook-dotfiles on GitHub (from another PC), then clone **your fork** instead in step `clone`: `git clone https://github.com/‹github›/zenbook-dotfiles.git ~/dotfiles` (the folder name stays `~/dotfiles`, whatever the repository name). Reminder: never move `~/dotfiles`. | G, R |
| `claude-code` | « Customise with Claude Code »: paid tool, not needed for the installation. Firefox is already installed by `install.sh`. `curl -fsSL https://claude.ai/install.sh \| bash`, new terminal, `claude --version`, `cd ~/dotfiles`, `claude`; log in through Firefox; example `CLAUDE.md` and example requests (AZERTY check, touchpad gestures, brightness/volume keys). Keep default permissions; you approve every `sudo`. | G |

### 2.5 Glossary

At least: terminal, command, prompt, root, sudo, package, pacman, AUR, yay, BIOS / UEFI,
partition, EFI partition, formatting, btrfs, subvolume, mounting, fstab, snapshot, snapper,
chroot, kernel, initramfs, boot loader (systemd-boot), Wi-Fi interface (`wlan0` / `wlo1`),
NetworkManager, zram, dotfiles, symbolic link, git / repository / fork / clone, Wayland,
Hyprland, Quickshell, kitty. Glossary terms are linked from step texts (first occurrence per
view) and each has an anchor (`#/glossary` + in-page id).

### 2.6 Credits

Link to [Sac2Riz/zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles); credit to
[43PR/dotfiles](https://github.com/43PR/dotfiles) (base of the configuration, MIT) and to
cooxeo/waybar-config (as in the dotfiles README); Arch Linux wiki;
fonts and their licenses.

## 3. Features

### 3.1 Copy buttons
- Every command block has a « Copy » button (keyboard accessible, `aria-label` with context).
- Copies exactly the command, with personalised values, without prompt glyphs or comments.
- Feedback « Copied » for ~2 s, announced through an `aria-live` region; if the Clipboard API
  is unavailable, select the text and show « Press Ctrl + C ».
- One command per block, except the `arch.conf` here-document (one command over 6 lines).
- Comments from the sources (`# …`) are not part of the command; their content goes into the
  translated explanation.

### 3.2 Command display
- Monospace, high contrast, never under an effect.
- Each logical line starts with a non-copyable prompt marker; long lines **wrap** (no
  horizontal scroll on mobile), and continuation lines are indented with a « ↪ » marker so
  that the reader sees « this is one line ».
- Placeholders are highlighted and explained (« replace with… » or « set in Personalise »).

### 3.3 Progress
- A « Done » checkbox per installation step (parts A–E, 25 steps).
- Saved in `localStorage` (`zig.progress.v1`: list of step ids). Missing or corrupt storage
  degrades gracefully (feature works for the session).
- Progress bar (`role="progressbar"` with `aria-valuenow`) in the header: « 12 / 25 ».
- « Reset progress » in the table of contents, with a confirmation.

### 3.4 Navigation
- Table of contents: parts and steps, with done marks and the current step; a side column on
  desktop (≥ 1024 px), a full-screen drawer opened by a button on mobile.
- « Previous / Next » buttons at the bottom of each view, with the target step title.
- After a route change: scroll to top, focus the `h1`, update `document.title`.
- Skip link « Skip to content ».

### 3.5 AZERTY help
- A table of hard-to-find keys: `/` = Shift + `:`; `.` = Shift + `;`; `\` = AltGr + 8;
  `|` = AltGr + 6; `~` = AltGr + 2, then Space.
- Shown in the `keyboard` step and reachable from every view through a « Keyboard » button
  (dialog), together with: « a command shown on two lines is typed as one line », « `>`
  instead of the prompt → Ctrl + C ».

### 3.6 Personalise commands
- A small panel (button in the header, dialog) with fields: user name (`‹user›`, default
  `user`), hostname (`‹host›`, default `zenbook`), Wi-Fi network name (`‹wifi›`, default
  `MyWiFi`), and GitHub user name for the fork extra (`‹github›`, default `your-username` in
  English, `ton-pseudo` in French: the only placeholder whose default depends on the
  language, because it is a value to replace).
- Saved in `localStorage` (`zig.personal.v1`); a « Reset » button restores the defaults.
- Values replace the placeholders in **every displayed and copied command**.
- Values are text, never HTML: inserted with `textContent`, never `innerHTML`.
- Validation with inline messages: user name `^[a-z_][a-z0-9_-]{0,31}$`; hostname
  `^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$`; Wi-Fi name 1–32 characters, with a warning if it
  contains `"`, `$`, `` ` `` or `\` (they break the quoted command; explain how to type it).
  Invalid values are not saved.

### 3.7 Themes
- Two themes, « Trame » and « Essaim » (§ 4), chosen with a switch in the header.
- Default: `prefers-color-scheme: dark` → Essaim, otherwise Trame. The choice is saved
  (`zig.theme.v1`) and applied before first paint (no flash).

### 3.8 Languages
- French and English, switch « FR / EN » in the header, saved (`zig.lang.v1`).
- Default: browser language (`navigator.languages`: any `fr*` → French, otherwise English).
- `<html lang>` updated; the current route is kept when switching.
- `i18n/en.json` and `i18n/fr.json` have exactly the same keys; commands are identical in
  both languages.

### 3.9 No JavaScript
- `<noscript>`: short FR + EN sentence « This guide needs JavaScript » with a link to the
  zenbook-dotfiles README (Installation section; the site repository is private). Only
  hardcoded text of the site.

## 4. Design

Both themes keep the identity of the author's designs « 05-trame » and
« 10-essaim », adapted to documentation: **text and commands are always on a plain
background; generative effects live only in headers and separators, never behind text to read.**

### 4.1 Trame (light) — from `05-trame`
- Colors: paper `#f1efe8`, ink `#111`, red `#e5321e`, gray `#77746b`. For small text, links
  and the gray, darker variants reaching ≥ 4.5:1 on paper (e.g. red `#b3240f`, gray
  `#5f5c55`); the original red stays for large numbers, rules and accents.
- Fonts: Inter Tight (400/500/700/900) for text and titles, Space Mono (400/700) for
  commands, labels and metadata.
- Layout: Swiss 12-column grid on desktop, single column on mobile; 2 px ink rules under the
  header and between sections; big black titles with tight letter-spacing; step numbers in
  large red (« rubrique » style); table of contents styled like the numbered « sommaire ».
- Effects: animated **Truchet tiling** (`/` and `\`) in the home hero, its wave starting from
  the pointer or a tap; **generative noise rules** (`.\_-=~^"`) between header and content,
  shifted by scrolling. Destructive warnings use the red « abonnement » block (dark red
  background with paper text, contrast ≥ 4.5:1).
- Command blocks: ink background, paper text, Space Mono.

### 4.2 Essaim (dark) — from `10-essaim`
- Colors: fir `#10281f` / `#163628`, cream `#f1e7d0`, vermilion `#ff5a36`, sage `#9fbfa8`,
  rule `rgba(241,231,208,.16)`.
- Fonts: Bricolage Grotesque 800 for titles, Red Hat Mono for text (**weight 400** for body
  text instead of the original 300, for readability).
- Layout: pill-shaped floating header with blur; 1 px translucent rules; lists with numbered
  vermilion items.
- Effects: **particle-character title** (canvas; edges drawn with `- / | \` along the letter
  slope, inside with `# % @ & * +`, spring back to place, pushed by the pointer) in the home
  hero and as a large step number in each step header; **scramble effect** on table-of-contents
  items on hover/focus. The real `h1` is always plain text; canvases are `aria-hidden`.
- Destructive warnings: vermilion border and icon on a fir-2 background; command blocks on
  `#163628` with cream text.

### 4.3 Desktop
- Desktop gets the same care as mobile and uses the width: fixed table-of-contents column on
  the left, content centered at a comfortable reading width (≤ 72 characters), larger and
  richer headers and ASCII effects, as in the original designs (Trame: 12-column grid, giant
  title, large Truchet figure and extra generative figures such as the vector field; Essaim:
  full-width particle titles).
- Screenshots at 375 px and 1440 px for each theme are shown to the author before publishing.

### 4.4 Shared rules
- Body text ≥ 16 px on mobile, line height ≥ 1.5, measure ≤ 70 characters.
- Callout types with distinct icon + color + label (never color alone): information, expected
  result (« What you should see »), troubleshooting (« If it doesn't work », a `<details>`
  closed by default with a clear summary), destructive warning (always open, before the
  commands).

## 5. Accessibility

- Semantic landmarks (`header`, `nav`, `main`, `footer`), one `h1` per view, ordered `h2`/`h3`.
- Everything works with the keyboard; visible focus ring in both themes (≥ 3:1 against
  background); dialogs trap focus and close with Escape, returning focus to their button.
- Text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI components) in both themes.
- Effects: `aria-hidden`, no information conveyed only by them; stopped entirely when
  `prefers-reduced-motion: reduce` (static frame instead).
- Live region for « Copied », progress updates and saved settings.
- Touch targets ≥ 44 × 44 px.

## 6. Mobile and performance

- Designed first for 375 px portrait; no horizontal scroll at 320 px; tested at 375 px and
  desktop (≥ 1280 px).
- Sticky compact header on mobile: menu (table of contents), progress, Keyboard, settings
  (theme, language, personalise).
- Total transferred weight of a first visit ≤ 300 KB (fonts subset to Latin, woff2,
  `font-display: swap`); JavaScript ≤ 60 KB unminified; no runtime dependency, no third-party
  request.
- Effects: run only while visible (IntersectionObserver), paused when the tab is hidden,
  capped at ~30 fps; fewer particles and cells on narrow screens; disabled with reduced
  motion.
- Works offline once loaded (all JSON fetched at start-up); no service worker.

## 7. Source decisions

Decisions taken with the author on 2026-12-15, where the sources differ.

| Topic | guide-base.md (PDF) | zenbook-dotfiles | Decision |
| --- | --- | --- | --- |
| pacstrap packages | `… sof-firmware btrfs-progs networkmanager sudo nano git base-devel zram-generator man-db` | README list with `mesa vulkan-intel intel-media-driver intel-gpu-tools`, no `base-devel` / `zram-generator` | **README list**; `install.sh` installs `base-devel`, `pre-install.sh` installs `zram-generator`. |
| fstab `subvolid=` | manual `sed 's/subvolid=[0-9]*,//g'` | done by `pre-install.sh` (`s/,subvolid=[0-9]*//`) | **Script**; removed from the manual steps. |
| fstab `/boot` `fmask=0077` | manual `sed` | script only says « check by hand » | **Keep the manual `sed`** (step `fstab`). |
| zram | manual `printf` in chroot | `pre-install.sh` | **Script**; removed. |
| snapper + snap-pac, first snapshot | manual commands (`rm -r`, cleanup timer only) | `pre-install.sh` (`rmdir`, timeline + cleanup timers, reference config) | **Script**; removed. |
| Repository to clone | your fork of 43PR/dotfiles | README clones Sac2Riz/zenbook-dotfiles | **README**; fork moved to the optional extra `fork`. |
| yay | install yay-bin by hand first | `install.sh` bootstraps yay-bin | **Script**; manual install kept in « If it doesn't work ». |
| `kb_layout = "fr"` sed | manual | already `"fr"` in the repository | Removed. |
| `~/.local/share/zsh`, `.zprofile` | manual | `post-install.sh` (+ greetd login screen) | **Script**; removed. |
| Script order / reboot | — | README: pre → install → post; `install.sh` reboots by itself after 15 s | `./install.sh --no-reboot` (documented option), then `./post-install.sh`, then `reboot`. |
| Firefox before Claude Code | `sudo pacman -S firefox` | in `packages.txt` | Command removed from the extra. |
| Names | personal user name, `zenbook`, `MaBox` | — | Placeholders `‹user›` (`user`), `‹host›` (`zenbook`), `‹wifi›` (`MyWiFi`), `‹github›` (`your-username` / `ton-pseudo`), personalisable. guide-base.md is anonymised (`user`). |
| hypridle delays | 5 / 10 / 30 min (example request) | 15 / 30 / 60 min (keybinds.md) | Repository values where mentioned. |
| Duration | ~1 h 30 | — | « About 2 hours » (author's request). |
| Rollback when the PC does not boot | USB commands | updating.md: « ask for help » | PDF commands (part F, level 3). |
| Source comments in commands | `# …` inline in some blocks | — | Stripped from commands; explained in the text. |

Related change in zenbook-dotfiles (separate branch, diff shown before pushing):
`post-install.sh` step 7 no longer sets the git identity to Sac2Riz (it asks for a name and
e-mail, or prints the `git config` commands to type); scripts and configs reviewed for any
other personal data; README.md and docs/README.fr.md link to this guide.

## 8. Technical constraints

- Static HTML, CSS, JavaScript (ES modules), no build step, served as-is by GitHub Pages from
  `main` / root. Relative URLs only (the site lives under `/zenbook-install-guide/`).
- Content model: `data/guide.json` holds parts, steps (id, part, flags such as `destructive`,
  `optional`, `counted`), command blocks (text with `{{user}}`, `{{host}}`, `{{wifi}}`,
  `{{github}}` tokens, source reference) and glossary ids. All prose is in `i18n/*.json` under
  keys like `steps.<id>.title`, `steps.<id>.why`, `steps.<id>.expected`,
  `steps.<id>.troubleshooting.<n>`, `glossary.<term>.definition`, `ui.*`.
- Repository files: `README.md` (English, link to `README.fr.md`), `README.fr.md`, `LICENSE`
  (MIT), `CLAUDE.md`, `SPECIFICATIONS.md`, `sources/`.
- `tools/check.mjs`: compares the keys of both i18n files, scans HTML/JS for hardcoded
  visible text, lists every command of `data/guide.json` with whether it is found verbatim in
  the sources (placeholders mapped back).

## 8b. Express version

Goal: a short guide that fits on one page, for readers who do not need the explanations.
Model of tone and length: `sources/guide-base.md`.

- **Page**: `express/index.html`, one page in three parts. *1. Arch base*: before you start
  (2 lines: USB stick, BIOS), on the USB stick, the disk, the base system, the boot loader,
  restart. *2. The dotfiles*: log in and Wi-Fi, clone, the three scripts, first desktop
  start. *3. After the installation*: essential keybindings, updating, rolling back with
  snapper.
- **Format**: each section starts with one sentence saying what we do. Each step: bold title,
  at most one short sentence, its commands with Copy. « Check: … » only when useful (lsblk,
  cat fstab, findmnt, timedatectl). Normal messages (bootctl « Not booted with EFI »,
  « security hole », Flathub warning, post-install name / e-mail prompt) in one line where
  they appear. No glossary, no « What you should see », no troubleshooting boxes, and no
  link to the full guide (no « Details », no « Full version »).
- **Critical warnings** stay visible, one bold line: whole disk erased, sgdisk and mkfs
  destructive, never move ~/dotfiles, no partial update.
- **Keys and pitfalls** table, four rows: Wi-Fi card (wlan0 / wlo1), Rufus DD mode, copy /
  paste in kitty (Ctrl + Shift + C / V), and the terminal showing `>` (unclosed quote,
  Ctrl + C). Desktop: in the fixed left column; phone: at the top of the page.
- **Header**: menu (phone), brand, theme and language buttons only. No « Keyboard » and no
  « Personalise » button or dialog: commands show the generic values (`user`, `zenbook`,
  `MyWiFi`, or the values saved in the full guide), and the Wi-Fi step says to replace the
  network name.
- **Commands**: only from `data/guide.json`, referenced by page id and block index in
  `data/express.json` (no command text there). Copy is raw, as in the full guide.
- **No progress**: no progress bar and no checkboxes (removed on the author's request).
- **Back to top**: a round button at the bottom right, shown once the reader has scrolled
  400 px, scrolls back to the top (smoothly unless reduced motion) and focuses the title.
- **Links**: no link from the express version to the full guide. The full guide has a
  discreet « Express version » link (table of contents and footer).
- **Design**: same two themes and header style. Smaller ASCII effect, in the header only.
  Single reading column (46rem) at every width; desktop: fixed left column with the
  sections and pitfalls; in the Essaim theme its links scramble on hover, as in the full
  guide. Phones: icon-only Copy button beside the command.
- **Checks**: `tools/check.mjs` § 5 (references, texts in both languages, no command in
  express.json), `tools/browser-check.mjs` § 8 (2 themes × 2 languages × 375 / 1440 px,
  overflow, console, Copy, no link to the full guide, no progress, back-to-top, screenshots).

## 9. Validation checklist

Content
- [ ] Every step of § 2.2 exists with: what/why, commands, expected result, troubleshooting,
      checkbox.
- [ ] Every pitfall is present in its step: `loqdkeys fr`; AZERTY keys; Rufus DD mode;
      `nvme0n1` vs `sda` (RM = 1) and D: erased; two lines = one command, no `\` mid-line;
      `>` → Ctrl + C; `\n` not `/n`; bootctl « Not booted with EFI » and « security hole »
      are normal; `wlan0` vs `wlo1`; kitty Ctrl + Shift + C / V; wlctl `d` deletes a
      network; never move `~/dotfiles`.
- [ ] Destructive warnings appear before `sgdisk` and `mkfs`, and on the home page.
- [ ] Home lists backup (incl. D:), USB ≥ 2 GB, charger, Wi-Fi password, ~2 h.
- [ ] After-install pages: keybinds, update, rollback; optional extras marked optional.
- [ ] Glossary has all terms of § 2.5; links to zenbook-dotfiles and credit to 43PR/dotfiles.
- [ ] `tools/check.mjs`: every command found in the sources; differences listed and approved.

Features
- [ ] Copy works for every block, with personalised values, and announces « Copied ».
- [ ] Copy puts the **raw command** in the clipboard: no « ↪ » marker, no prompt marker, no
      line break added by the display (tested on a long command such as `pacstrap`).
- [ ] Progress saved across reloads; bar and table of contents in sync; reset works.
- [ ] Personalise: values applied everywhere, validated, stored, never interpreted as HTML
      (test with `<b>x</b>` and `"; rm -rf ~`).
- [ ] Theme and language switches remembered; defaults follow the system/browser.
- [ ] Previous / Next and table of contents reach every view; deep links work after reload.
- [ ] `<noscript>` message shown with JavaScript disabled.

Quality
- [ ] 2 themes × 2 languages checked at 375 px and desktop width; no horizontal scroll at
      320 px.
- [ ] Screenshots at 375 px and 1440 px of each theme approved by the author.
- [ ] No console error; no broken link; no third-party request.
- [ ] `en.json` and `fr.json` have the same keys; no hardcoded visible text.
- [ ] Keyboard-only walkthrough OK; focus visible; contrast ≥ 4.5:1 for text.
- [ ] `prefers-reduced-motion` stops every animation.
- [ ] First visit ≤ 300 KB transferred.

Publication
- [x] Public repository `Sac2Riz/zenbook-install-guide` created (after the author's
      confirmation), MIT license, README EN + FR.
- [x] GitHub Pages enabled on `main`; https://sac2riz.github.io/zenbook-install-guide/ works.
- [x] zenbook-dotfiles branch with the guide link and the `post-install.sh` git identity fix;
      diff shown to the author before pushing.
