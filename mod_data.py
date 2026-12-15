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
#   'silver-god', 'shadow-ui', 'omni-ui', 'gogito-fusion', 'mui-ego', 'ue-purple', 'hakai-dark',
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
        ('MUI Ego Gogeta', 'Hakai Silver Stardust', 'mui-ego', 1.44, 1.20, 1.50, 1.74, (234, 244, 255), (196, 68, 255), '#e29eff', 'lightning'),
        ('Omega Stardust', 'Infinite Fusion Cannon', 'cosmic-blue', 1.44, 1.20, 1.54, 1.78, (112, 232, 255), (168, 112, 255), '#7ce8ff', 'halo')),
    (3, 't57', 'vegettossjblue_', 'Vegito Blue', ['VegettoBlue_', 'Vegetto_'], 'Sword Fusion',
        ('Ultra Ego Vegito', 'Final Hakai Sword', 'ue-purple', 1.32, 1.14, 1.44, 1.64, (210, 88, 255), (255, 212, 88), '#c06bff', 'lightning'),
        ('GOGITO Potara', 'Final Kamehameha Max', 'gogito-fusion', 1.40, 1.18, 1.46, 1.66, (100, 240, 255), (255, 216, 76), '#6ef2ff', 'halo'),
        ('MUI Ego Vegito', 'Final Hakai Instinct Sword', 'mui-ego', 1.44, 1.20, 1.52, 1.76, (234, 244, 255), (196, 68, 255), '#e29eff', 'lightning')),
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
    'mui-ego': {
        'label': 'MUI Ego Split', 'keep_skin': True,
        'dark': [22, 14, 46], 'mid': [188, 206, 234], 'lit': [248, 252, 255],
        'trim': [255, 214, 68], 'outline': [20, 12, 38], 'rim': [218, 238, 255],
        'split_right': {'mid': [162, 42, 228], 'lit': [246, 154, 255], 'rim': [236, 128, 255], 'eye_glow': [232, 92, 255]},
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
        'label': 'Golden', 'keep_skin': True,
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
        'label': 'Kaioken', 'keep_skin': True,
        'dark': [46, 8, 10], 'mid': [212, 38, 34], 'lit': [255, 112, 72],
        'trim': [255, 176, 68], 'outline': [34, 6, 8], 'rim': [255, 84, 62],
    },
    'ssj3-gold': {
        'label': 'SSJ3 Gold', 'keep_skin': True,
        'dark': [56, 32, 6], 'mid': [224, 168, 22], 'lit': [255, 236, 102],
        'trim': [244, 68, 52], 'outline': [36, 18, 6], 'rim': [255, 226, 92],
    },
    'orange-namek': {
        'label': 'Orange', 'keep_skin': True,
        'dark': [56, 20, 6], 'mid': [218, 108, 18], 'lit': [255, 172, 56],
        'trim': [124, 66, 178], 'outline': [36, 14, 6], 'rim': [255, 206, 108],
    },
    'cell-max': {
        'label': 'Cell Max', 'keep_skin': True,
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
        'label': 'Majin God', 'keep_skin': True,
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
        'label': 'Demon Slate', 'keep_skin': True,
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
# sharp visual separation between HAIR, GI/ARMOR, SASH/BOOTS/TRIM, SKIN, EYES, and sel-out linework.
# Optional 4-stop cel ramps ([deep_shadow, mid_shadow, vibrant_base, peak_lit]) plus eye_glow and
# optional skin_tint ([r, g, b, blend]) produce razor-sharp Dragon Ball Z anime contrast matching
# the hand-crafted reference portraits in assets/mod-art/portraits/.
HAIR_TRIM_OVERRIDES = {
    'silver-god': {
        'hair': [[88, 102, 134], [156, 174, 206], [224, 236, 250], [255, 255, 255]],
        'gi': [[16, 28, 62], [38, 62, 118], [72, 108, 176], [136, 172, 228]],
        'trim_ramp': [[118, 42, 8], [218, 92, 16], [252, 146, 36], [255, 212, 126]],
        'hair_glow': [236, 248, 255],
        'eye_glow': [198, 236, 255],
    },
    'shadow-ui': {
        'hair': [[24, 34, 72], [86, 112, 168], [164, 194, 238], [238, 248, 255]],
        'gi': [[12, 18, 42], [28, 42, 88], [58, 86, 152], [116, 152, 222]],
        'trim_ramp': [[18, 52, 126], [42, 124, 236], [96, 192, 255], [198, 242, 255]],
        'hair_glow': [162, 224, 255],
        'eye_glow': [156, 226, 255],
    },
    'omni-ui': {
        'hair': [[108, 106, 98], [186, 182, 162], [242, 238, 214], [255, 255, 248]],
        'gi': [[24, 20, 56], [54, 48, 114], [98, 92, 178], [164, 158, 228]],
        'trim_ramp': [[32, 102, 158], [76, 186, 238], [162, 238, 255], [255, 250, 206]],
        'hair_glow': [255, 248, 208],
        'eye_glow': [255, 242, 156],
    },
    'gogito-fusion': {
        'hair': [[10, 74, 158], [28, 156, 232], [82, 226, 255], [228, 254, 255]],
        'gi': [[12, 20, 56], [26, 48, 114], [52, 86, 168], [108, 154, 228]],
        'trim_ramp': [[128, 76, 8], [218, 156, 18], [254, 214, 48], [255, 248, 168]],
        'hair_glow': [124, 248, 255],
        'eye_glow': [92, 244, 255],
        'split_right': {
            'mid': [246, 192, 34], 'lit': [255, 246, 162], 'rim': [255, 226, 96],
            'hair': [[124, 72, 6], [224, 158, 16], [255, 216, 52], [255, 250, 178]],
        },
    },
    'mui-ego': {
        'hair': [[58, 70, 98], [148, 166, 202], [220, 232, 248], [255, 255, 255]],
        'gi': [[12, 12, 34], [28, 26, 70], [58, 52, 122], [116, 108, 182]],
        'trim_ramp': [[124, 72, 8], [218, 156, 20], [254, 212, 52], [255, 248, 168]],
        'hair_glow': [232, 244, 255],
        'eye_glow': [224, 242, 255],
        'split_right': {
            'mid': [162, 42, 228], 'lit': [246, 154, 255], 'rim': [236, 128, 255],
            'eye_glow': [232, 92, 255],
            'hair': [[54, 12, 92], [144, 28, 208], [222, 68, 248], [255, 178, 255]],
        },
    },
    'ue-purple': {
        'hair': [[48, 10, 78], [134, 24, 196], [214, 58, 242], [255, 168, 255]],
        'gi': [[16, 14, 38], [36, 32, 78], [68, 62, 128], [126, 116, 184]],
        'trim_ramp': [[122, 72, 8], [216, 154, 20], [252, 208, 56], [255, 246, 164]],
        'hair_glow': [238, 122, 255],
        'eye_glow': [232, 92, 255],
    },
    'hakai-dark': {
        'hair': [[38, 8, 64], [116, 22, 176], [194, 52, 236], [248, 146, 255]],
        'gi': [[12, 8, 28], [28, 18, 58], [56, 36, 104], [108, 72, 158]],
        'trim_ramp': [[112, 14, 62], [202, 42, 124], [252, 96, 174], [255, 196, 228]],
        'hair_glow': [224, 92, 255],
        'eye_glow': [238, 86, 255],
    },
    'ssj4-crimson': {
        'hair': [[56, 6, 14], [156, 18, 32], [228, 42, 56], [255, 134, 122]],
        'gi': [[16, 12, 24], [42, 28, 54], [78, 56, 98], [134, 98, 148]],
        'trim_ramp': [[124, 72, 8], [218, 154, 22], [254, 208, 56], [255, 246, 164]],
        'hair_glow': [255, 92, 72],
        'eye_glow': [255, 212, 62],
    },
    'golden-divine': {
        'hair': [[88, 50, 4], [192, 126, 12], [246, 196, 38], [255, 248, 158]],
        'gi': [[62, 34, 4], [156, 98, 12], [228, 172, 32], [255, 234, 118]],
        'trim_ramp': [[42, 12, 84], [108, 38, 186], [166, 86, 242], [232, 188, 255]],
        'hair_glow': [255, 238, 124],
        'eye_glow': [255, 72, 86],
        'skin_tint': [255, 214, 78, 0.36],
        'keep_skin': True,
    },
    'black-obsidian': {
        'hair': [[34, 12, 62], [102, 26, 176], [176, 62, 238], [238, 166, 255]],
        'gi': [[10, 10, 18], [26, 28, 42], [62, 66, 94], [142, 148, 186]],
        'trim_ramp': [[122, 88, 26], [202, 158, 62], [244, 208, 118], [255, 242, 186]],
        'hair_glow': [208, 112, 255],
        'eye_glow': [236, 92, 188],
    },
    'rose-crimson': {
        'hair': [[88, 12, 56], [186, 34, 116], [248, 92, 178], [255, 204, 234]],
        'gi': [[12, 10, 22], [32, 28, 48], [66, 58, 88], [118, 108, 148]],
        'trim_ramp': [[98, 12, 32], [192, 32, 62], [244, 68, 98], [255, 166, 178]],
        'hair_glow': [255, 124, 198],
        'eye_glow': [255, 118, 196],
    },
    'masked-rose': {
        'hair': [[72, 10, 46], [168, 26, 108], [238, 68, 162], [255, 178, 222]],
        'gi': [[10, 8, 18], [28, 22, 40], [58, 48, 76], [106, 92, 128]],
        'trim_ramp': [[104, 12, 28], [206, 36, 62], [252, 76, 96], [255, 178, 178]],
        'hair_glow': [255, 92, 168],
        'eye_glow': [255, 62, 118],
    },
    'beast-silver': {
        'hair': [[92, 98, 124], [164, 174, 204], [226, 234, 248], [255, 255, 255]],
        'gi': [[26, 14, 54], [62, 34, 114], [108, 66, 176], [168, 126, 228]],
        'trim_ramp': [[104, 12, 26], [192, 30, 56], [242, 64, 96], [255, 162, 186]],
        'hair_glow': [252, 124, 232],
        'eye_glow': [255, 42, 58],
    },
    'kaioken-red': {
        'hair': [[66, 6, 12], [176, 20, 26], [242, 52, 44], [255, 152, 108]],
        'gi': [[54, 8, 12], [154, 22, 24], [224, 52, 38], [255, 126, 82]],
        'trim_ramp': [[118, 54, 8], [218, 124, 18], [254, 188, 52], [255, 242, 148]],
        'hair_glow': [255, 102, 68],
        'eye_glow': [255, 236, 112],
        'skin_tint': [255, 72, 56, 0.28],
        'keep_skin': True,
    },
    'ssj3-gold': {
        'hair': [[124, 72, 4], [216, 152, 12], [252, 212, 42], [255, 252, 168]],
        'gi': [[68, 18, 8], [168, 54, 14], [234, 102, 26], [255, 168, 72]],
        'trim_ramp': [[16, 40, 104], [38, 98, 212], [78, 158, 252], [176, 224, 255]],
        'hair_glow': [255, 238, 108],
        'eye_glow': [62, 228, 236],
    },
    'orange-namek': {
        'hair': [[112, 42, 6], [206, 98, 14], [250, 158, 34], [255, 224, 112]],
        'gi': [[38, 12, 54], [92, 30, 122], [148, 62, 182], [206, 128, 226]],
        'trim_ramp': [[112, 14, 24], [198, 38, 44], [244, 78, 72], [255, 174, 142]],
        'hair_glow': [255, 198, 78],
        'eye_glow': [255, 62, 48],
        'skin_tint': [255, 142, 28, 0.42],
        'keep_skin': True,
    },
    'cell-max': {
        'hair': [[76, 8, 12], [166, 22, 26], [228, 52, 48], [255, 128, 104]],
        'gi': [[38, 8, 10], [122, 20, 24], [188, 42, 38], [244, 96, 78]],
        'trim_ramp': [[28, 76, 14], [86, 178, 34], [146, 236, 68], [224, 255, 158]],
        'hair_glow': [255, 102, 82],
        'eye_glow': [255, 68, 48],
        'skin_tint': [232, 52, 46, 0.36],
        'keep_skin': True,
    },
    'void-crimson': {
        'hair': [[58, 6, 22], [168, 18, 56], [242, 48, 96], [255, 148, 172]],
        'gi': [[16, 6, 14], [48, 12, 30], [98, 26, 56], [156, 56, 92]],
        'trim_ramp': [[72, 14, 64], [152, 40, 126], [218, 82, 178], [255, 176, 226]],
        'hair_glow': [255, 74, 124],
        'eye_glow': [255, 72, 122],
    },
    'rage-cyan': {
        'hair': [[12, 62, 124], [36, 148, 222], [96, 224, 255], [228, 254, 255]],
        'gi': [[14, 22, 48], [36, 56, 108], [76, 108, 174], [138, 174, 226]],
        'trim_ramp': [[108, 14, 28], [198, 36, 56], [248, 72, 88], [255, 174, 168]],
        'hair_glow': [116, 246, 255],
        'eye_glow': [118, 248, 255],
    },
    'majin-god': {
        'hair': [[56, 36, 104], [138, 104, 206], [206, 176, 248], [248, 238, 255]],
        'gi': [[30, 16, 56], [96, 68, 162], [164, 128, 222], [228, 204, 252]],
        'trim_ramp': [[18, 78, 118], [56, 186, 232], [116, 242, 255], [218, 254, 255]],
        'hair_glow': [196, 238, 255],
        'eye_glow': [116, 246, 255],
        'skin_tint': [192, 146, 248, 0.34],
        'keep_skin': True,
    },
    'angel-white': {
        'hair': [[98, 114, 144], [174, 194, 226], [232, 242, 254], [255, 255, 255]],
        'gi': [[24, 36, 68], [62, 92, 146], [118, 154, 208], [194, 218, 246]],
        'trim_ramp': [[124, 84, 12], [218, 168, 32], [254, 226, 86], [255, 250, 188]],
        'hair_glow': [238, 248, 255],
        'eye_glow': [196, 234, 255],
    },
    'emerald-berserk': {
        'hair': [[14, 68, 20], [38, 182, 62], [112, 248, 108], [224, 255, 174]],
        'gi': [[12, 24, 20], [28, 62, 46], [62, 114, 82], [116, 174, 132]],
        'trim_ramp': [[108, 112, 12], [194, 218, 38], [238, 254, 96], [255, 255, 196]],
        'hair_glow': [124, 255, 156],
        'eye_glow': [164, 255, 108],
    },
    'neon-cyber': {
        'hair': [[12, 74, 114], [34, 168, 228], [98, 238, 255], [224, 254, 255]],
        'gi': [[12, 18, 38], [32, 48, 92], [68, 102, 162], [126, 164, 218]],
        'trim_ramp': [[112, 18, 82], [212, 52, 152], [255, 106, 206], [255, 208, 242]],
        'hair_glow': [108, 248, 255],
        'eye_glow': [255, 108, 214],
    },
    'demon-slate': {
        'hair': [[38, 52, 74], [96, 132, 168], [162, 198, 228], [232, 246, 255]],
        'gi': [[14, 16, 26], [42, 54, 78], [88, 114, 148], [162, 192, 218]],
        'trim_ramp': [[98, 12, 20], [188, 32, 42], [242, 68, 72], [255, 162, 146]],
        'hair_glow': [174, 212, 246],
        'eye_glow': [255, 68, 68],
        'skin_tint': [128, 164, 204, 0.30],
        'keep_skin': True,
    },
    'cosmic-blue': {
        'hair': [[14, 48, 128], [36, 116, 228], [88, 192, 255], [214, 248, 255]],
        'gi': [[10, 16, 46], [28, 48, 112], [62, 98, 178], [118, 162, 232]],
        'trim_ramp': [[72, 26, 118], [156, 72, 224], [212, 134, 255], [246, 212, 255]],
        'hair_glow': [122, 232, 255],
        'eye_glow': [124, 236, 255],
    },
    'obsidian-gold': {
        'hair': [[112, 74, 8], [218, 162, 24], [254, 222, 78], [255, 252, 184]],
        'gi': [[12, 10, 20], [34, 30, 52], [72, 66, 104], [128, 118, 166]],
        'trim_ramp': [[124, 78, 10], [218, 162, 26], [254, 222, 82], [255, 250, 186]],
        'hair_glow': [255, 228, 104],
        'eye_glow': [255, 224, 72],
    },
    'blood-moon': {
        'hair': [[62, 6, 12], [166, 20, 32], [238, 46, 56], [255, 138, 120]],
        'gi': [[20, 6, 10], [54, 16, 22], [108, 34, 42], [168, 68, 72]],
        'trim_ramp': [[118, 64, 8], [214, 142, 24], [254, 198, 64], [255, 244, 156]],
        'hair_glow': [255, 86, 76],
        'eye_glow': [255, 52, 52],
    },
    'plasma-teal': {
        'hair': [[10, 64, 68], [24, 168, 158], [76, 238, 222], [206, 255, 248]],
        'gi': [[8, 22, 26], [22, 58, 62], [48, 114, 112], [96, 178, 172]],
        'trim_ramp': [[62, 28, 108], [142, 78, 226], [198, 142, 255], [242, 218, 255]],
        'hair_glow': [108, 252, 234],
        'eye_glow': [108, 252, 236],
    },
    'inferno-orange': {
        'hair': [[98, 22, 4], [208, 76, 12], [254, 146, 36], [255, 234, 118]],
        'gi': [[36, 12, 6], [98, 30, 10], [176, 62, 18], [242, 122, 48]],
        'trim_ramp': [[124, 84, 8], [224, 174, 24], [255, 234, 82], [255, 252, 186]],
        'hair_glow': [255, 186, 64],
        'eye_glow': [255, 224, 72],
    },
}

for _pm_key, _pm_zones in HAIR_TRIM_OVERRIDES.items():
    if _pm_key in PALETTE_MODES:
        PALETTE_MODES[_pm_key]['hair'] = _pm_zones['hair']
        PALETTE_MODES[_pm_key]['gi'] = _pm_zones['gi']
        PALETTE_MODES[_pm_key]['trim_ramp'] = _pm_zones['trim_ramp']
        PALETTE_MODES[_pm_key]['hair_glow'] = _pm_zones['hair_glow']
        PALETTE_MODES[_pm_key]['eye_glow'] = _pm_zones['eye_glow']
        PALETTE_MODES[_pm_key]['keep_skin'] = True
        PALETTE_MODES[_pm_key].pop('skin_tint', None)
        if 'split_right' in _pm_zones:
            PALETTE_MODES[_pm_key]['split_right'] = _pm_zones['split_right']


# Extra modded skins specifically for Goku, Vegeta, Gogeta, and Vegito (occupy formIdx 4..6 & atlas slots 181+).
# Existing f{fid}-m{1,2,3} IDs and atlas slots 46..180 stay 100% unchanged for backward compatibility.
EXTRA_FORMS_BY_ID: dict[int, list[tuple]] = {
    1: [  # Goku Ultra Instinct
        ('SSJ5 Omni Goku', 'Infinite Primal Instinct', 'silver-god', 1.44, 1.22, 1.54, 1.78, (242, 248, 255), (255, 206, 78), '#eef6ff', 'lightning'),
        ('UI Hakai Goku', 'Erasure Dragon Fist', 'ue-purple', 1.42, 1.20, 1.52, 1.76, (210, 88, 255), (234, 244, 255), '#ce6eff', 'lightning'),
    ],
    2: [  # Gogeta Blue
        ('SSJ5 GOGITO', 'Primal Split Stardust', 'gogito-fusion', 1.46, 1.22, 1.58, 1.82, (112, 246, 255), (255, 224, 92), '#7cf6ff', 'halo'),
        ('GOGITO Rosé', 'Crimson Soul Breaker', 'rose-crimson', 1.44, 1.20, 1.54, 1.78, (255, 92, 168), (255, 212, 82), '#ff68b4', 'lightning'),
        ('Kaioken ×100 Gogeta', 'God Punisher ×100', 'kaioken-red', 1.46, 1.22, 1.56, 1.80, (255, 58, 52), (88, 232, 255), '#ff4640', 'lightning'),
    ],
    3: [  # Vegito Blue
        ('SSJ5 Vegito', 'Primal Spirit Excalibur', 'silver-god', 1.46, 1.22, 1.58, 1.82, (240, 248, 255), (255, 212, 82), '#eef8ff', 'halo'),
        ('Black Vegito Rosé', 'Time-Breaker Potara Blade', 'masked-rose', 1.44, 1.20, 1.54, 1.78, (255, 76, 152), (192, 72, 255), '#ff52a0', 'lightning'),
        ('Kaioken ×100 Vegito', 'Crimson Final Kamehameha', 'kaioken-red', 1.46, 1.22, 1.56, 1.80, (255, 56, 48), (255, 198, 72), '#ff423a', 'lightning'),
    ],
    4: [  # Gogeta SSJ4
        ('GOGITO SSJ4', '100x Split Big Bang', 'gogito-fusion', 1.44, 1.22, 1.56, 1.80, (100, 240, 255), (255, 214, 72), '#6ef2ff', 'halo'),
        ('MUI Ego SSJ4 Gogeta', 'Destroyer Silver Breaker', 'mui-ego', 1.46, 1.22, 1.58, 1.82, (236, 244, 255), (202, 72, 255), '#e49cff', 'lightning'),
    ],
    17: [  # Goku Base
        ('SSJ5 Base Goku', 'Silver Kaioken Dragon', 'silver-god', 1.42, 1.20, 1.52, 1.76, (240, 248, 255), (255, 206, 76), '#edf7ff', 'sparks'),
    ],
    18: [  # Goku SSJ
        ('MUI SSJ Goku', 'Awakened Silver Kamehameha', 'silver-god', 1.42, 1.20, 1.52, 1.76, (236, 246, 255), (108, 206, 255), '#e6f5ff', 'lightning'),
    ],
    19: [  # Goku Black Rosé
        ('GOGITO Black', 'Zero Mortal Split Scythe', 'mui-ego', 1.44, 1.20, 1.56, 1.80, (240, 246, 255), (222, 74, 198), '#f092e4', 'lightning'),
    ],
    26: [  # Vegeta SSJ
        ('SSJ5 Vegeta', 'Royal Silver Final Flash', 'silver-god', 1.42, 1.20, 1.54, 1.78, (238, 246, 255), (204, 92, 255), '#eaefff', 'lightning'),
    ],
    34: [  # Vegeta Ultra Ego
        ('MUI Ego Vegeta', 'Dual Royal God Flash', 'mui-ego', 1.44, 1.20, 1.58, 1.82, (236, 244, 255), (208, 76, 255), '#e4a2ff', 'lightning'),
    ],
    36: [  # Goku Blue
        ('GOGITO Blue Goku', 'Fusion God Kamehameha', 'gogito-fusion', 1.44, 1.20, 1.56, 1.80, (96, 242, 255), (255, 218, 78), '#6ef2ff', 'halo'),
    ],
    40: [  # Vegeta Base
        ('SSJ4 Limit Vegeta', 'Crimson Royal Final Shine', 'ssj4-crimson', 1.40, 1.18, 1.52, 1.76, (255, 62, 52), (255, 206, 72), '#ff463c', 'lightning'),
    ],
    45: [  # Goku GT
        ('Omni SSJ5 Goku GT', 'Celestial Primal Fist', 'omni-ui', 1.46, 1.22, 1.58, 1.82, (255, 248, 206), (112, 226, 255), '#fff5c8', 'halo'),
    ],
}


def build_roster_dict() -> dict:
    fighters = []
    for fid, tname, prefix, label, cs_prefs, archetype, f1, f2, f3 in RAW_FIGHTERS:
        all_specs = [f1, f2, f3, *EXTRA_FORMS_BY_ID.get(fid, [])]
        forms = []
        for idx, ft in enumerate(all_specs, start=1):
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
