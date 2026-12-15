/* Custom in-game movesets for all 15 modded fighters built strictly on Z Legends 3's
   REAL Construct 2 moves, animations, hitboxes, beams, ultimates, and controls.
   Zero fake attacks, zero canvas overlays, zero extra attack keybinds.

   Each modded fighter customizes:
     1) Per-move real animation frame data (cur_animation.speed per attack class & signature move)
     2) Per-move real t384 Platform physics (base speed/jump/gravity + air float, dash burst, beam brace)
     3) Per-move real projectile/beam globals (Kamehameha_Dano, Kamehameha_Empurrar, EsferaDeKiGigante_Dano)
        scaled by the active real Special/Ultimate/Signature move, UltimateDoJogador, & ContadorDeHits
     4) Real punch-clash cadence boost when DISPUTA_DE_SOCOS === 1
     5) Live signature move readout on the existing #zl-mod-badge pill and sidebar moveset card */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';

  const BEAM_RE = /(Kamehameha|GalickGun|FinalFlash|SpecialBeamCannon|DeathFlash|EraserCannon|BlackKamehameha|SuperMasenko|Makankosap|EnergyWave|HolyLightGrenade|DodonRay|TriBeam)/i;
  const SPHERE_RE = /(DeathBall|Supernova|Sphere|SpiritBomb|GiganticMeteor|Planetary|BeerusBall|BigBang|BlazingMagnetron)/i;
  const RUSH_RE = /(Dash|Strike|Drive|Rush|Chaser|Crasher|Flurry|GodSlicer|Punisher|Afterimage|Lariat|GrandCharge|DragonFlash|DragonFist|DragonFirst|SpiralHeel|OmegaFinishing|FierceGodKick|WarpKamehameha|AutonomousFist|MeteorSmash|SoulStrike|RisingVortex|Slash|Claw|Impact)/i;

  // Complete custom in-game movesets mapped 1:1 to real Construct 2 animation prefixes from mod-moves.json.
  const MOVESETS = {
    gogito: {
      title: 'Gogeta × Vegito',
      archetype: 'Dual-Fusion Rushdown',
      summary: 'Blends Gogeta Blue and Vegito Blue real moves with rapid chains, stronger beams, and explosive ultimates.',
      speed: 1.38, jump: 1.16, gravity: 0.96,
      airGravity: 0.84, dashSpeed: 1.16, beamBrace: 1.35,
      beamDmg: 1.36, beamPush: 1.34, sphereDmg: 1.32, ultimateMult: 1.16, clashSpeed: 1.24,
      comboScale: 0.032, comboCap: 0.45,
      animProfile: { light: 1.24, medium: 1.18, heavy: 1.12, dash: 1.24, special: 1.18, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special_BigBangKamehameha', label: 'Big Bang Kamehameha', type: 't56', dmg: 1.18, push: 1.22, speed: 1.14 },
        { key: 'P', match: 'Special_GodPunisher',       label: 'God Punisher',        type: 't56', dmg: 1.16, push: 1.12, speed: 1.18 },
        { key: 'P', match: 'Special_PunisherDrive',     label: 'Punisher Drive',      type: 't56', dmg: 1.10, push: 1.18, speed: 1.24 },
        { key: 'O', match: 'Ultimate_MeteorExplosion',  label: 'Meteor Explosion',    type: 't56', dmg: 1.24, push: 1.28, speed: 1.10 },
        { key: 'O', match: 'Ultimate_UltimateKamehameha', label: 'Ultimate Kamehameha', type: 't56', dmg: 1.26, push: 1.30, speed: 1.08 },
        { key: 'P', match: 'Special_SpiritExcalibur',   label: 'Spirit Excalibur',    type: 't57', dmg: 1.18, push: 1.14, speed: 1.20 },
        { key: 'P', match: 'Special_OmegaFinishingBlow', label: 'Omega Finishing Blow', type: 't57', dmg: 1.20, push: 1.20, speed: 1.16 },
        { key: 'O', match: 'UltimateAttack_FinalKamehameha', label: 'Final Kamehameha', type: 't57', dmg: 1.28, push: 1.32, speed: 1.08 }
      ]
    },
    lol: {
      title: 'Violet Vegito',
      archetype: 'Potara Blade Striker',
      summary: 'Crisper Vegito Blue sword and kick timing with sharper Spirit Excalibur pressure and stronger barrier setups.',
      speed: 1.08, jump: 1.04, gravity: 1.00,
      airGravity: 0.94, dashSpeed: 1.08, beamBrace: 1.15,
      beamDmg: 1.14, beamPush: 1.10, sphereDmg: 1.10, ultimateMult: 1.08, clashSpeed: 1.12,
      comboScale: 0.020, comboCap: 0.28,
      animProfile: { light: 1.12, medium: 1.08, heavy: 1.05, dash: 1.10, special: 1.10, ultimate: 1.04 },
      signatures: [
        { key: 'P', match: 'Special_SpiritExcalibur',   label: 'Spirit Excalibur',    type: 't57', dmg: 1.16, push: 1.10, speed: 1.14 },
        { key: 'P', match: 'Special_SpiralHeelShot',    label: 'Spiral Heel Shot',    type: 't57', dmg: 1.10, push: 1.12, speed: 1.14 },
        { key: 'P', match: 'Special_SplitFingerShot',   label: 'Split Finger Shot',   type: 't57', dmg: 1.12, push: 1.08, speed: 1.16 },
        { key: 'O', match: 'UltimateAttack_FinalKamehameha', label: 'Final Kamehameha', type: 't57', dmg: 1.18, push: 1.16, speed: 1.05 }
      ]
    },
    ndx: {
      title: 'Violet Gogeta',
      archetype: 'Metamoru Burst Fighter',
      summary: 'Tuned Gogeta Blue rushdown with brisker Vortex entries and heavier Big Bang Kamehameha pushback.',
      speed: 1.08, jump: 1.04, gravity: 0.98,
      airGravity: 0.92, dashSpeed: 1.10, beamBrace: 1.20,
      beamDmg: 1.12, beamPush: 1.18, sphereDmg: 1.14, ultimateMult: 1.08, clashSpeed: 1.12,
      comboScale: 0.020, comboCap: 0.28,
      animProfile: { light: 1.12, medium: 1.08, heavy: 1.06, dash: 1.12, special: 1.10, ultimate: 1.04 },
      signatures: [
        { key: 'P', match: 'Special_SoulStrike',        label: 'Soul Strike',         type: 't56', dmg: 1.10, push: 1.16, speed: 1.14 },
        { key: 'P', match: 'Special_RisingVortex',      label: 'Rising Vortex',       type: 't56', dmg: 1.12, push: 1.14, speed: 1.16 },
        { key: 'P', match: 'Special_BigBangKamehameha', label: 'Big Bang Kamehameha', type: 't56', dmg: 1.15, push: 1.20, speed: 1.10 },
        { key: 'O', match: 'Ultimate_MeteorExplosion',  label: 'Meteor Explosion',    type: 't56', dmg: 1.18, push: 1.20, speed: 1.05 }
      ]
    },
    'ue-vegito': {
      title: 'Destruction Vegito',
      archetype: 'Destruction Swordmaster',
      summary: 'Hit-driven Vegito Blue stance where long combos spike Spirit Excalibur and Final Kamehameha damage.',
      speed: 1.20, jump: 1.08, gravity: 1.02,
      airGravity: 0.92, dashSpeed: 1.14, beamBrace: 1.40,
      beamDmg: 1.28, beamPush: 1.22, sphereDmg: 1.30, ultimateMult: 1.18, clashSpeed: 1.18,
      comboScale: 0.036, comboCap: 0.52,
      animProfile: { light: 1.18, medium: 1.14, heavy: 1.12, dash: 1.16, special: 1.14, ultimate: 1.08 },
      signatures: [
        { key: 'P', match: 'Special_SpiritExcalibur',   label: 'Destruction Excalibur', type: 't57', dmg: 1.22, push: 1.18, speed: 1.16 },
        { key: 'P', match: 'Special_OmegaFinishingBlow', label: 'Omega Destroyer',     type: 't57', dmg: 1.24, push: 1.22, speed: 1.18 },
        { key: 'P', match: 'Special_Barrier',           label: 'Ego Counter Barrier',   type: 't57', dmg: 1.10, push: 1.25, speed: 1.12 },
        { key: 'O', match: 'UltimateAttack_FinalKamehameha', label: 'Final Ego Kamehameha', type: 't57', dmg: 1.28, push: 1.28, speed: 1.06 }
      ]
    },
    'ue-gogeta': {
      title: 'Destruction Gogeta',
      archetype: 'Destruction Impact Bruiser',
      summary: 'Aggressive Gogeta Blue bruiser with surging dash speed, heavy knockback, and faster God Punisher casts.',
      speed: 1.24, jump: 1.10, gravity: 0.98,
      airGravity: 0.88, dashSpeed: 1.18, beamBrace: 1.32,
      beamDmg: 1.26, beamPush: 1.32, sphereDmg: 1.28, ultimateMult: 1.18, clashSpeed: 1.20,
      comboScale: 0.032, comboCap: 0.45,
      animProfile: { light: 1.20, medium: 1.16, heavy: 1.14, dash: 1.20, special: 1.16, ultimate: 1.08 },
      signatures: [
        { key: 'P', match: 'Special_MultiplexAfterimage', label: 'Ego Afterimage',    type: 't56', dmg: 1.14, push: 1.16, speed: 1.22 },
        { key: 'P', match: 'Special_GodPunisher',       label: 'Destroyer Punisher',  type: 't56', dmg: 1.22, push: 1.20, speed: 1.18 },
        { key: 'P', match: 'Special_BigBangKamehameha', label: 'Big Bang Destruction', type: 't56', dmg: 1.24, push: 1.30, speed: 1.12 },
        { key: 'O', match: 'Ultimate_UltimateKamehameha', label: 'Destruction Kamehameha', type: 't56', dmg: 1.26, push: 1.32, speed: 1.06 }
      ]
    },
    'black-frieza': {
      title: 'Imperial Frieza',
      archetype: 'Imperial Burst Sniper',
      summary: 'Lethal Frieza beams and giant ki spheres with razor-fast Death Slash and devastating Death Ball finishers.',
      speed: 1.32, jump: 1.14, gravity: 0.95,
      airGravity: 0.86, dashSpeed: 1.18, beamBrace: 1.45,
      beamDmg: 1.42, beamPush: 1.28, sphereDmg: 1.48, ultimateMult: 1.22, clashSpeed: 1.16,
      comboScale: 0.028, comboCap: 0.40,
      animProfile: { light: 1.20, medium: 1.16, heavy: 1.14, dash: 1.22, special: 1.22, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special_DeathSlash',        label: 'Black Death Slash',   type: 't89', dmg: 1.20, push: 1.18, speed: 1.24 },
        { key: 'P', match: 'Special_DeathSaucer',       label: 'Imperial Death Saucer', type: 't89', dmg: 1.22, push: 1.16, speed: 1.20 },
        { key: 'P', match: 'Special_NovaStrike',        label: 'Obsidian Nova Strike', type: 't89', dmg: 1.18, push: 1.28, speed: 1.26 },
        { key: 'O', match: 'Ultimate_DeathBall',        label: 'Black Death Ball',    type: 't89', dmg: 1.30, push: 1.30, speed: 1.08 }
      ]
    },
    'golden-cooler': {
      title: 'Supernova Cooler',
      archetype: 'Heavy Armor Juggernaut',
      summary: 'Crushing diving heavies and massive Atomic Supernova sphere damage built around Cooler’s real finishers.',
      speed: 1.16, jump: 1.06, gravity: 1.05,
      airGravity: 1.12, dashSpeed: 1.14, beamBrace: 1.50,
      beamDmg: 1.34, beamPush: 1.38, sphereDmg: 1.52, ultimateMult: 1.22, clashSpeed: 1.14,
      comboScale: 0.022, comboCap: 0.32,
      animProfile: { light: 1.12, medium: 1.10, heavy: 0.98, dash: 1.16, special: 1.12, ultimate: 1.05 },
      signatures: [
        { key: 'L', match: 'Attack_Heavy_Agachado_GenocidalUppercut', label: 'Genocidal Uppercut', type: 't95', dmg: 1.16, push: 1.26, speed: 1.08 },
        { key: 'P', match: 'Special_DeathChaser',       label: 'Golden Death Chaser', type: 't95', dmg: 1.16, push: 1.24, speed: 1.22 },
        { key: 'P', match: 'Special_DeathCrasher',      label: 'Supernova Crasher',   type: 't95', dmg: 1.20, push: 1.30, speed: 1.16 },
        { key: 'O', match: 'Ultimate_AtomicSupernova',  label: 'Golden Atomic Supernova', type: 't95', dmg: 1.32, push: 1.34, speed: 1.06 }
      ]
    },
    'shadow-ui-goku': {
      title: 'Shadow UI',
      archetype: 'Autonomous Air Counter',
      summary: 'Lowest-gravity aerial combos in the roster with lightning-fast Autonomous Fist and Godly Display strings.',
      speed: 1.36, jump: 1.18, gravity: 0.90,
      airGravity: 0.78, dashSpeed: 1.20, beamBrace: 1.18,
      beamDmg: 1.20, beamPush: 1.14, sphereDmg: 1.16, ultimateMult: 1.14, clashSpeed: 1.26,
      comboScale: 0.030, comboCap: 0.42,
      animProfile: { light: 1.26, medium: 1.22, heavy: 1.18, dash: 1.26, special: 1.22, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special_AutonomousFist',    label: 'Shadow Autonomous Fist', type: 't55', dmg: 1.16, push: 1.14, speed: 1.28 },
        { key: 'P', match: 'Special_GodlyDisplay',      label: 'Godly Display',       type: 't55', dmg: 1.20, push: 1.20, speed: 1.22 },
        { key: 'P', match: 'Special_UnrestrainedWill',  label: 'Unrestrained Will',   type: 't55', dmg: 1.14, push: 1.16, speed: 1.24 },
        { key: 'O', match: 'UltimateAttack2',           label: 'Silver Shadow Surge', type: 't55', dmg: 1.24, push: 1.22, speed: 1.10 }
      ]
    },
    'ssj5-goku': {
      title: 'SSJ5 Primal',
      archetype: 'Primal Dragon Striker',
      summary: 'High-impact GT/SSJ4 moveset amplifying Dragon Flurry Fist rushes and Dragon Fist Explosion finishers.',
      speed: 1.24, jump: 1.14, gravity: 0.96,
      airGravity: 0.88, dashSpeed: 1.16, beamBrace: 1.30,
      beamDmg: 1.30, beamPush: 1.26, sphereDmg: 1.34, ultimateMult: 1.20, clashSpeed: 1.20,
      comboScale: 0.026, comboCap: 0.38,
      animProfile: { light: 1.18, medium: 1.14, heavy: 1.10, dash: 1.18, special: 1.14, ultimate: 1.08 },
      signatures: [
        { key: 'P', match: 'Special_DragonFlurryFist',  label: 'Primal Dragon Flurry', type: 't99', dmg: 1.16, push: 1.18, speed: 1.22 },
        { key: 'P', match: 'Special_DragonFlashFist',   label: 'Dragon Flash Fist',   type: 't99', dmg: 1.18, push: 1.20, speed: 1.22 },
        { key: 'P', match: 'Special_Kamehameha',        label: '×10 Primal Kamehameha', type: 't99', dmg: 1.22, push: 1.24, speed: 1.12 },
        { key: 'O', match: 'Ultimate_DragonFistExplosion', label: 'SSJ5 Dragon Fist', type: 't99', dmg: 1.30, push: 1.32, speed: 1.08 }
      ]
    },
    'broly-ssj4-berserk': {
      title: 'Berserk Broly',
      archetype: 'Berserk Knockback Titan',
      summary: 'Massive knockback and the highest combo scaling per hit—slow heavy swings that erase opponents on contact.',
      speed: 1.14, jump: 1.08, gravity: 1.08,
      airGravity: 1.06, dashSpeed: 1.18, beamBrace: 1.60,
      beamDmg: 1.34, beamPush: 1.60, sphereDmg: 1.40, ultimateMult: 1.24, clashSpeed: 1.12,
      comboScale: 0.042, comboCap: 0.58,
      animProfile: { light: 1.08, medium: 1.04, heavy: 0.96, dash: 1.14, special: 1.08, ultimate: 1.04 },
      signatures: [
        { key: 'P', match: 'Special_GiganticStrike',    label: 'Gigantic Strike',     type: 't69', dmg: 1.18, push: 1.35, speed: 1.14 },
        { key: 'P', match: 'Special_EraserCannon',      label: 'Berserk Eraser Cannon', type: 't69', dmg: 1.26, push: 1.40, speed: 1.10 },
        { key: 'P', match: 'Special_LariatExpress',     label: 'Lariat Express',      type: 't69', dmg: 1.18, push: 1.36, speed: 1.18 },
        { key: 'O', match: 'Ultimate_GiganticMeteor',   label: 'Gigantic Meteor',     type: 't69', dmg: 1.30, push: 1.42, speed: 1.06 }
      ]
    },
    'xeno-goku-black': {
      title: 'Xeno Rosé',
      archetype: 'Divine Scythe Executioner',
      summary: 'Fluid Rosé slash speed pairing Black Kamehameha sniping with God Slicer Dance combo carry.',
      speed: 1.28, jump: 1.12, gravity: 0.94,
      airGravity: 0.86, dashSpeed: 1.16, beamBrace: 1.28,
      beamDmg: 1.28, beamPush: 1.20, sphereDmg: 1.26, ultimateMult: 1.18, clashSpeed: 1.18,
      comboScale: 0.030, comboCap: 0.40,
      animProfile: { light: 1.20, medium: 1.16, heavy: 1.12, dash: 1.20, special: 1.18, ultimate: 1.08 },
      signatures: [
        { key: 'P', match: 'Special_GodSlicerDance',    label: 'God Slicer Dance',    type: 't73', dmg: 1.18, push: 1.16, speed: 1.22 },
        { key: 'P', match: 'Special_BlackKamehameha',   label: 'Xeno Black Kamehameha', type: 't73', dmg: 1.24, push: 1.22, speed: 1.14 },
        { key: 'P', match: 'Special_HolyLightGrenade',  label: 'Holy Light Grenade',  type: 't73', dmg: 1.20, push: 1.18, speed: 1.16 },
        { key: 'O', match: 'Ultimate_TheWorkOfAGod',    label: 'The Work of a God',   type: 't73', dmg: 1.28, push: 1.24, speed: 1.08 }
      ]
    },
    'gohan-beast-max': {
      title: 'Beast Max',
      archetype: 'Beast Precision Finisher',
      summary: 'Sharpest single-beam damage multiplier built around Gohan Beast’s Special Beam Cannon and HitKill finisher.',
      speed: 1.25, jump: 1.14, gravity: 0.96,
      airGravity: 0.88, dashSpeed: 1.16, beamBrace: 1.48,
      beamDmg: 1.48, beamPush: 1.32, sphereDmg: 1.32, ultimateMult: 1.26, clashSpeed: 1.18,
      comboScale: 0.028, comboCap: 0.38,
      animProfile: { light: 1.18, medium: 1.14, heavy: 1.12, dash: 1.18, special: 1.18, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special_Aereo',             label: 'Beast Air Special',   type: 't68', dmg: 1.16, push: 1.18, speed: 1.20 },
        { key: 'P', match: 'Special_Agachado',          label: 'Beast Low Break',     type: 't68', dmg: 1.18, push: 1.20, speed: 1.20 },
        { key: 'O', match: 'UltimateAttack_SpecialBeamCannon', label: 'Beast Special Beam Cannon', type: 't68', dmg: 1.34, push: 1.30, speed: 1.08 },
        { key: 'O', match: 'UltimateAttack_HitKill',    label: 'Beast Max HitKill',   type: 't68', dmg: 1.36, push: 1.34, speed: 1.08 }
      ]
    },
    'kaioken-100': {
      title: 'Kaioken ×100',
      archetype: 'Kaioken Hyper-Rushdown',
      summary: 'Fastest ground speed, jump arcs, and animation cadence across the roster with blistering Warp Kamehameha bursts.',
      speed: 1.42, jump: 1.18, gravity: 0.92,
      airGravity: 0.82, dashSpeed: 1.24, beamBrace: 1.22,
      beamDmg: 1.34, beamPush: 1.26, sphereDmg: 1.28, ultimateMult: 1.18, clashSpeed: 1.30,
      comboScale: 0.036, comboCap: 0.50,
      animProfile: { light: 1.30, medium: 1.24, heavy: 1.18, dash: 1.30, special: 1.24, ultimate: 1.14 },
      signatures: [
        { key: 'P', match: 'Special_FlurryKick',        label: 'Kaioken Flurry Kick', type: 't72', dmg: 1.14, push: 1.16, speed: 1.30 },
        { key: 'P', match: 'Special_WarpKamehameha',    label: 'Warp Kamehameha ×100', type: 't72', dmg: 1.24, push: 1.24, speed: 1.24 },
        { key: 'P', match: 'Special_SuperKamehameha',   label: 'Super Kamehameha ×100', type: 't72', dmg: 1.26, push: 1.26, speed: 1.18 },
        { key: 'O', match: 'Ultimate_DragonFirst',      label: 'Kaioken Dragon Fist', type: 't72', dmg: 1.26, push: 1.28, speed: 1.12 }
      ]
    },
    'void-jiren': {
      title: 'Void Jiren',
      archetype: 'Immovable Counter Tank',
      summary: 'Heavy grounded stability with devastating Counter Impact punishment, Shock Tornado pushback, and Blazing Magnetron.',
      speed: 1.18, jump: 1.06, gravity: 1.06,
      airGravity: 1.04, dashSpeed: 1.12, beamBrace: 1.65,
      beamDmg: 1.36, beamPush: 1.48, sphereDmg: 1.42, ultimateMult: 1.24, clashSpeed: 1.16,
      comboScale: 0.026, comboCap: 0.36,
      animProfile: { light: 1.14, medium: 1.12, heavy: 1.06, dash: 1.14, special: 1.14, ultimate: 1.06 },
      signatures: [
        { key: 'P', match: 'Special_CounterImpact',     label: 'Void Counter Impact', type: 't76', dmg: 1.26, push: 1.36, speed: 1.18 },
        { key: 'P', match: 'Special_ShockTornado',      label: 'Void Shock Tornado',  type: 't76', dmg: 1.22, push: 1.38, speed: 1.16 },
        { key: 'P', match: 'Special_InfinityRush',      label: 'Infinity Rush',       type: 't76', dmg: 1.16, push: 1.26, speed: 1.20 },
        { key: 'O', match: 'Ultimate_BlazingMagnetron', label: 'Void Magnetron',      type: 't76', dmg: 1.32, push: 1.40, speed: 1.06 }
      ]
    },
    'shadow-trunks': {
      title: 'Shadow Trunks',
      archetype: 'Hope Blade All-Rounder',
      summary: 'Balanced fast swordplay with powered-up Galick Gun, Final Flash, Mafuba traps, and Sword of Hope finisher.',
      speed: 1.30, jump: 1.14, gravity: 0.95,
      airGravity: 0.88, dashSpeed: 1.16, beamBrace: 1.32,
      beamDmg: 1.26, beamPush: 1.24, sphereDmg: 1.24, ultimateMult: 1.20, clashSpeed: 1.20,
      comboScale: 0.028, comboCap: 0.38,
      animProfile: { light: 1.20, medium: 1.16, heavy: 1.14, dash: 1.20, special: 1.18, ultimate: 1.08 },
      signatures: [
        { key: 'P', match: 'Special_GalickGun',         label: 'Shadow Galick Gun',   type: 't74', dmg: 1.18, push: 1.20, speed: 1.18 },
        { key: 'P', match: 'Special_FinalFlash',        label: 'Shadow Final Flash',  type: 't74', dmg: 1.22, push: 1.24, speed: 1.16 },
        { key: 'P', match: 'Special_FatherSonGalickGun', label: 'Father-Son Galick Gun', type: 't74', dmg: 1.26, push: 1.28, speed: 1.12 },
        { key: 'O', match: 'Ultimate_SwordOfHope',      label: 'Shadow Sword of Hope', type: 't74', dmg: 1.30, push: 1.30, speed: 1.08 }
      ]
    },
    'golden-frieza': {
      title: 'Golden Frieza',
      archetype: 'Imperial Beam Tyrant',
      summary: 'Relentless golden barrage with enhanced Death Beam/Saucer pressure, fast dash cancels, and Emperor Death Ball.',
      speed: 1.26, jump: 1.12, gravity: 0.94,
      airGravity: 0.88, dashSpeed: 1.18, beamBrace: 1.30,
      beamDmg: 1.32, beamPush: 1.26, sphereDmg: 1.34, ultimateMult: 1.24, clashSpeed: 1.18,
      comboScale: 0.030, comboCap: 0.40,
      animProfile: { light: 1.20, medium: 1.16, heavy: 1.12, dash: 1.22, special: 1.20, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special_DeathSlash',   label: 'Golden Death Slash',  type: 't89', dmg: 1.20, push: 1.18, speed: 1.22 },
        { key: 'P', match: 'Special_DeathSaucer',  label: 'Emperor Death Saucer', type: 't89', dmg: 1.24, push: 1.22, speed: 1.18 },
        { key: 'P', match: 'Special_NovaStrike',   label: 'Golden Nova Strike',  type: 't89', dmg: 1.24, push: 1.28, speed: 1.20 },
        { key: 'O', match: 'Ultimate_DeathBall',   label: 'Golden Supernova',    type: 't89', dmg: 1.36, push: 1.34, speed: 1.08 }
      ]
    },
    'ego-vegeta-ultra': {
      title: 'Ego Vegeta Ultra',
      archetype: 'Hakai Berserk Tank',
      summary: 'Hits grow heavier every combo step — devastating close brawling and Destruction Galick finishers.',
      speed: 1.24, jump: 1.10, gravity: 1.02,
      airGravity: 0.94, dashSpeed: 1.14, beamBrace: 1.40,
      beamDmg: 1.34, beamPush: 1.34, sphereDmg: 1.30, ultimateMult: 1.28, clashSpeed: 1.26,
      comboScale: 0.038, comboCap: 0.50,
      animProfile: { light: 1.16, medium: 1.18, heavy: 1.22, dash: 1.14, special: 1.16, ultimate: 1.08 },
      signatures: [
        { key: 'P', match: 'Special',  label: 'Hakai Barrage',      type: 't80', dmg: 1.26, push: 1.28, speed: 1.16 },
        { key: 'O', match: 'Ultimate', label: 'Ego Final Flash',    type: 't80', dmg: 1.36, push: 1.38, speed: 1.08 }
      ]
    },
    'orange-piccolo': {
      title: 'Orange Piccolo',
      archetype: 'Namekian Heavy Bruiser',
      summary: 'Massive knockback armor stance with crushing heavy punches, steady air control, and giant beam payoffs.',
      speed: 1.14, jump: 1.08, gravity: 1.06,
      airGravity: 0.96, dashSpeed: 1.10, beamBrace: 1.48,
      beamDmg: 1.30, beamPush: 1.42, sphereDmg: 1.28, ultimateMult: 1.26, clashSpeed: 1.24,
      comboScale: 0.032, comboCap: 0.42,
      animProfile: { light: 1.10, medium: 1.14, heavy: 1.20, dash: 1.10, special: 1.14, ultimate: 1.06 },
      signatures: [
        { key: 'P', match: 'Special',  label: 'Orange Special Beam', type: 't84', dmg: 1.28, push: 1.34, speed: 1.14 },
        { key: 'O', match: 'Ultimate', label: 'Giant Orange Finisher', type: 't84', dmg: 1.34, push: 1.44, speed: 1.06 }
      ]
    },
    'cell-max': {
      title: 'Cell Max',
      archetype: 'Bio-Colossus Juggernaut',
      summary: 'Explosive area pressure, crushing heavy slams, and apocalyptic crimson-green energy ultimates.',
      speed: 1.12, jump: 1.06, gravity: 1.10,
      airGravity: 0.98, dashSpeed: 1.10, beamBrace: 1.50,
      beamDmg: 1.38, beamPush: 1.46, sphereDmg: 1.42, ultimateMult: 1.32, clashSpeed: 1.26,
      comboScale: 0.036, comboCap: 0.48,
      animProfile: { light: 1.08, medium: 1.12, heavy: 1.22, dash: 1.08, special: 1.14, ultimate: 1.06 },
      signatures: [
        { key: 'P', match: 'Special',  label: 'Max Disaster Beam',  type: 't88', dmg: 1.30, push: 1.38, speed: 1.12 },
        { key: 'O', match: 'Ultimate', label: 'Cell Max Supernova', type: 't88', dmg: 1.42, push: 1.48, speed: 1.06 }
      ]
    },
    'masked-goku-black': {
      title: 'Masked Goku Black',
      archetype: 'Time-Breaker Executioner',
      summary: 'Hyper-aggressive scythe slash speed with amplified dark Rosé beams and punishing vanish combos.',
      speed: 1.30, jump: 1.14, gravity: 0.93,
      airGravity: 0.86, dashSpeed: 1.22, beamBrace: 1.30,
      beamDmg: 1.30, beamPush: 1.24, sphereDmg: 1.28, ultimateMult: 1.26, clashSpeed: 1.22,
      comboScale: 0.034, comboCap: 0.44,
      animProfile: { light: 1.24, medium: 1.20, heavy: 1.16, dash: 1.24, special: 1.20, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special_GodSlicer',          label: 'Crimson God Slicer', type: 't73', dmg: 1.24, push: 1.22, speed: 1.24 },
        { key: 'P', match: 'Special_BlackKamehameha',    label: 'Masked Rosé Beam',   type: 't73', dmg: 1.28, push: 1.26, speed: 1.18 },
        { key: 'O', match: 'Ultimate_TheWorkOfAGod',     label: 'Time-Breaker Scythe', type: 't73', dmg: 1.36, push: 1.34, speed: 1.10 }
      ]
    },
    'true-mui-goku': {
      title: 'True MUI Goku',
      archetype: 'Perfected Air Counter',
      summary: 'Fastest movement & aerial float in the roster — razor-clean counter strings and diamond starlight ultimates.',
      speed: 1.38, jump: 1.18, gravity: 0.88,
      airGravity: 0.80, dashSpeed: 1.26, beamBrace: 1.26,
      beamDmg: 1.28, beamPush: 1.24, sphereDmg: 1.24, ultimateMult: 1.26, clashSpeed: 1.26,
      comboScale: 0.032, comboCap: 0.44,
      animProfile: { light: 1.26, medium: 1.22, heavy: 1.18, dash: 1.26, special: 1.22, ultimate: 1.12 },
      signatures: [
        { key: 'P', match: 'Special_GodlyDisplay',     label: 'True Godly Display',  type: 't55', dmg: 1.26, push: 1.26, speed: 1.24 },
        { key: 'P', match: 'Special_UnrestrainedWill', label: 'Starlight Counter',   type: 't55', dmg: 1.22, push: 1.20, speed: 1.26 },
        { key: 'O', match: 'UltimateAttack2',          label: 'Avatar Finish',       type: 't55', dmg: 1.36, push: 1.34, speed: 1.12 }
      ]
    },
    'ssj3-bardock': {
      title: 'SSJ3 Bardock',
      archetype: 'Rebel Rush Striker',
      summary: 'Relentless Saiyan rushdown built for clash wins, fast dash pressure, and explosive Riot Javelin finishers.',
      speed: 1.24, jump: 1.12, gravity: 0.98,
      airGravity: 0.90, dashSpeed: 1.20, beamBrace: 1.32,
      beamDmg: 1.26, beamPush: 1.28, sphereDmg: 1.26, ultimateMult: 1.24, clashSpeed: 1.24,
      comboScale: 0.032, comboCap: 0.42,
      animProfile: { light: 1.20, medium: 1.18, heavy: 1.18, dash: 1.22, special: 1.18, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special',  label: 'SSJ3 Riot Javelin',  type: 't65', dmg: 1.24, push: 1.26, speed: 1.20 },
        { key: 'O', match: 'Ultimate', label: 'Rebel Final Spirit', type: 't65', dmg: 1.34, push: 1.36, speed: 1.08 }
      ]
    },
    'janemba-black': {
      title: 'Black Janemba',
      archetype: 'Dimensional Blade Assassin',
      summary: 'Tricky floaty teleport rushdown with amplified dimensional sword slashes and hellfire spheres.',
      speed: 1.26, jump: 1.16, gravity: 0.90,
      airGravity: 0.82, dashSpeed: 1.24, beamBrace: 1.26,
      beamDmg: 1.24, beamPush: 1.22, sphereDmg: 1.30, ultimateMult: 1.26, clashSpeed: 1.20,
      comboScale: 0.032, comboCap: 0.44,
      animProfile: { light: 1.22, medium: 1.20, heavy: 1.16, dash: 1.26, special: 1.20, ultimate: 1.10 },
      signatures: [
        { key: 'P', match: 'Special',  label: 'Dark Dimension Slash', type: 't78', dmg: 1.24, push: 1.22, speed: 1.24 },
        { key: 'O', match: 'Ultimate', label: 'Hellgate Meteor',      type: 't78', dmg: 1.34, push: 1.32, speed: 1.10 }
      ]
    },
    'god-kid-buu': {
      title: 'God Kid Buu',
      archetype: 'Cosmic Chaos Rushdown',
      summary: 'Erratic ultra-fast air mobility paired with huge god-ki vanishing sphere pressure and nonstop combo speed.',
      speed: 1.34, jump: 1.18, gravity: 0.88,
      airGravity: 0.80, dashSpeed: 1.26, beamBrace: 1.22,
      beamDmg: 1.26, beamPush: 1.22, sphereDmg: 1.38, ultimateMult: 1.28, clashSpeed: 1.22,
      comboScale: 0.034, comboCap: 0.46,
      animProfile: { light: 1.26, medium: 1.22, heavy: 1.16, dash: 1.26, special: 1.22, ultimate: 1.12 },
      signatures: [
        { key: 'P', match: 'Special',  label: 'Cosmic Planet Burst', type: 't87', dmg: 1.26, push: 1.24, speed: 1.22 },
        { key: 'O', match: 'Ultimate', label: 'God Vanishing Ball',  type: 't87', dmg: 1.38, push: 1.36, speed: 1.10 }
      ]
    }
  };

  let lastModId = '';
  let lastActiveMove = null;
  const savedBeh = new Map();
  const savedGlobals = new Map();
  const savedAnims = new Map();

  function activeInfo() {
    const st = window.ZLFanSkins?.status?.();
    if (!st || !st.selected || st.selected === 'original' || !st.profile) return null;
    const ms = MOVESETS[st.selected] || {
      title: st.profile.baseLabel || 'Custom Mod',
      archetype: 'Custom Fighter',
      summary: 'Custom speed, jump, and real beam scaling on top of the selected base fighter.',
      speed: st.profile.speed || 1,
      jump: st.profile.jump || 1,
      gravity: 1,
      airGravity: 0.96,
      dashSpeed: 1.05,
      beamBrace: 1.10,
      beamDmg: 1 + Math.max(0, (st.profile.speed || 1) - 1) * 0.6,
      beamPush: 1 + Math.max(0, (st.profile.speed || 1) - 1) * 0.4,
      sphereDmg: 1 + Math.max(0, (st.profile.jump || 1) - 1) * 0.5,
      ultimateMult: 1.08,
      clashSpeed: 1.05,
      comboScale: 0.02,
      comboCap: 0.30,
      animProfile: { light: 1.05, medium: 1.03, heavy: 1.02, dash: 1.05, special: 1.05, ultimate: 1.02 },
      signatures: []
    };
    return { id: st.selected, profile: st.profile, moveset: ms };
  }

  function classifyMove(animName, ms, spriteType) {
    const name = String(animName || '');
    const sigs = Array.isArray(ms?.signatures) ? ms.signatures : [];
    const signature = sigs.find(s =>
      (!s.type || !spriteType || s.type === spriteType) &&
      name.startsWith(s.match)
    ) || null;
    let category = 'idle';
    if (/^(Ultimate|Dramatic|Destruct)/i.test(name)) category = 'ultimate';
    else if (/^Special/i.test(name)) category = 'special';
    else if (/^Attack_Light/i.test(name)) category = 'light';
    else if (/^Attack_Medium/i.test(name)) category = 'medium';
    else if (/^Attack_Heavy/i.test(name)) category = 'heavy';
    else if (/^Dash/i.test(name)) category = 'dash';
    return {
      name,
      category,
      signature,
      isAir: /Aereo|_Ar\b/i.test(name),
      isRush: RUSH_RE.test(name),
      isBeam: BEAM_RE.test(name),
      isSphere: SPHERE_RE.test(name)
    };
  }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function getPlayerObjects(runtime) {
    const sprite = runtime?.types_by_index?.find(t => t && t.name === 't403')?.instances?.[0] || null;
    const hitbox = runtime?.types_by_index?.find(t => t && t.name === 't384')?.instances?.[0] || null;
    return { sprite, hitbox };
  }

  function comboBonus(runtime, ms) {
    const hits = Number(getGlobalObj(runtime, 'ContadorDeHits')?.data || 0);
    if (!(hits > 0)) return 0;
    return Math.min(ms.comboCap || 0.35, hits * (ms.comboScale || 0.02));
  }

  function applyGlobalScale(runtime, name, mult) {
    const g = getGlobalObj(runtime, name);
    if (!g || typeof g.data !== 'number' || !Number.isFinite(g.data)) return;
    let state = savedGlobals.get(g);
    if (!state) {
      state = { base: g.data, applied: g.data };
      savedGlobals.set(g, state);
    } else if (g.data !== state.applied) {
      state.base = g.data;
    }
    const next = state.base * mult;
    g.data = next;
    state.applied = next;
  }

  function restoreAll() {
    for (const [beh, orig] of savedBeh.entries()) {
      for (const k of Object.keys(orig)) beh[k] = orig[k];
    }
    savedBeh.clear();
    for (const [g, state] of savedGlobals.entries()) {
      if (g.data === state.applied) g.data = state.base;
    }
    savedGlobals.clear();
    for (const [anim, origSpeed] of savedAnims.entries()) {
      anim.speed = origSpeed;
    }
    savedAnims.clear();
    lastActiveMove = null;
  }

  function updateBattleBadge(info, move, effBeamDmg, combo, inUlt) {
    const badge = document.getElementById('zl-mod-badge');
    if (!badge || badge.hidden || !badge.firstChild) return;
    const ms = info.moveset;
    const parts = [];
    if (move?.signature) {
      parts.push(move.signature.label.toUpperCase());
      parts.push(`${effBeamDmg.toFixed(2)}× DMG`);
    } else if (inUlt) {
      parts.push('ULTIMATE');
      parts.push(`${effBeamDmg.toFixed(2)}× DMG`);
    } else {
      parts.push(`${ms.speed.toFixed(2)}× SPD`);
      parts.push(`${effBeamDmg.toFixed(2)}× DMG`);
    }
    if (combo > 0) parts.push(`+${Math.round(combo * 100)}% COMBO`);
    badge.firstChild.textContent = `${info.profile.name} · ${parts.join(' · ')}`;
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    const info = activeInfo();
    if (!runtime || !info || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      if (savedBeh.size || savedGlobals.size || savedAnims.size) restoreAll();
      lastModId = '';
      return;
    }
    if (info.id !== lastModId) {
      restoreAll();
      lastModId = info.id;
    }
    const { sprite, hitbox } = getPlayerObjects(runtime);
    if (!sprite || !info.profile.types?.includes(sprite.type?.name)) return;

    const ms = info.moveset;
    const anim = sprite.cur_animation;
    const spriteType = sprite.type?.name || '';
    const move = classifyMove(anim?.name, ms, spriteType);
    const combo = comboBonus(runtime, ms);
    const inUlt = move.category === 'ultimate' || Number(getGlobalObj(runtime, 'UltimateDoJogador')?.data || 0) === 1;
    const inClash = Number(getGlobalObj(runtime, 'DISPUTA_DE_SOCOS')?.data || 0) === 1;

    // 1) Real per-move t384 Platform physics (base stats + air float + dash surge + beam brace).
    const speedMult = ms.speed * ((move.category === 'dash' || move.isRush) ? (ms.dashSpeed || 1) : 1);
    const decMult = ms.speed * (move.isBeam ? (ms.beamBrace || 1) : 1);
    const gravMult = (ms.gravity || 1) * (move.isAir ? (ms.airGravity || 1) : 1);

    const behaviors = hitbox?.behavior_insts;
    if (Array.isArray(behaviors)) {
      for (const beh of behaviors) {
        if (!beh || typeof beh !== 'object') continue;
        let orig = savedBeh.get(beh);
        if (!orig) {
          orig = {};
          if (typeof beh.maxspeed === 'number' && Number.isFinite(beh.maxspeed)) orig.maxspeed = beh.maxspeed;
          if (typeof beh.acc === 'number' && Number.isFinite(beh.acc)) orig.acc = beh.acc;
          if (typeof beh.dec === 'number' && Number.isFinite(beh.dec)) orig.dec = beh.dec;
          if (typeof beh.jumpstrength === 'number' && Number.isFinite(beh.jumpstrength)) orig.jumpstrength = beh.jumpstrength;
          if (typeof beh.g === 'number' && Number.isFinite(beh.g)) orig.g = beh.g;
          savedBeh.set(beh, orig);
        }
        if (orig.maxspeed !== undefined && Number.isFinite(speedMult)) beh.maxspeed = orig.maxspeed * speedMult;
        if (orig.acc !== undefined && Number.isFinite(speedMult)) beh.acc = orig.acc * speedMult;
        if (orig.dec !== undefined && Number.isFinite(decMult)) beh.dec = orig.dec * decMult;
        if (orig.jumpstrength !== undefined && Number.isFinite(ms.jump)) beh.jumpstrength = orig.jumpstrength * ms.jump;
        if (orig.g !== undefined && Number.isFinite(gravMult)) beh.g = orig.g * gravMult;
      }
    }

    // 2) Real per-move beam/sphere damage & knockback globals (Signature + Ultimate + Combo).
    const sigDmg = move.signature?.dmg || 1;
    const sigPush = move.signature?.push || 1;
    const ultBoost = inUlt ? (ms.ultimateMult || 1) : 1;
    const effBeamDmg = (ms.beamDmg || 1) * sigDmg * ultBoost * (1 + combo);
    const effBeamPush = (ms.beamPush || 1) * sigPush;
    const effSphereDmg = (ms.sphereDmg || 1) * sigDmg * ultBoost * (1 + combo);

    applyGlobalScale(runtime, 'Kamehameha_Dano', effBeamDmg);
    applyGlobalScale(runtime, 'Kamehameha_Empurrar', effBeamPush);
    applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', effSphereDmg);

    // 3) Real per-move animation frame-data speed (attack class + signature + punch clash).
    if (anim && typeof anim.speed === 'number' && Number.isFinite(anim.speed) && anim.speed > 0) {
      if (!savedAnims.has(anim)) savedAnims.set(anim, anim.speed);
      const classSpeed = (ms.animProfile && ms.animProfile[move.category]) || 1;
      const sigSpeed = move.signature?.speed || 1;
      const clashMult = inClash ? (ms.clashSpeed || 1) : 1;
      const nextSpeed = savedAnims.get(anim) * classSpeed * sigSpeed * clashMult;
      if (Number.isFinite(nextSpeed) && nextSpeed > 0) anim.speed = nextSpeed;
    }

    lastActiveMove = {
      name: move.name,
      category: move.category,
      signature: move.signature?.label || null,
      inUlt,
      inClash,
      combo: Math.round(combo * 100) / 100,
      beamDmg: Math.round(effBeamDmg * 100) / 100,
      beamPush: Math.round(effBeamPush * 100) / 100,
      sphereDmg: Math.round(effSphereDmg * 100) / 100
    };

    updateBattleBadge(info, move, effBeamDmg, combo, inUlt);
  }

  function getMoveList(modId, spriteType) {
    const ms = MOVESETS[modId];
    if (!ms) return null;
    const sigs = spriteType
      ? ms.signatures.filter(s => !s.type || s.type === spriteType)
      : ms.signatures;
    return {
      id: modId,
      title: ms.title,
      archetype: ms.archetype,
      summary: ms.summary,
      speed: ms.speed,
      jump: ms.jump,
      beamDmg: ms.beamDmg,
      beamPush: ms.beamPush,
      sphereDmg: ms.sphereDmg,
      ultimateMult: ms.ultimateMult,
      comboCap: ms.comboCap,
      animProfile: ms.animProfile,
      signatures: sigs.length ? sigs : ms.signatures
    };
  }

  if (typeof setInterval === 'function') setInterval(() => { try { tick(); } catch (_) {} }, 90);

  window.ZLModMovesets = {
    MOVESETS,
    classifyMove,
    getMoveList,
    tick,
    restoreAll,
    getState: () => {
      const info = activeInfo();
      return {
        modId: info?.id || 'original',
        moveset: info?.moveset || null,
        activeMove: lastActiveMove,
        savedBehaviors: savedBeh.size,
        savedGlobals: savedGlobals.size,
        savedAnims: savedAnims.size
      };
    }
  };
})();
