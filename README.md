# zenbook-install-guide

🇬🇧 **English** · 🇫🇷 [Français](README.fr.md)

A one-page website with the commands to install **Arch Linux + Hyprland** on an
**ASUS ZenBook Flip 13 (UX362FA)** with a French AZERTY keyboard, using the
[zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles).

**Read it: https://sac2riz.github.io/zenbook-install-guide/**

## What the site offers

- Every command, from the USB stick to the Hyprland desktop, with a Copy button and one short
  sentence per step.
- Clear warnings before every destructive command (the whole SSD is erased).
- A « Keys and pitfalls » table: Wi-Fi card, Rufus DD mode, copy / paste in kitty, the `>`
  prompt.
- After the installation: keybindings, updating, rolling back with snapshots.
- French and English; two themes (« Trame », light, and « Essaim », dark).

Every command comes from the [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles)
repository or from the base-install guide in [`sources/guide-base.md`](sources/guide-base.md).

## Run it locally

Plain HTML, CSS and JavaScript, no build step. It must be served over HTTP:

```
node tools/serve.mjs          # http://localhost:8000/
node tools/check.mjs          # translations, hardcoded text, commands vs sources
node tools/browser-check.mjs  # headless Edge/Chrome: themes, languages, copy, screenshots
```

See [SPECIFICATIONS.md](SPECIFICATIONS.md) for the requirements and [CLAUDE.md](CLAUDE.md) for
the working rules.

## Credits

- [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles): the configuration this site installs.
- [43PR/dotfiles](https://github.com/43PR/dotfiles): the base of that configuration.
- Design based on the author's generative ASCII studies « Trame » and « Essaim ».
- Fonts: Inter Tight, Space Mono, Bricolage Grotesque, Red Hat Mono (SIL Open Font License).

MIT license, see [LICENSE](LICENSE).
