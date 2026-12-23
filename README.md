# Cartoon Wars

A responsive, zero-external-asset HTML5 Canvas stick-figure castle defense game inspired by the 2009 classic **Cartoon Wars**, designed for iPad, phone, and desktop PWA play on `games.burks.pro/cartoon-wars/`.

## Features

- **Crisp Comic Sketchbook Canvas Engine:** 2400×720 scrolling battlefield with procedural articulated stick-figure animations, knockback, hit-flash, floating damage/heal numbers, and Web Audio API procedural SFX.
- **Manual Castle Bow Turret:** Tap/drag aiming with real-time dotted parabolic trajectory, radial reload bar, and 3 switchable arrow types (Standard, Piercing Bolt, Fire Arrow).
- **8 Black-and-White Tribe Units:** Swordsman, Archer, Shield Knight, Spearman, Mage, Ninja, Angel Cleric, and Giant Mech.
- **Color Tribe Enemies & Bosses:** Red Imp, Green Goblin, Orange Bomber, Purple Wizard, Teal Brute, plus Color Warlord and Prismatic Dragon bosses every 5th stage.
- **Campaign, Endless & Difficulties:** 20-stage campaign + playable Endless Mode with selectable Easy / Normal / Hard difficulties.
- **Upgrade Shop & Live Cosmetics:** Permanent Castle, Mana, Bow, Unit (`+15%` per level), Arrow, and Special Power upgrades (Meteor Strike, Freeze Wave, Battle Cry), plus 5 Castle & Unit Cosmetic Themes with live preview.
- **Platform Features:** Native `← Hub` navigation, Settings modal with How to Play guide, kid-friendly Bugs & Ideas menu (with voice-to-text when supported), Base64 Save Backup/Restore, double-confirmed Reset, and PIN-locked Parent tools.

## Development

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
```

## Docker Deployment

```bash
docker compose up -d --build
```
