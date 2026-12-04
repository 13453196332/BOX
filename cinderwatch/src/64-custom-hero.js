const CUSTOM_HERO_KEY = 'cinderwatch.customHero.v1';
const CUSTOM_HERO_DEFAULT = { name: '沈青', skill: '霜阵', role: 'archer', effect: 'slow', power: 40, radius: 4, cooldown: 20, outfit: 'militia', color: '#8062a5' };
const CUSTOM_OUTFITS = { militia: 'zhang', armored: 'li', heavy: 'yue' };
const CUSTOM_EFFECTS = {
  damage: { min: 15, max: 45, initial: 30, unit: '点伤害', color: [3.5, 1.45, .6] },
  slow: { min: 20, max: 60, initial: 40, unit: '%减速 · 4秒', color: [.65, 2.2, 3.4] },
  heal: { min: 20, max: 65, initial: 40, unit: '点治疗', color: [.55, 3.4, 1.6] },
};

function normalizeCustomHero(value) {
  if (!value || typeof value !== 'object') return null;
  const shortText = (text, limit) => typeof text === 'string' ? Array.from(text.trim()).slice(0, limit).join('') : '';
  const name = shortText(value.name, 6), skill = shortText(value.skill, 8);
  if (!name || !skill) return null;
  const effect = Object.hasOwn(CUSTOM_EFFECTS, value.effect) ? value.effect : 'slow';
  const { min, max, initial } = CUSTOM_EFFECTS[effect];
  const number = (raw, low, high, fallback) => typeof raw === 'number' && Number.isFinite(raw) ? clamp(Math.round(raw), low, high) : fallback;
  return { name, skill, effect, role: value.role === 'archer' ? 'archer' : 'sword',
    power: number(value.power, min, max, initial), radius: number(value.radius, 2, 5, 4), cooldown: number(value.cooldown, 16, 32, 20),
    outfit: Object.hasOwn(CUSTOM_OUTFITS, value.outfit) ? value.outfit : value.role === 'archer' ? 'militia' : 'armored',
    color: typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color.toLowerCase() : CUSTOM_HERO_DEFAULT.color };
}

function applyCustomAppearance(unit, { outfit, color }) {
  const rgb = C(Number.parseInt(color.slice(1), 16));
  unit.songRole = outfit;
  unit.appearance = { outfit, color, tint: rgb.map(channel => .5 + 1.35 * Math.sqrt(channel)) };
}

let customHeroProfile = null;
try { customHeroProfile = normalizeCustomHero(JSON.parse(localStorage.getItem(CUSTOM_HERO_KEY))); } catch {}

function installCustomHero(B, profile) {
  if (!profile) return;
  const ranged = profile.role === 'archer';
  const station = heroStation(B, B.L * .69, ranged ? 2.2 : .4);
  HERO_INFO.custom = { ...profile, color: 0xa9a1a9 };
  const unit = HERO.units.custom = { ...station, id: 'custom', station, profile,
    scale: 1.14, cd: 0, active: 0, hp: 165, maxHp: 165, rad: .34, retreat: false, flash: 0, flinch: 0, atk: -1, mv: 0, ph: 0 };
  applyCustomAppearance(unit, profile);
}

function castCustomHero(unit) {
  const { skill, effect, power, radius, cooldown } = unit.profile;
  const inRange = target => dist2(unit.x, unit.z, target.x, target.z) <= radius ** 2;
  const color = CUSTOM_EFFECTS[effect].color;
  let affected = 0;
  if (effect === 'heal') {
    for (const id of HERO.recruited) {
      const ally = HERO.units[id];
      if (ally.retreat || ally.hp >= ally.maxHp || !inRange(ally)) continue;
      ally.hp = Math.min(ally.maxHp, ally.hp + power);
      fxTimed(5, ally.x, ally.y + 1.1, ally.z, 1.3, 1.3, ...color, .8, .22);
      affected++;
    }
  } else {
    for (const enemy of G.mons) {
      if (!enemy.vis || enemy.dead || enemy.dying || enemy.hp <= 0 || !inRange(enemy)) continue;
      if (effect === 'damage') hitMonster(enemy, power, 'blast', 0, 0, null);
      else slowMonster(enemy, power / 100, 4);
      if (affected < 8) fxTimed(5, enemy.x, enemy.y + enemy.hitH, enemy.z, 1.1, 1.1, ...color, .85, .22);
      affected++;
    }
  }
  if (!affected) {
    heroNote(effect === 'heal' ? '范围内没有受伤的武将' : '范围内没有可选敌军');
    return false;
  }
  unit.cd = cooldown;
  unit.active = .9;
  const points = 24;
  unit.castEdge = Array.from({ length: points }, (_, i) => {
    const angle = i * TAU / points;
    const x = unit.x + radius * Math.cos(angle), z = unit.z + radius * Math.sin(angle);
    return [x, G.B.heightAt(x, z) + .15, z];
  });
  heroNote(`${skill} · ${effect === 'heal' ? '治疗' : '命中'} ${affected} 人`);
  sfx('horn', unit.x, unit.z, .65);
  return true;
}

function drawCustomCast(unit) {
  const edge = unit.castEdge;
  const color = CUSTOM_EFFECTS[unit.profile.effect].color;
  for (let i = 0; i < edge.length; i++) FX.segs.push(...edge[i], .07, ...edge[(i + 1) % edge.length], .07, ...color, unit.active);
}
