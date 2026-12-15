<!--
Faithful Markdown transcription of "Installer Arch Linux sur le ZenBook Flip 13.pdf" (14/12/2026).
Commands that the PDF wrapped over two lines are written here on one line, as they must be typed.
Personal names are replaced with `user` (anonymised for the public repository).
This file is a source of truth: do not edit its commands; record differences in SPECIFICATIONS.md.
-->

# Installer Arch Linux sur le ZenBook Flip 13

Dec 14, 2026

## Avant de commencer

Tout le SSD du ZenBook sera effacé : Windows et tous les fichiers disparaissent. Compte environ 1 h 30 pour l'installation complète.

- [ ] Copier les fichiers à garder du ZenBook vers le PC fixe ou une clé USB, disque C: et disque D: compris : le SSD contient aussi une grande partition de données qui sera effacée.
- [ ] Télécharger l'image ISO officielle sur [archlinux.org/download](https://archlinux.org/download/) (choisir un miroir français).
- [ ] Écrire l'ISO sur une clé USB d'au moins 2 Go avec Rufus, en choisissant le **mode DD** quand Rufus le demande : il propose le mode ISO par défaut, il faut bien cocher « Écrire en mode Image DD ». La clé sera effacée.
- [ ] Brancher le chargeur du ZenBook et garder le mot de passe Wi-Fi sous la main.
- [ ] Entrer dans le BIOS : allumer le ZenBook en appuyant sur **F2**. Dans *Security*, mettre **Secure Boot** sur *Disabled*. Dans *Boot*, mettre **Fast Boot** sur *Disabled*. Enregistrer avec **F10**.
- [ ] Démarrer sur la clé : clé branchée, allumer en appuyant sur **Échap**, puis choisir la ligne *UEFI* qui porte le nom de la clé.

Le téléphone ou le PC fixe sert à suivre ce guide pendant que le ZenBook est en mode texte.

## Démarrer sur la clé USB

Une fois sur l'invite `root@archiso`, on passe le clavier en AZERTY, on vérifie le mode UEFI puis on se connecte au Wi-Fi.

1. **Clavier AZERTY.** Le clavier est encore en QWERTY : tape `loqdkeys fr` (la touche A donne un Q pour l'instant), puis Entrée.

   ```
   loadkeys fr
   ```

2. **Vérifier le mode UEFI.** La commande doit afficher `64`.

   ```
   cat /sys/firmware/efi/fw_platform_size
   ```

3. **Wi-Fi.** Remplace `MaBox` par le nom de ton réseau ; le mot de passe est demandé.

   ```
   iwctl station wlan0 scan
   iwctl station wlan0 get-networks
   iwctl station wlan0 connect "MaBox"
   ping -c 3 archlinux.org
   ```

   Si `wlan0` n'existe pas, `iwctl device list` donne le bon nom.

4. **Horloge.** `timedatectl` doit indiquer *System clock synchronized: yes*.

**Touches utiles en AZERTY dans le terminal**

| Caractère | Touches |
| --- | --- |
| `/` | Maj + `:` |
| `.` | Maj + `;` |
| `\` | AltGr + 8 |
| `\|` | AltGr + 6 |
| `~` | AltGr + 2, puis Espace |

Une commande que ce guide affiche sur deux lignes, parce qu'elle est longue, se tape d'un seul bloc. Si le terminal affiche `>` au lieu de l'invite habituelle, il attend la fin d'une commande (un guillemet non refermé, par exemple) : **Ctrl + C** l'annule.

**Option confort : piloter depuis le PC fixe en SSH.** Tu peux alors copier-coller les commandes de ce guide.

```
passwd          # mot de passe temporaire pour la clé USB
ip -brief addr  # note l'adresse de wlan0, par ex. 192.168.1.42
```

Puis, dans PowerShell sur le PC fixe : `ssh root@192.168.1.42`.

## Partitionner et formater le disque

Le disque reçoit deux partitions : 1 Go pour le démarrage (EFI) et tout le reste en btrfs, découpé en sous-volumes pour les snapshots. **C'est l'étape qui efface tout : vérifie le nom du disque avant.**

1. **Trouver le disque.** Repère le SSD à sa taille, pas la clé USB. Sur ce ZenBook, le SSD est nvme0n1 (476,9 Go) avec 5 partitions Windows, dont une grande partition de données (D:) ; la clé USB apparaît en sda (environ 15 Go, colonne RM à 1). Ce guide suppose `nvme0n1` ; si c'est `sda`, les partitions s'appellent `sda1` et `sda2` au lieu de `nvme0n1p1` et `nvme0n1p2`.

   ```
   lsblk
   ```

2. **Effacer et créer les partitions.**

   ```
   sgdisk --zap-all /dev/nvme0n1
   sgdisk -n1:0:+1G -t1:ef00 -c1:EFI -n2:0:0 -t2:8300 -c2:ARCH /dev/nvme0n1
   ```

3. **Formater.**

   ```
   mkfs.fat -F32 -n EFI /dev/nvme0n1p1
   mkfs.btrfs -f -L ARCH /dev/nvme0n1p2
   ```

4. **Créer les sous-volumes btrfs.** `@` = le système, `@home` = tes fichiers, les autres restent hors des snapshots.

   ```
   mount /dev/nvme0n1p2 /mnt
   btrfs subvolume create /mnt/@
   btrfs subvolume create /mnt/@home
   btrfs subvolume create /mnt/@log
   btrfs subvolume create /mnt/@pkg
   btrfs subvolume create /mnt/@snapshots
   umount /mnt
   ```

5. **Tout monter au bon endroit.** La compression zstd fait gagner de la place et use moins le SSD.

   ```
   o=noatime,compress=zstd
   mount -o $o,subvol=@ /dev/nvme0n1p2 /mnt
   mkdir -p /mnt/{boot,home,var/log,var/cache/pacman/pkg,.snapshots}
   mount -o $o,subvol=@home /dev/nvme0n1p2 /mnt/home
   mount -o $o,subvol=@log /dev/nvme0n1p2 /mnt/var/log
   mount -o $o,subvol=@pkg /dev/nvme0n1p2 /mnt/var/cache/pacman/pkg
   mount -o $o,subvol=@snapshots /dev/nvme0n1p2 /mnt/.snapshots
   mount /dev/nvme0n1p1 /mnt/boot
   ```

Vérification : `lsblk` doit montrer `nvme0n1p2` monté sur `/mnt` et plusieurs sous-dossiers, et `nvme0n1p1` sur `/mnt/boot`.

## Installer le système de base

On installe le minimum : le noyau, les pilotes et les outils dont les étapes suivantes ont besoin. Aucun bureau pour l'instant, les dotfiles s'en chargeront.

```
pacstrap -K /mnt base linux linux-firmware intel-ucode sof-firmware btrfs-progs networkmanager sudo nano git base-devel zram-generator man-db
```

| Paquet | Pourquoi |
| --- | --- |
| `intel-ucode` | Correctifs du processeur Intel, chargés au démarrage |
| `sof-firmware` | Le son des portables Intel récents en a souvent besoin |
| `btrfs-progs` | Outils pour le système de fichiers btrfs |
| `networkmanager` | Le Wi-Fi une fois le système installé |
| `git`, `base-devel` | Pour cloner les dotfiles et compiler les paquets AUR |
| `zram-generator` | Le swap compressé en RAM |

Ensuite, on enregistre les points de montage pour qu'ils soient retrouvés à chaque démarrage :

```
genfstab -U /mnt >> /mnt/etc/fstab
cat /mnt/etc/fstab
```

Le fichier doit lister `/`, `/home`, `/var/log`, `/var/cache/pacman/pkg`, `/.snapshots` et `/boot`.

**Deux corrections du fstab, à faire tout de suite.**

- Retirer les numéros `subvolid=` : après une restauration de snapshot, ces numéros changent et le système ne démarrerait plus. On garde seulement les noms (`subvol=/@`…).
- Rendre `/boot` privée (`fmask=0077,dmask=0077`) : sans ça, bootctl affiche en rouge « Random seed file … is world accessible, which is a security hole ».

```
sed -i 's/subvolid=[0-9]*,//g' /mnt/etc/fstab
sed -i 's/fmask=0022,dmask=0022/fmask=0077,dmask=0077/' /mnt/etc/fstab
```

## Configurer le système

On entre dans le nouveau système pour régler la langue, l'heure, ton compte et le réseau. Toutes les commandes de cette section se tapent après `arch-chroot`.

```
arch-chroot /mnt
```

1. **Heure et langue** (français, clavier AZERTY dans le terminal).

   ```
   ln -sf /usr/share/zoneinfo/Europe/Paris /etc/localtime
   hwclock --systohc
   sed -i 's/^#fr_FR.UTF-8/fr_FR.UTF-8/; s/^#en_US.UTF-8/en_US.UTF-8/' /etc/locale.gen
   locale-gen
   echo LANG=fr_FR.UTF-8 > /etc/locale.conf
   echo KEYMAP=fr > /etc/vconsole.conf
   echo zenbook > /etc/hostname
   ```

2. **Mots de passe et compte.** Un mot de passe pour root, puis ton compte `user` avec le droit d'utiliser `sudo`.

   ```
   passwd
   useradd -m -G wheel user
   passwd user
   echo '%wheel ALL=(ALL:ALL) ALL' > /etc/sudoers.d/wheel
   chmod 440 /etc/sudoers.d/wheel
   ```

3. **Swap compressé en RAM (zram).** La moitié de la RAM, soit 4 Go.

   ```
   printf '[zram0]\nzram-size = ram / 2\ncompression-algorithm = zstd\n' > /etc/systemd/zram-generator.conf
   ```

4. **Réseau au démarrage.**

   ```
   systemctl enable NetworkManager
   ```

## Installer le chargeur de démarrage

systemd-boot est le chargeur le plus simple pour un disque entièrement en Arch. On le règle pour démarrer sur le sous-volume `@`, toujours dans `arch-chroot`.

1. **Installer systemd-boot et le menu de démarrage.**

   ```
   bootctl install
   printf 'default arch.conf\ntimeout 3\neditor no\n' > /boot/loader/loader.conf
   ```

2. **Créer l'entrée Arch Linux.** Les correctifs Intel sont déjà intégrés à l'initramfs, pas besoin de ligne en plus.

   ```
   cat > /boot/loader/entries/arch.conf << 'EOF'
   title   Arch Linux
   linux   /vmlinuz-linux
   initrd  /initramfs-linux.img
   options root=LABEL=ARCH rootflags=subvol=@ rw quiet
   EOF
   ```

3. **Régénérer l'initramfs** pour qu'il prenne en compte le clavier AZERTY.

   ```
   mkinitcpio -P
   ```

4. **Redémarrer.** Retire la clé USB quand l'écran s'éteint.

   ```
   exit
   umount -R /mnt
   reboot
   ```

Si le ZenBook ne trouve rien au démarrage, retourne dans le BIOS (F2) et place *Linux Boot Manager* en premier dans l'onglet *Boot*.

**Ce qui est normal pendant cette section**

- Pour l'entrée Arch Linux (étape 2), tape les lignes une par une. Après la première, le terminal affiche `>` : il attend la suite jusqu'à `EOF`. Un seul espace suffit entre le mot-clé et sa valeur ; les espaces en plus du guide servent juste à aligner.
- `bootctl install` affiche « Not booted with EFI or running in a container, skipping EFI variable modifications » : dans `arch-chroot`, il ne peut pas inscrire Arch dans le menu du BIOS. Il copie quand même le chargeur à l'emplacement de secours `BOOTX64.EFI`, que le ZenBook démarre tout seul.
- Les messages rouges « security hole » disparaissent au premier démarrage grâce à la correction `fmask=0077` du fstab.

## Premier démarrage et snapshots

Connecte-toi avec `user` et ton mot de passe. On rebranche le Wi-Fi, puis on installe le filet de sécurité : un snapshot automatique avant et après chaque installation de paquets.

1. **Wi-Fi** (le mot de passe est demandé), puis mise à jour.

   ```
   nmcli device wifi connect "MaBox" --ask
   sudo pacman -Syu snapper snap-pac
   ```

2. **Configurer snapper sur le sous-volume `@snapshots` déjà prévu.** Ces commandes remplacent le dossier que snapper crée par défaut.

   ```
   sudo umount /.snapshots
   sudo rm -r /.snapshots
   sudo snapper -c root create-config /
   sudo btrfs subvolume delete /.snapshots
   sudo mkdir /.snapshots
   sudo mount -a
   sudo chmod 750 /.snapshots
   sudo systemctl enable --now snapper-cleanup.timer
   ```

3. **Premier snapshot, celui de la base propre.**

   ```
   sudo snapper -c root create -d "Base Arch propre"
   sudo snapper -c root list
   ```

À partir de là, chaque `pacman -S` ou `pacman -Syu` crée tout seul une paire de snapshots avant/après.

Vérification : `findmnt /.snapshots` doit afficher une ligne avec `subvol=/@snapshots`. Le message « Delete subvolume … /.snapshots » de l'étape 2 est normal : c'est le dossier créé par snapper qu'on remplace.

## Installer les dotfiles 43PR

Le script de [43PR/dotfiles](https://github.com/43PR/dotfiles) installe Hyprland, Quickshell et tous les paquets, puis relie ses fichiers de config dans `~/.config`. On travaille sur **ton fork** pour que tes modifications soient à toi.

1. **Forker le dépôt** depuis le PC fixe : bouton *Fork* sur la page GitHub de 43PR/dotfiles. Le fork garde le nom du dépôt d'origine sur GitHub ; note l'adresse exacte affichée par le bouton *Code*.

2. **Snapshot de sécurité.**

   ```
   sudo snapper -c root create -d "Avant dotfiles"
   ```

3. **Installer yay avant le script.** Le script essaie de compiler `yay` tout seul et peut échouer : les paquets AUR (dont `ttf-tabler-icons`, les icônes de la barre) sont alors sautés. `yay-bin` est déjà compilé, donc fiable :

   ```
   cd /tmp
   git clone https://aur.archlinux.org/yay-bin.git
   cd yay-bin
   makepkg -si
   ```

4. **Cloner à l'emplacement définitif et lancer le script.** Le dossier ne doit plus jamais bouger ensuite. Remplace l'adresse par celle de ton fork ; le `~/dotfiles` final donne le nom du dossier local, quel que soit le nom du dépôt.

   ```
   git clone https://github.com/TON_PSEUDO/NOM_DU_DEPOT.git ~/dotfiles
   cd ~/dotfiles
   chmod +x install.sh
   ./install.sh
   ```

   Compte 10 à 30 minutes. L'avertissement « Could not add the Flathub remote » peut être ignoré. S'il reste des échecs, relance `./install.sh` : il ne refait que ce qui manque.

5. **Clavier AZERTY dans Hyprland, avant le premier lancement.** La config est écrite en Lua (`hyprland.lua`) : la valeur doit garder ses guillemets et sa virgule.

   ```
   sed -i 's/kb_layout = "us"/kb_layout = "fr"/' ~/dotfiles/.config/hypr/hyprland.lua
   grep -n 'kb_layout = ' ~/dotfiles/.config/hypr/hyprland.lua
   ```

   Le `grep` doit afficher `kb_layout = "fr",`.

6. **Créer le dossier attendu par zsh**, sinon chaque `cd` affiche « chpwd_recent_filehandler … aucun fichier ou dossier » :

   ```
   mkdir -p ~/.local/share/zsh
   ```

7. **Lancer Hyprland automatiquement à la connexion.** Les versions récentes demandent `start-hyprland` (avec `Hyprland` seul, un bandeau rouge d'avertissement s'affiche) :

   ```
   echo '[ -z "$WAYLAND_DISPLAY" ] && [ "$XDG_VTNR" = 1 ] && exec start-hyprland' >> ~/.zprofile
   reboot
   ```

   Après connexion avec `user`, le bureau se lance tout seul. Pour le lancer à la main : `start-hyprland`.

8. **Snapshot une fois le bureau affiché.**

   ```
   sudo snapper -c root create -d "Hyprland fonctionne"
   ```

| Raccourci | Action |
| --- | --- |
| Touche Windows + T | Ouvrir le terminal (kitty) |
| Ctrl + Maj + C | Copier dans le terminal |
| Ctrl + Maj + V | Coller dans le terminal |
| Ctrl + Alt + F2 | Revenir à un écran texte en cas de souci |

N'active pas les fonds d'écran animés : ils vident la batterie avec la puce graphique Intel.

## Installer Claude Code et premières adaptations

Claude Code travaille dans `~/dotfiles` : chaque changement de config passe par ton fork et peut être annulé avec git. Installation officielle (documentation) :
<!-- The PDF links "documentation" but the link target is not readable from the PDF text. -->


Installe d'abord un navigateur : le setup 43PR n'en fournit pas, et la connexion à Claude Code s'ouvre dans le navigateur. Sans lui, il faudrait recopier à la main un lien et un code très longs.

```
sudo pacman -S firefox
```

Puis Claude Code :

```
curl -fsSL https://claude.ai/install.sh | bash
```

Ouvre un nouveau terminal, vérifie avec `claude --version`, puis :

```
cd ~/dotfiles
claude
```

La première fois, Firefox s'ouvre sur la page de connexion : connecte-toi à ton compte Claude et autorise l'accès, le terminal se connecte tout seul.

**Créer un `CLAUDE.md`** à la racine de `~/dotfiles` pour qu'il connaisse la machine à chaque session :

```
# Contexte
- ASUS ZenBook Flip 13 UX362FA, i7-8565U, Intel UHD 620, 8 Go de RAM, écran 1920x1080
- Arch Linux, btrfs + snapper, Hyprland + Quickshell (fork de 43PR/dotfiles, config Hyprland en Lua)
- Clavier AZERTY (fr), langue française
- Priorité à l'autonomie de la batterie : pas de fonds d'écran animés
# Règles
- Ne jamais déplacer le dossier ~/dotfiles (liens symboliques)
- Me demander avant toute commande sudo
- Un commit git par modification
```

**Premières demandes à lui faire :**

- [ ] Ajouter hypridle : verrouillage après 5 min, écran éteint après 10 min, mise en veille après 30 min.
- [ ] Vérifier que le clavier est en AZERTY partout dans Hyprland.
- [ ] Régler les gestes du pavé tactile (balayer à 3 doigts pour changer d'espace de travail).
- [ ] Vérifier que les touches de luminosité et de volume du ZenBook fonctionnent.
- [ ] Intégrer ta sélection de fonds d'écran dans `~/Pictures/Wallpapers`.

Garde les permissions par défaut : Claude Code te demande avant chaque commande, et c'est toi qui valides les `sudo`.

## En cas de pépin

Trois niveaux de retour en arrière, du plus simple au plus lourd. Garde la clé USB Arch dans un tiroir.

| Situation | Solution |
| --- | --- |
| Une modif de config casse l'affichage | Annuler avec git dans `~/dotfiles` |
| Une mise à jour pose problème, le PC démarre encore | Annuler la mise à jour avec snapper |
| Le PC ne démarre plus | Restaurer un snapshot depuis la clé USB |

**1. Config cassée.** Reviens au dernier état qui marchait :

```
cd ~/dotfiles
git log --oneline     # repère le dernier commit qui fonctionnait
git revert HEAD       # annule le dernier changement
```

**2. Mise à jour ratée.** Chaque mise à jour crée une paire de snapshots *pre* et *post* : on annule tout ce qui a changé entre les deux.

```
sudo snapper -c root list
sudo snapper -c root undochange 12..13   # numéros pre..post de la mise à jour
```

**3. Le PC ne démarre plus.** Démarre sur la clé USB, puis remplace le système par un snapshot (ici le n° 12) :

```
loadkeys fr
mount /dev/nvme0n1p2 /mnt
mv /mnt/@ /mnt/@casse
btrfs subvolume snapshot /mnt/@snapshots/12/snapshot /mnt/@
umount /mnt
reboot
```

Si la panne venait d'une mise à jour du noyau, le noyau de `/boot` n'est pas dans le snapshot. Après la restauration, remonte tout comme à l'étape de partitionnement, puis `arch-chroot /mnt` et `pacman -S linux`.

## Logiciels installés

Le ZenBook combine trois couches : la base Arch installée à la main, les 89 paquets des dotfiles 43PR, puis les ajouts faits avec Claude Code. Les listes ci-dessous reprennent le `packages.txt` de 43PR et ce qu'on a installé le 14/12/2026 ; la commande `outils` donnera la liste exacte et à jour.

<!-- The PDF's package tables (pages 11-16) are not transcribed: the site links to
     zenbook-dotfiles docs/packages.md, which is generated from the live system and kept up to date. -->
