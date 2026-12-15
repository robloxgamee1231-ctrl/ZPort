"""Single source of truth for all 45 Z Legends 3 base fighters and 135 modded forms (3 per fighter).

Every modded form transforms the game's REAL hand-drawn pixel-art sprites and portraits via
targeted material remapping (preserving linework, shading, muscles, cloth folds, and anatomy)
plus pixel-art aura outlines, rim lighting, lightning/eye glows, halos, and custom Ultimate
movesets — zero blocky stick figures and zero flat global hue-rotate filters."""
from __future__ import annotations

# All 45 base fighters in Z Legends 3 (exact data.js fighterId, C2 player type, sheet prefix, cutscene prefixes).
# Tuple: (fighterId, type, prefix, label, cutscene_prefixes, archetype, form1, form2, form3)
# Each form tuple: (name, ult_name, palette_mode, speed, jump, beam_dmg, ult_mult, aura1, aura2, accent, fx)
#
# Palette modes control targeted multi-stop RGB material remapping in both fan_sprites.py (portraits)
# and pixel-fx.js (real sprite sheets + t236 previews + t267 Ultimate cutscenes):
#   'silver-god', 'shadow-ui', 'omni-ui', 'gogito-fusion', 'ue-purple', 'hakai-dark',
#   'ssj4-crimson', 'golden-divine', 'black-obsidian', 'rose-crimson', 'masked-rose',
#   'beast-silver', 'kaioken-red', 'ssj3-gold', 'orange-namek', 'cell-max', 'void-crimson',
#   'rage-cyan', 'majin-god', 'angel-white', 'emerald-berserk', 'neon-cyber', 'demon-slate',
#   'cosmic-blue', 'super-nova', 'obsidian-gold', 'blood-moon', 'plasma-teal', 'inferno-orange'

RAW_FIGHTERS = [
    (1, 't55', 'gokuui_', 'Goku Ultra Instinct', ['GokuUi_', 'GokuMUI_', 'GokuBlue_'], 'Ultra Counter',
        ('True MUI', 'Silver Dragon Fist', 'silver-god', 1.34, 1.18, 1.38, 1.60, (238, 248, 255), (96, 186, 255), '#d6f2ff', 'sparks'),
        ('Shadow UI', 'Eclipse Instinct Rush', 'shadow-ui', 1.36, 1.18, 1.32, 1.55, (146, 214, 255), (92, 126, 255), '#99b8ff', 'lightning'),
        ('Omni Instinct', 'Celestial Kamehameha', 'omni-ui', 1.44, 1.22, 1.50, 1.75, (255, 248, 210), (140, 224, 255), '#fff4c2', 'halo')),
    (2, 't56', 'gogetassjblue_', 'Gogeta Blue', ['GogetaBlue_', 'Gogeta_', 'GogetaVsJanemba_', 'GogetaBlueVsGogetaSsj4_'], 'Fusion Rush',
        ('GOGITO Fusion', 'Soul Punisher Overdrive', 'gogito-fusion', 1.40, 1.18, 1.45, 1.65, (100, 240, 255), (255, 216, 76), '#6ef2ff', 'halo'),
        ('Ultra Ego Gogeta', 'Hakai Stardust Breaker', 'ue-purple', 1.32, 1.16, 1.42, 1.62, (224, 84, 255), (255, 196, 88), '#b85cff', 'lightning'),
        ('Omega Stardust', 'Infinite Fusion Cannon', 'cosmic-blue', 1.44, 1.20, 1.54, 1.78, (112, 232, 255), (168, 112, 255), '#7ce8ff', 'halo')),
    (3, 't57', 'vegettossjblue_', 'Vegito Blue', ['VegettoBlue_', 'Vegetto_'], 'Sword Fusion',
        ('Ultra Ego Vegito', 'Final Hakai Sword', 'ue-purple', 1.32, 1.14, 1.44, 1.64, (210, 88, 255), (255, 212, 88), '#c06bff', 'lightning'),
        ('GOGITO Potara', 'Final Kamehameha Max', 'gogito-fusion', 1.40, 1.18, 1.46, 1.66, (100, 240, 255), (255, 216, 76), '#6ef2ff', 'halo'),
        ('Omni Vegito', 'God Spirit Excalibur', 'obsidian-gold', 1.42, 1.20, 1.52, 1.76, (255, 224, 86), (168, 128, 255), '#ffd85c', 'sparks')),
    (4, 't60', 'gogetassj4_', 'Gogeta SSJ4', ['GogetaSsj4_', 'Gogeta_', 'GogetaBlueVsGogetaSsj4_'], 'Primal Fusion',
        ('Limit Breaker SSJ4', '100x Big Bang Overdrive', 'ssj4-crimson', 1.36, 1.18, 1.46, 1.68, (255, 76, 62), (255, 206, 78), '#ff5242', 'lightning'),
        ('SSJ5 Gogeta', 'Silver Primal Breaker', 'silver-god', 1.40, 1.20, 1.50, 1.72, (242, 246, 255), (255, 168, 62), '#e8edf7', 'sparks'),
        ('Dark Dragon Gogeta', 'Apex Negative Impact', 'black-obsidian', 1.34, 1.16, 1.44, 1.65, (206, 98, 255), (120, 126, 152), '#b874ff', 'lightning')),
    (5, 't59', 'moro73_', 'Moro 73', ['Moro_'], 'Energy Drain',
        ('Angel Moro', 'Planetary Devourer Nova', 'angel-white', 1.28, 1.16, 1.46, 1.66, (226, 242, 255), (120, 186, 255), '#e2f2ff', 'halo'),
        ('Void Planet Moro', 'Abyssal Siphon Storm', 'void-crimson', 1.26, 1.14, 1.44, 1.62, (242, 58, 104), (118, 42, 92), '#f23a68', 'lightning'),
        ('Ultra Moro Max', 'Galactic Drain Cataclysm', 'hakai-dark', 1.32, 1.18, 1.50, 1.70, (196, 86, 255), (72, 232, 255), '#c456ff', 'sparks')),
    (6, 't63', 'gohanssj2_', 'Gohan SSJ2', ['GohanSsj2_', 'Gohan_'], 'Lightning Striker',
        ('Beast Youth Gohan', 'Hyper Father-Son Blast', 'beast-silver', 1.34, 1.18, 1.42, 1.64, (242, 104, 224), (226, 240, 255), '#f268e0', 'lightning'),
        ('Hyper SSJ2 Overdrive', 'Supernova Masenko', 'ssj3-gold', 1.32, 1.16, 1.40, 1.60, (255, 226, 72), (104, 226, 255), '#ffe248', 'lightning'),
        ('Dark Future SSJ2', 'Bloodline Wrath Cannon', 'blood-moon', 1.36, 1.18, 1.46, 1.68, (255, 68, 72), (255, 182, 82), '#ff4448', 'sparks')),
    (7, 't64', 'raditz_', 'Raditz', ['Raditz_'], 'Vicious Brawler',
        ('SSJ3 Raditz', 'Double Sunday Overdrive', 'ssj3-gold', 1.28, 1.14, 1.38, 1.58, (255, 218, 68), (242, 82, 52), '#ffda44', 'lightning'),
        ('Dark Saiyan Raditz', 'Eclipse Crasher Beam', 'hakai-dark', 1.30, 1.16, 1.40, 1.62, (192, 92, 255), (255, 62, 72), '#c05cff', 'sparks'),
        ('Red Moon Ape Raditz', 'Primal Saturday Crush', 'ssj4-crimson', 1.32, 1.18, 1.44, 1.66, (255, 64, 52), (255, 186, 68), '#ff4034', 'lightning')),
    (8, 't66', 'tienshihan_', 'Tien', ['Tien_', 'Tienshihan_'], 'Precision Striker',
        ('Kaioken ×20 Tien', 'Neo Tri-Beam Cataclysm', 'kaioken-red', 1.32, 1.16, 1.44, 1.66, (255, 58, 52), (255, 168, 56), '#ff3a34', 'sparks'),
        ('Four-Arm God Tien', 'Celestial Solar Flare', 'obsidian-gold', 1.30, 1.16, 1.42, 1.62, (255, 224, 92), (104, 232, 255), '#ffe05c', 'halo'),
        ('Enlightened Tien', 'Void Kikoho Barrage', 'plasma-teal', 1.34, 1.18, 1.46, 1.68, (88, 246, 226), (178, 128, 255), '#58f6e2', 'sparks')),
    (9, 't69', 'brolyz_', 'Broly Z', ['BrolyZ_', 'Broly_'], 'Berserk Juggernaut',
        ('SSJ4 Berserk Broly', 'Omega Eraser Cannon', 'ssj4-crimson', 1.24, 1.14, 1.50, 1.72, (242, 56, 42), (255, 188, 56), '#f2382a', 'lightning'),
        ('God Broly LSSJ3', 'Abyssal Gigantic Meteor', 'emerald-berserk', 1.26, 1.16, 1.52, 1.74, (92, 255, 128), (220, 255, 86), '#5cff80', 'lightning'),
        ('Dark Destroyer Broly', 'Cataclysmic Omega Blaster', 'black-obsidian', 1.28, 1.16, 1.56, 1.80, (214, 72, 255), (255, 56, 62), '#d648ff', 'sparks')),
    (10, 't61', 'kefla_', 'Kefla', ['Kefla_'], 'Potara Speedster',
        ('SSJ3 Kefla', 'Hyper Gigantic Ray', 'emerald-berserk', 1.40, 1.20, 1.42, 1.64, (112, 255, 148), (255, 232, 86), '#70ff94', 'lightning'),
        ('Ultra Ego Kefla', 'Destruction Christmas Cannon', 'ue-purple', 1.38, 1.18, 1.44, 1.66, (216, 86, 255), (255, 198, 92), '#d856ff', 'sparks'),
        ('Crimson Fury Kefla', 'Supernova Burst Barrage', 'rose-crimson', 1.42, 1.22, 1.48, 1.72, (255, 92, 178), (255, 62, 82), '#ff5cb2', 'lightning')),
    (11, 't58', 'vegetasagasaiyan_', 'Vegeta (Saiyan Saga)', ['Vegeta_'], 'Royal Striker',
        ('Ultra Ego Classic', 'Royal Hakai Galick Gun', 'ue-purple', 1.30, 1.14, 1.42, 1.64, (206, 84, 255), (255, 212, 86), '#ce54ff', 'lightning'),
        ('Great Ape Aura Vegeta', 'Blood Moon Galick Finale', 'blood-moon', 1.28, 1.14, 1.44, 1.66, (255, 62, 62), (255, 174, 58), '#ff3e3e', 'sparks'),
        ('King Vegeta Ascended', 'Imperial Final Flash', 'obsidian-gold', 1.32, 1.16, 1.46, 1.68, (255, 224, 82), (108, 220, 255), '#ffe052', 'halo')),
    (12, 't62', 'hitto_', 'Hit', ['Hitto_', 'Hit_'], 'Time Assassin',
        ('Pure Progress Hit', 'Time-Skip Heartbreak', 'cosmic-blue', 1.42, 1.18, 1.38, 1.64, (112, 178, 255), (218, 118, 255), '#70b2ff', 'sparks'),
        ('Void Phantom Hit', 'Frozen Dimension Execution', 'black-obsidian', 1.44, 1.20, 1.42, 1.68, (204, 108, 255), (120, 134, 172), '#cc6cff', 'lightning'),
        ('Crimson Cage Hit', 'Absolute Time Lock', 'void-crimson', 1.40, 1.18, 1.44, 1.70, (255, 62, 112), (186, 86, 255), '#ff3e70', 'sparks')),
    (13, 't67', 'bardock_', 'Bardock', ['Bardock_'], 'Rebel Fighter',
        ('Time Breaker Bardock', 'Masked Riot Javelin', 'masked-rose', 1.32, 1.16, 1.40, 1.62, (255, 68, 128), (192, 68, 255), '#ff4480', 'lightning'),
        ('SSJ3 Bardock', 'Final Rebellion Cannon', 'ssj3-gold', 1.34, 1.16, 1.44, 1.66, (255, 222, 68), (246, 62, 48), '#ffde44', 'lightning'),
        ('Primal Ape Bardock', 'Crimson Avenger Nova', 'ssj4-crimson', 1.36, 1.18, 1.48, 1.70, (255, 64, 52), (255, 194, 72), '#ff4034', 'sparks')),
    (14, 't65', 'bardockssj_', 'Bardock SSJ', ['BardockSSJ_', 'Bardock_'], 'Rebel Super',
        ('SSJ3 Bardock', 'Riot Rebellion Finale', 'ssj3-gold', 1.34, 1.16, 1.44, 1.66, (255, 222, 68), (246, 62, 48), '#ffde44', 'lightning'),
        ('SSJ4 Limit Bardock', 'Primal Spirit Tyrant', 'ssj4-crimson', 1.36, 1.18, 1.48, 1.70, (255, 62, 52), (255, 196, 68), '#ff3e34', 'lightning'),
        ('Ultra Instinct Bardock', 'Lone Wolf Awakening', 'silver-god', 1.42, 1.20, 1.50, 1.74, (238, 248, 255), (104, 198, 255), '#eef8ff', 'sparks')),
    (15, 't68', 'gohanbeast_', 'Gohan Beast', ['GohanBeast_', 'GohanMistico_'], 'Beast Finisher',
        ('Beast Max', 'Special Beam Cataclysm', 'beast-silver', 1.36, 1.18, 1.52, 1.74, (242, 104, 224), (226, 240, 255), '#f268e0', 'lightning'),
        ('Apex White Beast', 'God-Slayer Makankosappo', 'omni-ui', 1.40, 1.20, 1.54, 1.78, (255, 250, 232), (248, 104, 212), '#fffae8', 'halo'),
        ('Crimson Rage Beast', 'Eclipse Beast Impact', 'blood-moon', 1.38, 1.18, 1.56, 1.80, (255, 58, 72), (246, 112, 224), '#ff3a48', 'lightning')),
    (16, 't70', 'brolyikari_', 'Broly Ikari', ['BrolyDbs_', 'BrolyIkari_', 'Broly_'], 'Wrath Crusher',
        ('Full Power LSSJ', 'Omega Gigantic Roar', 'emerald-berserk', 1.26, 1.14, 1.48, 1.70, (92, 255, 128), (224, 255, 86), '#5cff80', 'lightning'),
        ('SSJ4 Wrath Broly', 'Savage Planet Buster', 'ssj4-crimson', 1.28, 1.16, 1.52, 1.74, (255, 62, 48), (255, 196, 62), '#ff3e30', 'lightning'),
        ('Void Wrath Broly', 'Black Hole Blaster', 'void-crimson', 1.30, 1.18, 1.54, 1.76, (242, 56, 104), (118, 42, 86), '#f23868', 'sparks')),
    (17, 't71', 'gokubase_', 'Goku Base', ['GokuBase_', 'Goku_'], 'All-Rounder',
        ('Kaioken ×100', 'Super Spirit Bomb X', 'kaioken-red', 1.36, 1.18, 1.42, 1.64, (255, 56, 48), (255, 166, 56), '#ff3830', 'sparks'),
        ('True Instinct Sign', 'Divine Dragon Fist', 'shadow-ui', 1.38, 1.18, 1.44, 1.66, (146, 214, 255), (92, 126, 255), '#92d6ff', 'lightning'),
        ('Omni Saiyan Base', 'Infinite Kamehameha', 'omni-ui', 1.42, 1.20, 1.50, 1.74, (255, 246, 200), (104, 224, 255), '#fff6c8', 'halo')),
    (18, 't72', 'gokussj_', 'Goku SSJ', ['GokuSsj_', 'Goku_'], 'Overdrive Hero',
        ('Kaioken ×100 SSJ', 'Crimson Warp Kamehameha', 'kaioken-red', 1.38, 1.18, 1.46, 1.68, (255, 52, 48), (255, 158, 52), '#ff3430', 'lightning'),
        ('Hyper SSJ3 Gold', 'Golden Dragon Impact', 'ssj3-gold', 1.34, 1.16, 1.44, 1.64, (255, 226, 72), (255, 168, 48), '#ffe248', 'lightning'),
        ('False God SSJ', 'Solar Flare Overdrive', 'cosmic-blue', 1.40, 1.20, 1.50, 1.72, (112, 226, 255), (255, 216, 82), '#70e2ff', 'halo')),
    (19, 't73', 'gokublackrose_', 'Goku Black Rosé', ['GokuBlackRose_', 'GokuBlack_'], 'Scythe God',
        ('Masked Goku Black', 'Time-Breaker Black Scythe', 'masked-rose', 1.34, 1.16, 1.46, 1.68, (255, 76, 152), (255, 58, 82), '#ff4c98', 'lightning'),
        ('Xeno Rosé Full Power', 'Zero Mortal Cataclysm', 'rose-crimson', 1.32, 1.16, 1.44, 1.66, (255, 122, 188), (218, 42, 82), '#ff7abc', 'sparks'),
        ('SSJ3 Rosé Abyss', 'Dark Rift Kamehameha', 'hakai-dark', 1.38, 1.18, 1.52, 1.76, (220, 86, 255), (255, 72, 148), '#dc56ff', 'lightning')),
    (20, 't74', 'miraitrunks_', 'Future Trunks', ['MiraiTrunks_', 'Trunks_'], 'Spirit Blade',
        ('Shadow Rage Trunks', 'Eclipse Sword of Hope', 'rage-cyan', 1.36, 1.18, 1.46, 1.68, (84, 230, 255), (224, 52, 68), '#54e6ff', 'lightning'),
        ('God Trunks Xeno', 'Burning Chrono Slash', 'cosmic-blue', 1.34, 1.16, 1.44, 1.66, (108, 220, 255), (255, 198, 72), '#6cdcff', 'halo'),
        ('SSJ3 Spirit Trunks', 'Infinite Heat Dome', 'ssj3-gold', 1.38, 1.18, 1.48, 1.72, (255, 226, 78), (96, 224, 255), '#ffe24e', 'sparks')),
    (21, 't75', 'zamasufusion_', 'Fused Zamasu', ['ZamasuFusion_', 'Zamasu_'], 'Immortal Deity',
        ('Infinite Zamasu', 'Blades of Eternal Judgment', 'hakai-dark', 1.28, 1.16, 1.48, 1.70, (206, 92, 255), (255, 92, 178), '#ce5cff', 'halo'),
        ('Corrupted Overlord', 'Holy Wrath Supernova', 'void-crimson', 1.26, 1.14, 1.50, 1.72, (246, 56, 98), (168, 72, 232), '#f63862', 'lightning'),
        ('Pure Halo Deity', 'Celestial Light of Justice', 'angel-white', 1.32, 1.18, 1.46, 1.68, (238, 248, 255), (255, 222, 92), '#eef8ff', 'halo')),
    (22, 't76', 'jiren_', 'Jiren', ['Jiren_'], 'Power Wall',
        ('Void Jiren', 'Abyssal Omega Impact', 'void-crimson', 1.28, 1.14, 1.48, 1.70, (242, 56, 104), (118, 42, 74), '#f23868', 'lightning'),
        ('Overdrive Limit Jiren', 'Solar Glare Cataclysm', 'inferno-orange', 1.30, 1.16, 1.52, 1.74, (255, 118, 48), (255, 224, 82), '#ff7630', 'sparks'),
        ('Apex Silver Jiren', 'Absolute Strength Nova', 'silver-god', 1.34, 1.18, 1.54, 1.76, (236, 242, 255), (255, 86, 86), '#ecf2ff', 'sparks')),
    (23, 't77', 'superbaby2_', 'Super Baby 2', ['SuperBaby2_', 'Baby_'], 'Revenge Blaster',
        ('Golden Ape Baby', 'Revenge Death Ball EX', 'golden-divine', 1.28, 1.16, 1.48, 1.70, (255, 220, 72), (186, 88, 255), '#ffdc48', 'lightning'),
        ('Dark Tuffle Overlord', 'Corrupted Nova Storm', 'black-obsidian', 1.30, 1.16, 1.44, 1.66, (198, 92, 255), (108, 118, 152), '#c65cff', 'sparks'),
        ('Blood Moon Baby', 'Crimson Tuffle Extinction', 'blood-moon', 1.32, 1.18, 1.46, 1.68, (255, 62, 68), (255, 198, 72), '#ff3e44', 'lightning')),
    (24, 't78', 'janemba_', 'Janemba', ['Janemba_'], 'Dimension Blade',
        ('Black Janemba', 'Abyssal Lightning Shower', 'demon-slate', 1.34, 1.18, 1.46, 1.68, (158, 198, 232), (238, 56, 62), '#9ec6e8', 'lightning'),
        ('Xeno Dark Janemba', 'Rakshasa Dimension Rift', 'hakai-dark', 1.36, 1.20, 1.50, 1.72, (210, 76, 255), (255, 58, 86), '#d24cff', 'sparks'),
        ('Golden Hell Janemba', 'Infernal Sovereign Slash', 'obsidian-gold', 1.38, 1.18, 1.48, 1.70, (255, 218, 72), (255, 62, 68), '#ffda48', 'lightning')),
    (25, 't81', 'nappa_', 'Nappa', ['Nappa_'], 'Shockwave Tank',
        ('Super Saiyan Nappa', 'Volcano Explosion Max', 'ssj3-gold', 1.22, 1.12, 1.42, 1.64, (255, 224, 68), (255, 118, 42), '#ffe044', 'lightning'),
        ('Elite General Nappa', 'Giant Storm Cataclysm', 'obsidian-gold', 1.24, 1.14, 1.44, 1.66, (255, 198, 62), (168, 92, 255), '#ffc63e', 'sparks'),
        ('Berserk Breaker Nappa', 'Crimson Break Cannon', 'blood-moon', 1.26, 1.14, 1.46, 1.68, (255, 56, 52), (255, 168, 62), '#ff3834', 'lightning')),
    (26, 't79', 'vegetassj_', 'Vegeta SSJ', ['VegetaSsj_', 'Vegeta_'], 'Flash Brawler',
        ('Ultra Ego SSJ', 'Destroyer Final Flash', 'ue-purple', 1.34, 1.16, 1.46, 1.68, (210, 86, 255), (255, 214, 86), '#d256ff', 'lightning'),
        ('Majin Overdrive', 'Final Atonement EX', 'ssj3-gold', 1.32, 1.16, 1.48, 1.72, (255, 222, 62), (255, 86, 72), '#ffde3e', 'lightning'),
        ('Royal Blue Evolved', 'Gamma Burst Flash', 'cosmic-blue', 1.38, 1.18, 1.50, 1.74, (86, 198, 255), (238, 248, 255), '#56c6ff', 'sparks')),
    (27, 't83', 'miraigohan_', 'Future Gohan', ['MiraiGohan_', 'Gohan_'], 'One-Arm Hero',
        ('Beast Future Gohan', 'One-Hand Beast Cannon', 'beast-silver', 1.34, 1.16, 1.44, 1.66, (242, 104, 224), (226, 240, 255), '#f268e0', 'lightning'),
        ('SSJ3 Future Legend', 'Last Stand Kamehameha', 'ssj3-gold', 1.32, 1.16, 1.42, 1.64, (255, 224, 72), (108, 220, 255), '#ffe048', 'halo'),
        ('Dark Timeline Gohan', 'Eclipse Masenko Storm', 'shadow-ui', 1.36, 1.18, 1.46, 1.68, (148, 212, 255), (168, 92, 255), '#94d4ff', 'sparks')),
    (28, 't84', 'piccolo_', 'Piccolo', ['Piccolo_'], 'Namekian Tactician',
        ('Orange Piccolo', 'Giant Orange Finisher', 'orange-namek', 1.24, 1.12, 1.46, 1.68, (255, 158, 42), (146, 86, 212), '#ff9e2a', 'sparks'),
        ('Dragon God Piccolo', 'Infinite Light Grenade', 'obsidian-gold', 1.28, 1.14, 1.48, 1.70, (255, 218, 72), (255, 142, 36), '#ffda48', 'halo'),
        ('Demon King Piccolo', 'Abyssal Hellzone EX', 'hakai-dark', 1.30, 1.16, 1.50, 1.72, (198, 78, 255), (92, 255, 128), '#c64eff', 'lightning')),
    (29, 't82', 'android18_', 'Android 18', ['Android18_'], 'Infinite Combo',
        ('Overclocked 18', 'Infinite Accel Dance', 'neon-cyber', 1.38, 1.18, 1.38, 1.60, (88, 240, 255), (255, 108, 198), '#58f0ff', 'sparks'),
        ('Gold Shield 18', 'Hyper Sadistic Volley', 'golden-divine', 1.36, 1.16, 1.40, 1.62, (255, 224, 86), (112, 228, 255), '#ffe056', 'sparks'),
        ('Cyber Void 18', 'Quantum Energy Disc', 'hakai-dark', 1.40, 1.20, 1.44, 1.66, (212, 92, 255), (84, 242, 255), '#d45cff', 'lightning')),
    (30, 't86', 'bills_', 'Beerus', ['Bills_', 'Beerus_'], 'God of Destruction',
        ('Full Power Hakai', 'Sphere of True Destruction', 'hakai-dark', 1.36, 1.18, 1.52, 1.74, (214, 72, 255), (255, 192, 68), '#d648ff', 'lightning'),
        ('Black Void Beerus', 'Erasure Judgment Wave', 'black-obsidian', 1.38, 1.18, 1.54, 1.76, (186, 86, 255), (120, 134, 168), '#ba56ff', 'sparks'),
        ('Celestial Beerus', 'Cosmic Hakai Overlord', 'obsidian-gold', 1.40, 1.20, 1.56, 1.80, (255, 224, 82), (206, 86, 255), '#ffe052', 'halo')),
    (31, 't85', 'android17_', 'Android 17', ['Android17_'], 'Barrier Specialist',
        ('MVP Overdrive 17', 'Super Electric Barrier', 'plasma-teal', 1.38, 1.18, 1.42, 1.64, (88, 246, 226), (108, 198, 255), '#58f6e2', 'sparks'),
        ('Range Breaker 17', 'Hyper Endgame Volley', 'neon-cyber', 1.36, 1.18, 1.44, 1.66, (88, 240, 255), (255, 108, 198), '#58f0ff', 'lightning'),
        ('Shadow Android 17', 'Abyssal Force Prison', 'black-obsidian', 1.40, 1.20, 1.46, 1.68, (188, 92, 255), (84, 242, 224), '#bc5cff', 'sparks')),
    (32, 't88', 'cell_', 'Cell', ['Cell_'], 'Perfect Drain',
        ('Cell Max', 'Red Max Disaster Ray', 'cell-max', 1.24, 1.12, 1.50, 1.72, (242, 62, 52), (132, 228, 68), '#f23e34', 'lightning'),
        ('Golden Perfect Cell', 'Golden Solar Kamehameha', 'golden-divine', 1.32, 1.16, 1.48, 1.70, (255, 224, 72), (108, 242, 118), '#ffe048', 'sparks'),
        ('Black Bio Cell', 'Obsidian Supernova EX', 'black-obsidian', 1.34, 1.18, 1.52, 1.76, (204, 88, 255), (108, 242, 118), '#cc58ff', 'lightning')),
    (33, 't87', 'kidbuu_', 'Kid Buu', ['KidBuu_', 'Buu_'], 'Chaotic Warp',
        ('God Kid Buu', 'Divine Planet Burst', 'majin-god', 1.40, 1.20, 1.46, 1.68, (208, 182, 255), (112, 242, 255), '#d0b6ff', 'halo'),
        ('Black Majin Buu', 'Void Vanishing Ball', 'black-obsidian', 1.42, 1.20, 1.48, 1.70, (212, 72, 255), (255, 62, 82), '#d448ff', 'lightning'),
        ('Golden Chaos Buu', 'Pure Destruction Rain', 'obsidian-gold', 1.44, 1.22, 1.50, 1.74, (255, 222, 78), (222, 92, 255), '#ffde4e', 'sparks')),
    (34, 't80', 'vegetaegosuperior_', 'Vegeta Ultra Ego', ['VegetaEgo_', 'Vegeta_'], 'Damage Amplifier',
        ('Ego Vegeta Ultra', 'True Destroyer Finale', 'ue-purple', 1.34, 1.16, 1.48, 1.72, (216, 92, 255), (255, 218, 92), '#d85cff', 'lightning'),
        ('Hakai God Vegeta', 'Crown of Destruction', 'hakai-dark', 1.36, 1.18, 1.52, 1.76, (226, 72, 255), (255, 68, 86), '#e248ff', 'lightning'),
        ('Royal Sovereign Ego', 'Imperial Hakai Flash', 'obsidian-gold', 1.38, 1.18, 1.54, 1.78, (255, 224, 86), (206, 86, 255), '#ffe056', 'halo')),
    (35, 't89', 'freeza_', 'Frieza', ['Freeza_'], 'Emperor Zoner',
        ('Black Frieza', 'Obsidian Death Supernova', 'black-obsidian', 1.36, 1.18, 1.48, 1.70, (196, 92, 255), (130, 138, 176), '#c45cff', 'lightning'),
        ('Golden Frieza', 'Golden Emperor Beam', 'golden-divine', 1.32, 1.16, 1.44, 1.66, (255, 228, 88), (156, 102, 242), '#ffe458', 'sparks'),
        ('Platinum Frost God', 'Zero Nova Execution', 'silver-god', 1.38, 1.20, 1.52, 1.74, (238, 248, 255), (186, 92, 255), '#eef8ff', 'halo')),
    (36, 't90', 'gokublue_', 'Goku Blue', ['GokuBlue_', 'Goku_'], 'Balanced God',
        ('Blue Kaioken ×100', 'God Kamehameha ×100', 'kaioken-red', 1.38, 1.18, 1.46, 1.68, (255, 56, 52), (84, 224, 255), '#ff3834', 'lightning'),
        ('Blue Evolution Max', 'Cosmic Warp Dragon', 'cosmic-blue', 1.36, 1.18, 1.44, 1.66, (86, 214, 255), (255, 224, 92), '#56d6ff', 'sparks'),
        ('Omni Blue Ascended', 'Celestial Blue Finale', 'omni-ui', 1.42, 1.20, 1.52, 1.74, (242, 248, 255), (76, 226, 255), '#f2f8ff', 'halo')),
    (37, 't91', 'ginyu_', 'Ginyu', ['Ginyu_'], 'Squad Leader',
        ('Golden Ginyu Force', 'Hyper Milky Cannon', 'golden-divine', 1.30, 1.14, 1.40, 1.62, (255, 224, 78), (206, 86, 255), '#ffe04e', 'sparks'),
        ('Ultra Pose Ginyu', 'Body Change Overdrive', 'hakai-dark', 1.32, 1.16, 1.42, 1.64, (214, 86, 255), (255, 196, 82), '#d656ff', 'lightning'),
        ('Dark Captain Ginyu', 'Eclipse Squadron Blitz', 'black-obsidian', 1.34, 1.18, 1.44, 1.66, (192, 96, 255), (255, 62, 82), '#c060ff', 'sparks')),
    (38, 't93', 'majinbuu_', 'Majin Buu', ['MajinBuu_', 'Buu_'], 'Heavy Candy',
        ('God Good Buu', 'Sacred Chocolate Beam', 'angel-white', 1.26, 1.14, 1.42, 1.64, (238, 246, 255), (255, 168, 224), '#eef6ff', 'halo'),
        ('Evil Hyper Buu', 'Angry Explosion Max', 'majin-god', 1.28, 1.16, 1.46, 1.68, (208, 148, 255), (255, 72, 152), '#d094ff', 'lightning'),
        ('Inferno Candy Buu', 'Vaporize Storm EX', 'inferno-orange', 1.30, 1.16, 1.44, 1.66, (255, 128, 48), (255, 92, 182), '#ff8030', 'sparks')),
    (39, 't92', 'gohanultimate_', 'Ultimate Gohan', ['GohanUltimate_', 'Gohan_'], 'Mystic Rush',
        ('Mystic Beast Awakening', 'Hyper Burst Rush', 'beast-silver', 1.36, 1.18, 1.46, 1.68, (242, 104, 224), (226, 240, 255), '#f268e0', 'lightning'),
        ('Ultimate Kaioken', 'Mystic Kamehameha ×50', 'kaioken-red', 1.38, 1.18, 1.44, 1.66, (255, 58, 52), (255, 174, 62), '#ff3a34', 'sparks'),
        ('Elder God Gohan', 'Infinite Potential Nova', 'obsidian-gold', 1.40, 1.20, 1.50, 1.72, (255, 224, 86), (112, 228, 255), '#ffe056', 'halo')),
    (40, 't94', 'vegetabase_', 'Vegeta Base', ['VegetaBase_', 'Vegeta_'], 'Pride Tactician',
        ('Prince Ultra Ego', 'Hakai Big Bang Attack', 'ue-purple', 1.32, 1.16, 1.44, 1.66, (212, 86, 255), (255, 214, 86), '#d456ff', 'lightning'),
        ('Dark Royal Vegeta', 'Eclipse Galick Gun', 'black-obsidian', 1.34, 1.16, 1.46, 1.68, (196, 86, 255), (108, 120, 156), '#c456ff', 'sparks'),
        ('Cosmic Saiyan King', 'Starlight Final Flash', 'cosmic-blue', 1.38, 1.18, 1.50, 1.72, (86, 206, 255), (255, 222, 82), '#56ceff', 'halo')),
    (41, 't95', 'cooler_', 'Cooler', ['Cooler_'], 'Armored Tyrant',
        ('Golden Cooler', 'Golden Supernova Core', 'golden-divine', 1.28, 1.14, 1.46, 1.68, (255, 220, 76), (152, 102, 244), '#ffdc4c', 'sparks'),
        ('Black Metal Cooler', 'Void Big Gete Storm', 'black-obsidian', 1.32, 1.16, 1.48, 1.70, (196, 92, 255), (124, 232, 255), '#c45cff', 'lightning'),
        ('Infernal Fifth Form', 'Molten Death Chaser', 'inferno-orange', 1.30, 1.16, 1.50, 1.72, (255, 118, 42), (255, 216, 72), '#ff762a', 'sparks')),
    (42, 't96', 'krillin_', 'Krillin', ['Krillin_'], 'Destructo Ace',
        ('Kaioken ×50 Krillin', 'Hyper Destructo Barrage', 'kaioken-red', 1.34, 1.16, 1.40, 1.62, (255, 58, 52), (255, 174, 58), '#ff3a34', 'sparks'),
        ('No-Ego Zen Krillin', 'Cosmic Scatter Kamehameha', 'plasma-teal', 1.36, 1.18, 1.42, 1.64, (88, 246, 226), (255, 224, 86), '#58f6e2', 'halo'),
        ('Solar God Krillin', 'Supernova Disc Storm', 'golden-divine', 1.38, 1.20, 1.44, 1.66, (255, 224, 72), (108, 224, 255), '#ffe048', 'sparks')),
    (43, 't97', 'supertrunks_', 'Super Trunks', ['SuperTrunks_', 'Trunks_'], 'Heavy Striker',
        ('SSJ3 Buff Trunks', 'Omega Burning Breaker', 'ssj3-gold', 1.28, 1.14, 1.46, 1.68, (255, 224, 72), (96, 224, 255), '#ffe048', 'lightning'),
        ('Rage Spirit Trunks', 'Overdrive Finish Buster', 'rage-cyan', 1.34, 1.18, 1.48, 1.70, (84, 230, 255), (224, 52, 68), '#54e6ff', 'lightning'),
        ('Obsidian Knight Trunks', 'Dark Chrono Heat Dome', 'black-obsidian', 1.32, 1.16, 1.50, 1.72, (198, 92, 255), (84, 224, 255), '#c65cff', 'sparks')),
    (44, 't98', 'android21_', 'Android 21', ['Android21_'], 'Bio Scientist',
        ('Majin 21 Unleashed', 'Sweet Destruction Wave', 'majin-god', 1.36, 1.18, 1.44, 1.66, (255, 118, 206), (176, 112, 255), '#ff76ce', 'sparks'),
        ('Dark Lab Coat 21', 'Abyssal Photon Storm', 'hakai-dark', 1.38, 1.18, 1.46, 1.68, (206, 78, 255), (255, 76, 152), '#ce4eff', 'lightning'),
        ('Angel Lab 21', 'Pure Scientific Nova', 'angel-white', 1.40, 1.20, 1.48, 1.72, (238, 248, 255), (255, 146, 214), '#eef8ff', 'halo')),
    (45, 't99', 'gokugt_', 'Goku GT', ['GokuGT_', 'GokuSsj4_'], 'GT Prodigy',
        ('SSJ5 Goku GT', 'Universal Dragon Fist', 'silver-god', 1.36, 1.18, 1.46, 1.68, (242, 246, 255), (242, 146, 46), '#e8edf7', 'sparks'),
        ('Limit Breaker SSJ4', '100x Primal Kamehameha', 'ssj4-crimson', 1.38, 1.20, 1.48, 1.72, (255, 62, 52), (255, 206, 72), '#ff3e34', 'lightning'),
        ('Spirit Bomb Ascended', 'Infinite GT Supernova', 'omni-ui', 1.42, 1.22, 1.54, 1.78, (255, 246, 198), (96, 218, 255), '#fff6c6', 'halo')),
]

# Official multi-stop RGB palette ramps used identically by fan_sprites.py (real portrait PNGs)
# and pixel-fx.js (real in-game sprite sheets, t236 previews, and t267 Ultimate cutscenes!).
PALETTE_MODES = {
    'silver-god': {
        'label': 'Silver God', 'keep_skin': True,
        'dark': [14, 22, 42], 'mid': [186, 204, 232], 'lit': [242, 248, 255],
        'trim': [96, 186, 255], 'outline': [16, 24, 48], 'rim': [214, 242, 255],
    },
    'shadow-ui': {
        'label': 'Shadow UI', 'keep_skin': True,
        'dark': [12, 16, 36], 'mid': [124, 148, 204], 'lit': [214, 230, 255],
        'trim': [86, 138, 248], 'outline': [12, 16, 34], 'rim': [156, 216, 255],
    },
    'omni-ui': {
        'label': 'Omni UI', 'keep_skin': True,
        'dark': [24, 22, 48], 'mid': [224, 216, 186], 'lit': [255, 250, 228],
        'trim': [128, 228, 255], 'outline': [24, 18, 42], 'rim': [255, 244, 182],
    },
    'gogito-fusion': {
        'label': 'GOGITO Split', 'keep_skin': True,
        'dark': [14, 24, 56], 'mid': [52, 196, 248], 'lit': [188, 250, 255],
        'trim': [255, 214, 68], 'outline': [14, 20, 44], 'rim': [116, 246, 255],
        'split_right': {'mid': [244, 194, 48], 'lit': [255, 244, 168], 'rim': [255, 224, 92]},
    },
    'ue-purple': {
        'label': 'Ultra Ego', 'keep_skin': True,
        'dark': [30, 10, 48], 'mid': [152, 42, 224], 'lit': [236, 148, 255],
        'trim': [255, 214, 78], 'outline': [26, 8, 42], 'rim': [224, 118, 255],
    },
    'hakai-dark': {
        'label': 'Hakai', 'keep_skin': True,
        'dark': [22, 8, 36], 'mid': [118, 28, 178], 'lit': [218, 96, 255],
        'trim': [255, 104, 178], 'outline': [20, 6, 30], 'rim': [214, 92, 255],
    },
    'ssj4-crimson': {
        'label': 'SSJ4 Crimson', 'keep_skin': True,
        'dark': [36, 8, 12], 'mid': [184, 32, 38], 'lit': [255, 102, 82],
        'trim': [255, 204, 62], 'outline': [28, 6, 8], 'rim': [255, 92, 68],
    },
    'golden-divine': {
        'label': 'Golden', 'keep_skin': False,
        'dark': [62, 36, 6], 'mid': [212, 154, 24], 'lit': [255, 232, 108],
        'trim': [148, 92, 236], 'outline': [38, 20, 6], 'rim': [255, 236, 132],
    },
    'black-obsidian': {
        'label': 'Black Obsidian', 'keep_skin': True,
        'dark': [10, 10, 18], 'mid': [42, 42, 62], 'lit': [108, 110, 146],
        'trim': [192, 88, 255], 'outline': [12, 8, 22], 'rim': [204, 122, 255],
    },
    'rose-crimson': {
        'label': 'Rosé', 'keep_skin': True,
        'dark': [38, 10, 26], 'mid': [212, 48, 126], 'lit': [255, 148, 204],
        'trim': [224, 48, 86], 'outline': [28, 6, 18], 'rim': [255, 122, 188],
    },
    'masked-rose': {
        'label': 'Masked Rosé', 'keep_skin': True,
        'dark': [24, 8, 20], 'mid': [192, 36, 112], 'lit': [255, 102, 178],
        'trim': [255, 58, 82], 'outline': [24, 6, 16], 'rim': [255, 86, 162],
    },
    'beast-silver': {
        'label': 'Beast', 'keep_skin': True,
        'dark': [28, 18, 42], 'mid': [192, 204, 228], 'lit': [248, 250, 255],
        'trim': [242, 92, 218], 'outline': [22, 10, 32], 'rim': [246, 112, 228],
    },
    'kaioken-red': {
        'label': 'Kaioken', 'keep_skin': False,
        'dark': [46, 8, 10], 'mid': [212, 38, 34], 'lit': [255, 112, 72],
        'trim': [255, 176, 68], 'outline': [34, 6, 8], 'rim': [255, 84, 62],
    },
    'ssj3-gold': {
        'label': 'SSJ3 Gold', 'keep_skin': True,
        'dark': [56, 32, 6], 'mid': [224, 168, 22], 'lit': [255, 236, 102],
        'trim': [244, 68, 52], 'outline': [36, 18, 6], 'rim': [255, 226, 92],
    },
    'orange-namek': {
        'label': 'Orange', 'keep_skin': False,
        'dark': [56, 20, 6], 'mid': [218, 108, 18], 'lit': [255, 172, 56],
        'trim': [124, 66, 178], 'outline': [36, 14, 6], 'rim': [255, 206, 108],
    },
    'cell-max': {
        'label': 'Cell Max', 'keep_skin': False,
        'dark': [46, 8, 10], 'mid': [182, 34, 34], 'lit': [242, 86, 68],
        'trim': [122, 214, 58], 'outline': [28, 8, 10], 'rim': [255, 108, 88],
    },
    'void-crimson': {
        'label': 'Void Crimson', 'keep_skin': True,
        'dark': [24, 6, 14], 'mid': [148, 22, 56], 'lit': [246, 62, 106],
        'trim': [188, 68, 142], 'outline': [18, 6, 18], 'rim': [246, 62, 110],
    },
    'rage-cyan': {
        'label': 'Rage Cyan', 'keep_skin': True,
        'dark': [10, 24, 46], 'mid': [48, 168, 224], 'lit': [148, 238, 255],
        'trim': [232, 52, 68], 'outline': [10, 18, 32], 'rim': [118, 242, 255],
    },
    'majin-god': {
        'label': 'Majin God', 'keep_skin': False,
        'dark': [38, 24, 68], 'mid': [168, 138, 218], 'lit': [232, 214, 255],
        'trim': [108, 240, 255], 'outline': [22, 12, 38], 'rim': [172, 242, 255],
    },
    'angel-white': {
        'label': 'Angel', 'keep_skin': True,
        'dark': [26, 36, 58], 'mid': [198, 216, 238], 'lit': [248, 252, 255],
        'trim': [255, 224, 96], 'outline': [20, 28, 48], 'rim': [232, 246, 255],
    },
    'emerald-berserk': {
        'label': 'Berserk Emerald', 'keep_skin': True,
        'dark': [10, 36, 18], 'mid': [42, 186, 86], 'lit': [146, 255, 136],
        'trim': [224, 255, 86], 'outline': [10, 28, 14], 'rim': [118, 255, 148],
    },
    'neon-cyber': {
        'label': 'Cyber Neon', 'keep_skin': True,
        'dark': [14, 22, 44], 'mid': [52, 198, 238], 'lit': [156, 248, 255],
        'trim': [255, 96, 196], 'outline': [14, 18, 38], 'rim': [96, 244, 255],
    },
    'demon-slate': {
        'label': 'Demon Slate', 'keep_skin': False,
        'dark': [16, 18, 28], 'mid': [62, 78, 102], 'lit': [142, 174, 206],
        'trim': [218, 46, 52], 'outline': [14, 12, 22], 'rim': [162, 198, 232],
    },
    'cosmic-blue': {
        'label': 'Cosmic Blue', 'keep_skin': True,
        'dark': [12, 20, 52], 'mid': [48, 118, 232], 'lit': [128, 222, 255],
        'trim': [196, 118, 255], 'outline': [12, 18, 42], 'rim': [116, 228, 255],
    },
    'obsidian-gold': {
        'label': 'Obsidian Gold', 'keep_skin': True,
        'dark': [14, 12, 22], 'mid': [54, 48, 72], 'lit': [248, 206, 68],
        'trim': [255, 224, 92], 'outline': [22, 14, 10], 'rim': [255, 224, 96],
    },
    'blood-moon': {
        'label': 'Blood Moon', 'keep_skin': True,
        'dark': [34, 8, 14], 'mid': [182, 28, 38], 'lit': [255, 92, 78],
        'trim': [255, 192, 72], 'outline': [26, 6, 10], 'rim': [255, 76, 72],
    },
    'plasma-teal': {
        'label': 'Plasma Teal', 'keep_skin': True,
        'dark': [8, 32, 34], 'mid': [28, 184, 172], 'lit': [122, 255, 236],
        'trim': [182, 128, 255], 'outline': [8, 24, 28], 'rim': [98, 248, 228],
    },
    'inferno-orange': {
        'label': 'Inferno', 'keep_skin': True,
        'dark': [44, 14, 6], 'mid': [224, 88, 22], 'lit': [255, 188, 62],
        'trim': [255, 234, 96], 'outline': [32, 10, 6], 'rim': [255, 168, 52],
    },
}


# Exact base hair/head material family per fighterId (1..45) so pixel-fx.js and fan_sprites.py
# separate HAIR from GI/OUTFIT, SASH/BOOTS/TRIM, SKIN, and EYES without ever turning bald heads into hair.
BASE_HAIR_BY_ID = {
    1: 'silver',  # Goku Ultra Instinct
    2: 'blue',    # Gogeta Blue
    3: 'blue',    # Vegito Blue
    4: 'red',     # Gogeta SSJ4
    5: 'white',   # Moro 73
    6: 'gold',    # Gohan SSJ2
    7: 'black',   # Raditz
    8: 'bald',    # Tien
    9: 'green',   # Broly Z
    10: 'green',  # Kefla
    11: 'black',  # Vegeta (Saiyan Saga)
    12: 'bald',   # Hit
    13: 'black',  # Bardock
    14: 'gold',   # Bardock SSJ
    15: 'silver', # Gohan Beast
    16: 'black',  # Broly Ikari
    17: 'black',  # Goku Base
    18: 'gold',   # Goku SSJ
    19: 'pink',   # Goku Black Rosé
    20: 'gold',   # Future Trunks
    21: 'white',  # Fused Zamasu
    22: 'bald',   # Jiren
    23: 'white',  # Super Baby 2
    24: 'bald',   # Janemba
    25: 'bald',   # Nappa
    26: 'gold',   # Vegeta SSJ
    27: 'gold',   # Future Gohan
    28: 'bald',   # Piccolo
    29: 'gold',   # Android 18
    30: 'bald',   # Beerus
    31: 'black',  # Android 17
    32: 'bald',   # Cell
    33: 'bald',   # Kid Buu
    34: 'purple', # Vegeta Ultra Ego
    35: 'bald',   # Frieza
    36: 'blue',   # Goku Blue
    37: 'bald',   # Ginyu
    38: 'bald',   # Majin Buu
    39: 'black',  # Ultimate Gohan
    40: 'black',  # Vegeta Base
    41: 'bald',   # Cooler
    42: 'bald',   # Krillin
    43: 'gold',   # Super Trunks
    44: 'white',  # Android 21
    45: 'black',  # Goku GT
}

# Explicit 4-zone Hair / Gi / Trim ramps merged into every PALETTE_MODES entry so characters keep
# sharp visual separation between HAIR, GI/ARMOR, SASH/BOOTS/TRIM, SKIN, and sel-out linework.
HAIR_TRIM_OVERRIDES = {
    'silver-god': {
        'hair': [[88, 104, 134], [204, 218, 240], [252, 254, 255]],
        'gi': [[18, 28, 56], [52, 72, 118], [108, 136, 192]],
        'trim_ramp': [[18, 54, 118], [52, 166, 255], [166, 228, 255]],
        'hair_glow': [224, 244, 255],
    },
    'shadow-ui': {
        'hair': [[24, 34, 68], [126, 152, 208], [224, 238, 255]],
        'gi': [[14, 18, 36], [38, 46, 82], [86, 102, 152]],
        'trim_ramp': [[24, 38, 108], [86, 134, 248], [168, 204, 255]],
        'hair_glow': [148, 214, 255],
    },
    'omni-ui': {
        'hair': [[132, 126, 104], [238, 232, 204], [255, 253, 240]],
        'gi': [[28, 24, 54], [64, 58, 112], [122, 118, 182]],
        'trim_ramp': [[58, 138, 188], [128, 226, 255], [255, 248, 196]],
        'hair_glow': [255, 248, 206],
    },
    'gogito-fusion': {
        'hair': [[18, 92, 174], [68, 218, 255], [222, 252, 255]],
        'gi': [[16, 22, 54], [42, 66, 136], [96, 138, 214]],
        'trim_ramp': [[118, 72, 12], [250, 196, 44], [255, 244, 156]],
        'hair_glow': [116, 246, 255],
    },
    'ue-purple': {
        'hair': [[52, 12, 82], [176, 48, 240], [244, 162, 255]],
        'gi': [[18, 14, 28], [46, 40, 68], [104, 96, 142]],
        'trim_ramp': [[112, 74, 12], [246, 196, 56], [255, 238, 142]],
        'hair_glow': [228, 118, 255],
    },
    'hakai-dark': {
        'hair': [[46, 10, 74], [156, 36, 214], [236, 128, 255]],
        'gi': [[14, 8, 24], [36, 22, 56], [78, 52, 112]],
        'trim_ramp': [[108, 16, 62], [242, 82, 158], [255, 178, 218]],
        'hair_glow': [218, 88, 255],
    },
    'ssj4-crimson': {
        'hair': [[62, 6, 18], [208, 32, 56], [255, 112, 116]],
        'gi': [[18, 14, 24], [48, 36, 56], [98, 76, 112]],
        'trim_ramp': [[118, 68, 10], [248, 194, 48], [255, 238, 136]],
        'hair_glow': [255, 86, 72],
    },
    'golden-divine': {
        'hair': [[96, 58, 6], [234, 178, 24], [255, 244, 136]],
        'gi': [[56, 32, 6], [194, 136, 20], [252, 222, 92]],
        'trim_ramp': [[48, 16, 84], [136, 68, 224], [218, 168, 255]],
        'hair_glow': [255, 236, 118],
    },
    'black-obsidian': {
        'hair': [[38, 14, 68], [136, 48, 214], [224, 146, 255]],
        'gi': [[10, 10, 18], [34, 36, 52], [96, 102, 136]],
        'trim_ramp': [[68, 20, 108], [186, 82, 248], [238, 186, 255]],
        'hair_glow': [204, 108, 255],
    },
    'rose-crimson': {
        'hair': [[96, 18, 62], [236, 78, 162], [255, 182, 226]],
        'gi': [[14, 12, 22], [44, 40, 58], [94, 88, 118]],
        'trim_ramp': [[102, 14, 34], [224, 46, 78], [255, 142, 158]],
        'hair_glow': [255, 118, 188],
    },
    'masked-rose': {
        'hair': [[82, 12, 54], [218, 48, 138], [255, 148, 208]],
        'gi': [[12, 10, 18], [34, 28, 44], [76, 64, 92]],
        'trim_ramp': [[112, 16, 30], [248, 56, 82], [255, 162, 162]],
        'hair_glow': [255, 86, 158],
    },
    'beast-silver': {
        'hair': [[96, 102, 128], [216, 224, 244], [255, 255, 255]],
        'gi': [[30, 16, 58], [82, 46, 138], [146, 98, 214]],
        'trim_ramp': [[112, 14, 28], [228, 48, 72], [255, 136, 178]],
        'hair_glow': [246, 118, 228],
    },
    'kaioken-red': {
        'hair': [[72, 8, 14], [226, 42, 38], [255, 136, 92]],
        'gi': [[48, 10, 12], [186, 36, 32], [248, 104, 68]],
        'trim_ramp': [[118, 58, 12], [248, 166, 48], [255, 228, 124]],
        'hair_glow': [255, 92, 62],
    },
    'ssj3-gold': {
        'hair': [[136, 82, 6], [244, 194, 26], [255, 248, 148]],
        'gi': [[68, 20, 10], [198, 72, 20], [248, 132, 48]],
        'trim_ramp': [[18, 46, 112], [46, 118, 236], [142, 204, 255]],
        'hair_glow': [255, 232, 96],
    },
    'orange-namek': {
        'hair': [[112, 48, 8], [238, 128, 24], [255, 202, 86]],
        'gi': [[42, 14, 58], [116, 42, 142], [184, 92, 208]],
        'trim_ramp': [[116, 18, 28], [224, 58, 58], [255, 152, 118]],
        'hair_glow': [255, 186, 68],
    },
    'cell-max': {
        'hair': [[82, 10, 14], [204, 34, 34], [255, 104, 82]],
        'gi': [[42, 10, 12], [148, 28, 30], [218, 68, 58]],
        'trim_ramp': [[32, 82, 16], [122, 218, 56], [206, 255, 138]],
        'hair_glow': [255, 96, 76],
    },
    'void-crimson': {
        'hair': [[66, 8, 26], [222, 34, 78], [255, 122, 148]],
        'gi': [[18, 6, 14], [62, 16, 36], [126, 38, 68]],
        'trim_ramp': [[78, 18, 68], [192, 62, 152], [255, 148, 214]],
        'hair_glow': [255, 68, 116],
    },
    'rage-cyan': {
        'hair': [[14, 72, 134], [72, 208, 255], [222, 252, 255]],
        'gi': [[18, 26, 52], [52, 74, 126], [112, 144, 204]],
        'trim_ramp': [[112, 16, 30], [232, 52, 68], [255, 148, 142]],
        'hair_glow': [108, 242, 255],
    },
    'majin-god': {
        'hair': [[62, 42, 108], [186, 152, 238], [244, 232, 255]],
        'gi': [[34, 20, 62], [146, 112, 204], [216, 192, 248]],
        'trim_ramp': [[24, 92, 128], [96, 232, 255], [208, 250, 255]],
        'hair_glow': [186, 236, 255],
    },
    'angel-white': {
        'hair': [[102, 120, 148], [218, 232, 252], [255, 255, 255]],
        'gi': [[28, 42, 72], [86, 118, 168], [164, 196, 232]],
        'trim_ramp': [[124, 88, 18], [252, 216, 78], [255, 248, 178]],
        'hair_glow': [236, 248, 255],
    },
    'emerald-berserk': {
        'hair': [[18, 76, 24], [76, 232, 98], [208, 255, 152]],
        'gi': [[14, 28, 22], [40, 78, 56], [92, 146, 106]],
        'trim_ramp': [[112, 116, 18], [224, 248, 72], [255, 255, 178]],
        'hair_glow': [116, 255, 148],
    },
    'neon-cyber': {
        'hair': [[16, 86, 122], [68, 226, 255], [208, 252, 255]],
        'gi': [[14, 20, 42], [42, 62, 106], [94, 128, 182]],
        'trim_ramp': [[118, 22, 86], [255, 92, 198], [255, 192, 236]],
        'hair_glow': [98, 244, 255],
    },
    'demon-slate': {
        'hair': [[48, 62, 86], [136, 172, 208], [218, 236, 252]],
        'gi': [[16, 18, 28], [58, 74, 98], [132, 162, 192]],
        'trim_ramp': [[102, 14, 22], [222, 46, 54], [255, 138, 126]],
        'hair_glow': [162, 198, 236],
    },
    'cosmic-blue': {
        'hair': [[16, 56, 138], [62, 162, 255], [192, 242, 255]],
        'gi': [[12, 18, 48], [38, 62, 126], [88, 128, 204]],
        'trim_ramp': [[78, 32, 124], [192, 112, 255], [238, 196, 255]],
        'hair_glow': [116, 228, 255],
    },
    'obsidian-gold': {
        'hair': [[118, 82, 12], [248, 206, 62], [255, 248, 162]],
        'gi': [[14, 12, 22], [44, 40, 62], [96, 88, 126]],
        'trim_ramp': [[132, 88, 14], [252, 212, 68], [255, 246, 172]],
        'hair_glow': [255, 224, 96],
    },
    'blood-moon': {
        'hair': [[68, 8, 16], [214, 34, 46], [255, 118, 104]],
        'gi': [[24, 8, 12], [72, 22, 28], [138, 48, 52]],
        'trim_ramp': [[118, 68, 12], [252, 186, 58], [255, 236, 138]],
        'hair_glow': [255, 82, 72],
    },
    'plasma-teal': {
        'hair': [[12, 72, 76], [42, 214, 198], [186, 255, 244]],
        'gi': [[10, 26, 30], [28, 72, 76], [68, 138, 136]],
        'trim_ramp': [[68, 34, 116], [178, 122, 255], [232, 204, 255]],
        'hair_glow': [98, 248, 228],
    },
    'inferno-orange': {
        'hair': [[106, 28, 6], [244, 106, 22], [255, 216, 88]],
        'gi': [[42, 14, 6], [128, 42, 14], [212, 86, 28]],
        'trim_ramp': [[128, 92, 12], [255, 224, 72], [255, 250, 168]],
        'hair_glow': [255, 178, 58],
    },
}

for _pm_key, _pm_zones in HAIR_TRIM_OVERRIDES.items():
    if _pm_key in PALETTE_MODES:
        PALETTE_MODES[_pm_key]['hair'] = _pm_zones['hair']
        PALETTE_MODES[_pm_key]['gi'] = _pm_zones['gi']
        PALETTE_MODES[_pm_key]['trim_ramp'] = _pm_zones['trim_ramp']
        PALETTE_MODES[_pm_key]['hair_glow'] = _pm_zones['hair_glow']


def build_roster_dict() -> dict:
    fighters = []
    for fid, tname, prefix, label, cs_prefs, archetype, f1, f2, f3 in RAW_FIGHTERS:
        forms = []
        for idx, ft in enumerate((f1, f2, f3), start=1):
            fname, ult_name, pmode, spd, jmp, bdmg, umult, a1, a2, accent, fx = ft
            forms.append({
                'id': f'f{fid}-m{idx}',
                'fighterId': fid,
                'formIdx': idx,
                'name': fname,
                'ultName': ult_name,
                'paletteMode': pmode,
                'speed': spd,
                'jump': jmp,
                'beamDmg': bdmg,
                'ultMult': umult,
                'aura1': list(a1),
                'aura2': list(a2),
                'accent': accent,
                'fx': fx,
            })
        fighters.append({
            'fighterId': fid,
            'type': tname,
            'prefix': prefix,
            'label': label,
            'baseHair': BASE_HAIR_BY_ID.get(fid, 'black'),
            'cutscenePrefixes': cs_prefs,
            'archetype': archetype,
            'forms': forms,
        })
    return {
        'version': 30,
        'credit': 'Made and ported by ndx',
        'fighterCount': len(fighters),
        'formCount': sum(len(f['forms']) for f in fighters),
        'fighters': fighters,
        'palettes': PALETTE_MODES,
    }


def all_form_entries() -> list[tuple[dict, dict]]:
    data = build_roster_dict()
    out = []
    for fighter in data['fighters']:
        for form in fighter['forms']:
            out.append((fighter, form))
    return out
