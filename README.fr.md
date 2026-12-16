# zenbook-install-guide

🇬🇧 [English](README.md) · 🇫🇷 **Français**

Un site d'une seule page avec les commandes pour installer **Arch Linux + Hyprland** sur un
**ASUS ZenBook Flip 13 (UX362FA)** avec un clavier AZERTY, à l'aide des
[zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles).

**Lire la page : https://sac2riz.github.io/zenbook-install-guide/**

## Ce que propose le site

- Toutes les commandes, de la clé USB au bureau Hyprland, avec un bouton Copier et une phrase
  courte par étape.
- Des avertissements clairs avant chaque commande destructrice (tout le SSD est effacé).
- Un tableau « Touches et pièges » : carte Wi-Fi, mode DD de Rufus, copier / coller dans kitty,
  l'invite `>`.
- Après l'installation : raccourcis, mises à jour, retour en arrière avec les snapshots.
- Français et anglais ; deux thèmes (« Trame », clair, et « Essaim », sombre).

Chaque commande vient du dépôt [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles)
ou du guide d'installation de base, dans [`sources/guide-base.md`](sources/guide-base.md).

## Lancer le site en local

HTML, CSS et JavaScript simples, sans étape de build. Le site doit être servi en HTTP :

```
node tools/serve.mjs          # http://localhost:8000/
node tools/check.mjs          # traductions, texte en dur, commandes comparées aux sources
node tools/browser-check.mjs  # Edge/Chrome sans interface : thèmes, langues, copie, captures
```

Le cahier des charges est dans [SPECIFICATIONS.md](SPECIFICATIONS.md), les règles de travail
dans [CLAUDE.md](CLAUDE.md) (en anglais).

## Crédits

- [zenbook-dotfiles](https://github.com/Sac2Riz/zenbook-dotfiles) : la configuration installée par ce site.
- [43PR/dotfiles](https://github.com/43PR/dotfiles) : la base de cette configuration.
- Design tiré des études ASCII génératives « Trame » et « Essaim » de l'auteur.
- Polices : Inter Tight, Space Mono, Bricolage Grotesque, Red Hat Mono (SIL Open Font License).

Licence MIT, voir [LICENSE](LICENSE).
