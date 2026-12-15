# zenbook-install-guide

🇬🇧 **English** · 🇫🇷 [Français](README.fr.md)

A step-by-step, beginner-friendly website to install **Arch Linux + Hyprland** on an
**ASUS ZenBook Flip 13 (UX362FA)** with a French AZERTY keyboard, using the
[zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles).

**Read the guide: https://sac2riz.github.io/zenbook-install-guide/**

## What the site offers

- 25 steps, from writing the USB stick to the Hyprland desktop: what to do and why, the exact
  commands with a Copy button, what you should see, and « If it doesn't work » boxes.
- Clear warnings before every destructive command (the whole SSD is erased).
- Progress saved in your browser, table of contents, previous / next buttons.
- AZERTY keyboard help, and a « Personalise » panel that puts your user name, hostname and
  Wi-Fi name into every command.
- After the installation: keybindings, updating, rolling back with snapshots.
- French and English; two themes (« Trame », light, and « Essaim », dark).

Every command comes from the [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles)
repository or from the base-install guide in [`sources/guide-base.md`](sources/guide-base.md).

## Run it locally

Plain HTML, CSS and JavaScript, no build step. It must be served over HTTP:

```
node tools/serve.mjs          # http://localhost:8000/
node tools/check.mjs          # translations, hardcoded text, commands vs sources
node tools/browser-check.mjs  # headless Edge/Chrome: every page, copy, screenshots
```

See [SPECIFICATIONS.md](SPECIFICATIONS.md) for the requirements and [CLAUDE.md](CLAUDE.md) for
the working rules.

## Credits

- [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles): the configuration this guide installs.
- [43PR/dotfiles](https://github.com/43PR/dotfiles): the base of that configuration.
- Design based on the author's generative ASCII studies « Trame » and « Essaim ».
- Fonts: Inter Tight, Space Mono, Bricolage Grotesque, Red Hat Mono (SIL Open Font License).

MIT license, see [LICENSE](LICENSE).
