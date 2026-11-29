// NEON CLASH — configuration: arena, fighters, moves, stages, frame data.
// All fighter art is the user's own anime art (assets/anim/*.webp, one real
// frame per pose). Frame geometry below is measured data for those frames:
// [relH, anchorX, aspect] — height relative to the idle frame, the horizontal
// ground-anchor inside the frame, and width/height of the frame image.

export const W = 1280;
export const H = 720;
export const GROUND = 596;
export const MIN_X = 96;
export const MAX_X = 1184;
export const BODY_SEP = 130;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 0.92;
export const REACH_TOL = 62;

export const POSES = ['idle', 'walk1', 'walk2', 'punch', 'kick', 'cast', 'crouch', 'jump', 'hurt', 'lunge', 'ko', 'charge'];

// Frame geometry per fighter per pose: [relH, anchorX, aspect].
export const FRAMES = {
  kaze: {
    idle: [1.0, 0.3353, 0.7282], walk1: [1.002, 0.4958, 0.7368], walk2: [0.998, 0.5181, 0.7398],
    punch: [0.8864, 0.4183, 1.0275], kick: [0.9919, 0.2537, 0.8384], cast: [0.8966, 0.4359, 0.9751],
    crouch: [0.7282, 0.5084, 0.9415], jump: [0.8357, 0.682, 0.767], hurt: [0.7566, 0.5839, 1.0643],
    lunge: [0.8195, 0.2358, 1.005], ko: [0.3306, 0.608, 3.8466], charge: [1.0061, 0.4456, 0.7903],
  },
  gouki: {
    idle: [1.0, 0.5251, 0.6745], walk1: [1.002, 0.5213, 0.6438], walk2: [1.0039, 0.5238, 0.6719],
    punch: [0.702, 0.3858, 1.162], kick: [0.7608, 0.374, 1.0026], cast: [0.9118, 0.5005, 0.8538],
    crouch: [0.8, 0.514, 0.7426], jump: [0.92, 0.554, 0.5703], hurt: [0.7333, 0.6011, 1.1711],
    lunge: [0.798, 0.2753, 0.973], ko: [0.3373, 0.3809, 3.0058], charge: [0.9118, 0.5005, 0.8538],
  },
  titan: {
    idle: [1.0, 0.5174, 0.6695], walk1: [1.0254, 0.5234, 0.7128], walk2: [1.0191, 0.5389, 0.7318],
    punch: [0.8983, 0.4418, 1.092], kick: [1.0508, 0.3322, 0.871], cast: [0.9089, 0.4884, 1.0373],
    crouch: [0.8093, 0.4991, 0.8586], jump: [1.0636, 0.3409, 0.5697], hurt: [0.911, 0.6328, 1.1209],
    lunge: [0.7458, 0.2687, 1.2926], ko: [0.375, 0.6069, 2.774], charge: [0.8686, 0.5022, 1.0049],
  },
  yuki: {
    idle: [1.0, 0.4599, 0.6011], walk1: [0.9559, 0.5386, 0.6231], walk2: [0.9798, 0.4657, 0.6079],
    punch: [0.8033, 0.4756, 0.9725], kick: [0.818, 0.361, 1.036], cast: [0.8309, 0.4308, 0.8695],
    crouch: [0.6526, 0.4984, 0.8817], jump: [0.8603, 0.4402, 0.7521], hurt: [0.6746, 0.5605, 1.1281],
    lunge: [0.6746, 0.2313, 1.2861], ko: [0.3364, 0.3225, 3.0984], charge: [0.7886, 0.4835, 0.8322],
  },
  raiden: {
    idle: [1.0, 0.5423, 0.6457], walk1: [1.0121, 0.5256, 0.58], walk2: [1.0202, 0.5366, 0.6726],
    punch: [0.8745, 0.2861, 0.9769], kick: [0.998, 0.3695, 0.9716], cast: [0.9474, 0.4687, 0.8141],
    crouch: [0.7794, 0.4135, 0.774], jump: [0.8765, 0.3869, 0.5612], hurt: [0.6984, 0.5645, 1.1652],
    lunge: [0.8664, 0.1777, 0.9836], ko: [0.332, 0.6233, 3.4573], charge: [1.0202, 0.5421, 0.7937],
  },
  sakura: {
    idle: [1.0, 0.5393, 0.7799], walk1: [0.9963, 0.5368, 0.7809], walk2: [1.0093, 0.5582, 0.7579],
    punch: [0.8246, 0.5015, 1.0995], kick: [0.916, 0.3301, 0.947], cast: [0.8228, 0.4632, 1.1247],
    crouch: [0.7332, 0.434, 0.8041], jump: [0.9123, 0.5219, 0.6769], hurt: [0.75, 0.6555, 1.102],
    lunge: [0.7332, 0.0735, 1.3282], ko: [0.3825, 0.4958, 2.8927], charge: [0.8228, 0.4632, 1.1247],
  },
  shuo: {
    idle: [1.0, 0.515, 0.6222], walk1: [0.9955, 0.495, 0.7455], walk2: [1.0, 0.4991, 0.8054],
    punch: [0.9548, 0.4713, 0.981], kick: [1.0023, 0.3938, 0.9549], cast: [1.0068, 0.4895, 0.7124],
    crouch: [0.7443, 0.5504, 1.0456], jump: [0.8303, 0.5401, 0.8283], hurt: [0.9344, 0.464, 0.6659],
    lunge: [0.8688, 0.4596, 1.1589], ko: [0.3032, 0.4946, 3.5746], charge: [0.9819, 0.5282, 1.0622],
  },
  zero: {
    idle: [1.0, 0.4984, 0.6239], walk1: [1.0043, 0.4401, 0.6766], walk2: [0.9957, 0.4254, 0.6996],
    punch: [0.9786, 0.4533, 0.9301], kick: [0.985, 0.3781, 0.8829], cast: [0.9979, 0.4947, 0.6874],
    crouch: [0.7692, 0.5047, 1.1083], jump: [1.0, 0.5502, 0.7308], hurt: [1.0064, 0.4187, 0.8705],
    lunge: [1.0064, 0.4661, 0.9915], ko: [0.3932, 0.4943, 2.6793], charge: [1.0064, 0.5432, 0.9575],
  },
  pan: {
    idle: [1.0, 0.5173, 0.8345], walk1: [1.0, 0.504, 0.6946], walk2: [1.007, 0.5077, 0.7454],
    punch: [0.8951, 0.5322, 1.2161], kick: [0.9837, 0.4557, 1.0379], cast: [0.9794, 0.5624, 1.1391],
    crouch: [0.7156, 0.4935, 1.1336], jump: [0.9744, 0.5187, 1.0215], hurt: [0.9184, 0.5388, 0.8832],
    lunge: [0.8765, 0.5381, 1.2739], ko: [0.3939, 0.5291, 2.8166], charge: [0.949, 0.5555, 1.2074],
  },
  guren: {
    idle: [1.0, 0.5079, 0.6103], walk1: [0.9979, 0.4497, 0.6502], walk2: [0.9936, 0.4416, 0.6832],
    punch: [0.9036, 0.4872, 1.0592], kick: [0.9872, 0.4212, 0.9154], cast: [0.9657, 0.4893, 0.8736],
    crouch: [0.7987, 0.4959, 0.8043], jump: [1.0364, 0.4975, 0.6178], hurt: [0.848, 0.5627, 0.8889],
    lunge: [0.7687, 0.4901, 1.3621], ko: [0.2441, 0.5128, 4.3246], charge: [1.0021, 0.5644, 0.953],
  },
  kagami: {
    idle: [1.0, 0.4867, 0.6584], walk1: [0.9932, 0.4755, 0.7221], walk2: [0.9864, 0.4867, 0.7706],
    punch: [0.8914, 0.4806, 1.1574], kick: [0.957, 0.4576, 1.1017], cast: [0.9434, 0.5176, 1.0671],
    crouch: [0.7624, 0.509, 1.1454], jump: [0.9231, 0.545, 0.8897], hurt: [0.8937, 0.4971, 0.9899],
    lunge: [0.8281, 0.4609, 1.3306], ko: [0.3258, 0.5096, 3.6667], charge: [0.9887, 0.5334, 1.1053],
  },
  yulan: {
    idle: [1.0, 0.4913, 0.4913], walk1: [0.9957, 0.4824, 0.6201], walk2: [0.9761, 0.4566, 0.6659],
    punch: [0.9196, 0.475, 0.9669], kick: [0.9826, 0.3978, 0.8938], cast: [0.9348, 0.5114, 0.993],
    crouch: [0.7674, 0.4787, 0.9802], jump: [0.8543, 0.4332, 0.9008], hurt: [0.8261, 0.4556, 0.9553],
    lunge: [0.8783, 0.4736, 1.1485], ko: [0.2717, 0.5447, 3.832], charge: [0.9543, 0.506, 0.9886],
  },
};

export const PORTRAITS = {
  kaze: 'assets/kaze.webp', gouki: 'assets/gouki.webp', titan: 'assets/titan.webp',
  yuki: 'assets/yuki.webp', raiden: 'assets/raiden.webp', sakura: 'assets/sakura.webp',
  shuo: 'assets/shuo.webp', zero: 'assets/zero.webp', pan: 'assets/pan.webp',
  guren: 'assets/guren.webp', kagami: 'assets/kagami.webp', yulan: 'assets/yulan.webp',
};

export const BATTLE_SPRITES = {
  kaze: 'assets/battle-kaze.webp', gouki: 'assets/battle-gouki.webp', titan: 'assets/battle-titan.webp',
  yuki: 'assets/battle-yuki.webp', raiden: 'assets/battle-raiden.webp', sakura: 'assets/battle-sakura.webp',
  shuo: 'assets/battle-shuo.webp', zero: 'assets/battle-zero.webp', pan: 'assets/battle-pan.webp',
  guren: 'assets/battle-guren.webp', kagami: 'assets/battle-kagami.webp', yulan: 'assets/battle-yulan.webp',
};

// Move kinds: melee (close hit), dash (lunge forward, then hit), projectile
// (a flying bolt; range doubles as its speed), strike (a bolt from the sky
// at a ground target; range 999 means "right on the opponent"), buff (an
// ultimate with a timed effect instead of direct damage).
export const FIGHTERS = [
  { id: 'kaze', name: 'KAZE', title: 'Wind Ninja',
    desc: 'A ninja who comes and goes like the wind. Fastest in the roster — his combos rain down like a storm, but his body is fragile.',
    color: '#22c55e', accent: '#bbf7d0', maxHp: 1320, stats: { atk: 6, def: 4, spd: 10, hp: 5 },
    walkSpeed: 6.1, jumpPower: 22, homeStage: 'neon',
    moves: [
      { name: 'Gale Rush', desc: 'Three rapid strikes — the fastest move in the game.', damage: 52, range: 104, cooldownMs: 320, kind: 'melee', knockback: 3 },
      { name: 'Shadow Clone Slash', desc: 'Dash forward as an afterimage for a mid-range ambush.', damage: 84, range: 280, cooldownMs: 900, kind: 'dash', knockback: 6 },
      { name: 'Kunai Throw', desc: 'Hurl a kunai to control space from afar.', damage: 62, range: 20, cooldownMs: 700, kind: 'projectile', knockback: 2 },
    ],
    ult: { name: 'Thousand Shadow Dance', desc: 'A thousand clones strike at once — nowhere to run.', damage: 285, range: 320, kind: 'dash', knockback: 12 } },
  { id: 'gouki', name: 'GOUKI', title: 'Blazing Fist King',
    desc: 'A fighter whose fists burn with fire. Solid in attack and defence — the most reliable all-rounder.',
    color: '#ef4444', accent: '#fde68a', maxHp: 1530, stats: { atk: 8, def: 6, spd: 6, hp: 7 },
    walkSpeed: 4.8, jumpPower: 21.5, homeStage: 'volcano',
    moves: [
      { name: 'Blazing Straight', desc: 'A heavy straight punch wrapped in flame.', damage: 74, range: 107, cooldownMs: 420, kind: 'melee', knockback: 5 },
      { name: 'Rising Flame Break', desc: 'A leaping flaming uppercut — beats opponents in the air.', damage: 98, range: 112, cooldownMs: 950, kind: 'melee', knockback: 8 },
      { name: 'Burst Flame Wave', desc: 'Both palms blast out a wave of fire.', damage: 80, range: 21, cooldownMs: 850, kind: 'projectile', knockback: 5 },
    ],
    ult: { name: 'Molten Core Fist', desc: 'Molten power poured into a single punch — like a volcano going off.', damage: 320, range: 128, kind: 'melee', knockback: 16 } },
  { id: 'titan', name: 'TITAN', title: 'Armored Giant',
    desc: 'A giant in heavy armour. Best HP and defence in the game. He walks slowly, but one hit from him is a disaster.',
    color: '#78716c', accent: '#facc15', maxHp: 1720, stats: { atk: 7, def: 8, spd: 3, hp: 10 },
    walkSpeed: 3.5, jumpPower: 23.2, homeStage: 'ruins',
    moves: [
      { name: 'Iron Hammer Smash', desc: 'Both arms slam down like iron hammers.', damage: 96, range: 109, cooldownMs: 560, kind: 'melee', knockback: 8 },
      { name: 'Quake Stomp', desc: 'Stomp the ground — a shockwave spreads along the floor.', damage: 88, range: 253, cooldownMs: 1000, kind: 'strike', knockback: 6 },
      { name: 'Steel Shoulder Charge', desc: 'A full-speed armoured shoulder charge.', damage: 92, range: 307, cooldownMs: 1100, kind: 'dash', knockback: 10 },
    ],
    ult: { name: 'Heaven Shatter', desc: 'Leap up and crack the earth — a shockwave no one can dodge.', damage: 300, range: 999, kind: 'strike', knockback: 14 } },
  { id: 'yuki', name: 'YUKI', title: 'Ice Queen',
    desc: 'Queen of frost. Superb at long range and area control — almost untouchable while she keeps her distance.',
    color: '#38bdf8', accent: '#e0f2fe', maxHp: 1380, stats: { atk: 7, def: 5, spd: 6, hp: 6 },
    walkSpeed: 4.7, jumpPower: 21.5, homeStage: 'ice',
    moves: [
      { name: 'Ice Crystal Shot', desc: 'Rapid-fire ice crystals.', damage: 48, range: 23, cooldownMs: 380, kind: 'projectile', knockback: 2 },
      { name: 'Frost Nova', desc: 'A burst of frost around her body that shoves close enemies away.', damage: 82, range: 160, cooldownMs: 950, kind: 'strike', knockback: 9 },
      { name: 'Ice Spike Thrust', desc: 'A giant ice spike erupts from the ground at mid range.', damage: 90, range: 333, cooldownMs: 1000, kind: 'strike', knockback: 5 },
    ],
    ult: { name: 'Absolute Zero', desc: 'A freezing storm that locks down the whole arena.', damage: 295, range: 999, kind: 'strike', knockback: 12 } },
  { id: 'raiden', name: 'RAIDEN', title: 'Thunder Heir',
    desc: 'Heir to the thunder god. Teleports and lightning strikes mean you never know where he will be next.',
    color: '#a855f7', accent: '#fde047', maxHp: 1425, stats: { atk: 8, def: 5, spd: 8, hp: 6 },
    walkSpeed: 5.5, jumpPower: 22, homeStage: 'storm',
    moves: [
      { name: 'Thunder Fist', desc: 'A quick jab crackling with lightning.', damage: 64, range: 104, cooldownMs: 360, kind: 'melee', knockback: 4 },
      { name: 'Lightning Strike', desc: 'Call down a bolt of lightning right onto the opponent.', damage: 86, range: 999, cooldownMs: 1050, kind: 'strike', knockback: 3 },
      { name: 'Volt Flash Slash', desc: 'Turn into lightning and blink forward for a slash.', damage: 88, range: 347, cooldownMs: 950, kind: 'dash', knockback: 6 },
    ],
    ult: { name: 'Thunder Prison', desc: 'Ten thousand bolts weave a prison and hammer the foe again and again.', damage: 310, range: 999, kind: 'strike', knockback: 10 } },
  { id: 'sakura', name: 'SAKURA', title: 'Venom Assassin',
    desc: 'A smiling, deadly assassin. Her stabs bring poison and her crits hit twice as hard — a duelist’s fighter.',
    color: '#ec4899', accent: '#a3e635', maxHp: 1350, stats: { atk: 7, def: 4, spd: 9, hp: 5 },
    walkSpeed: 5.7, jumpPower: 22, homeStage: 'shrine',
    moves: [
      { name: 'Venom Fang Stabs', desc: 'Rapid dagger stabs that leave the foe poisoned.', damage: 46, range: 99, cooldownMs: 300, kind: 'melee', knockback: 2, poison: true },
      { name: 'Scorpion Tail Kick', desc: 'A spinning kick like a scorpion’s tail — wide and nasty.', damage: 80, range: 131, cooldownMs: 620, kind: 'melee', knockback: 7 },
      { name: 'Venom Mist Bomb', desc: 'Throw a bomb that bursts into poison mist.', damage: 56, range: 19, cooldownMs: 800, kind: 'projectile', knockback: 2, poison: true },
    ],
    ult: { name: 'Crimson Requiem', desc: 'A fatal flash hidden behind falling petals — always a critical hit.', damage: 335, range: 293, kind: 'dash', knockback: 12, alwaysCrit: true } },
  { id: 'shuo', name: 'SHUO', title: 'Holy Knight', special: true,
    desc: 'Special fighter — no home-stage buff. A knight bathed in holy light. His ultimate restores 15% of his health, so he only gets tougher as the fight goes on.',
    color: '#f5c542', accent: '#fef08a', maxHp: 1470, stats: { atk: 7, def: 6, spd: 6, hp: 7 },
    walkSpeed: 4.9, jumpPower: 21.5,
    moves: [
      { name: 'Holy Light Slash', desc: 'A clean slash charged with holy light.', damage: 70, range: 107, cooldownMs: 400, kind: 'melee', knockback: 5 },
      { name: 'Judgement Charge', desc: 'Charge forward wreathed in light, scorching the path.', damage: 88, range: 307, cooldownMs: 1000, kind: 'dash', knockback: 7 },
      { name: 'Radiant Holy Lance', desc: 'Hurl a lance of holy light that pierces from afar.', damage: 76, range: 21, cooldownMs: 820, kind: 'projectile', knockback: 4 },
    ],
    ult: { name: 'Holy Regeneration', desc: 'Special ultimate: holy light floods his body, instantly restoring 15% health.', damage: 0, range: 0, kind: 'buff', effect: 'heal' } },
  { id: 'zero', name: 'ZERO', title: 'Time Walker', special: true,
    desc: 'Special fighter — no home-stage buff. A traveller through time. His ultimate freezes the opponent’s time for 2 seconds, leaving them helpless.',
    color: '#22d3ee', accent: '#a5f3fc', maxHp: 1350, stats: { atk: 7, def: 4, spd: 9, hp: 5 },
    walkSpeed: 5.9, jumpPower: 22,
    moves: [
      { name: 'Time Rift Strikes', desc: 'High-speed punches thrown from between the seconds.', damage: 54, range: 101, cooldownMs: 330, kind: 'melee', knockback: 3 },
      { name: 'Phase Blink Slash', desc: 'Blink through space, then slash in an instant.', damage: 86, range: 333, cooldownMs: 950, kind: 'dash', knockback: 6 },
      { name: 'Time Rift Bolt', desc: 'Fire a bolt that tears through time itself.', damage: 64, range: 20, cooldownMs: 720, kind: 'projectile', knockback: 3 },
    ],
    ult: { name: 'Time Freeze', desc: 'Special ultimate: freeze the opponent’s time for 2 seconds — they cannot move at all.', damage: 0, range: 0, kind: 'buff', effect: 'timestop', durationMs: 2000 } },
  { id: 'pan', name: 'PAN', title: 'Indestructible Guard', special: true,
    desc: 'Special fighter — no home-stage buff. Solid as bedrock. His ultimate grants 3 seconds of true invincibility — no damage, no knockback, no control effects.',
    color: '#fb923c', accent: '#fed7aa', maxHp: 1650, stats: { atk: 6, def: 9, spd: 3, hp: 9 },
    walkSpeed: 3.7, jumpPower: 22.6,
    moves: [
      { name: 'Shield Wall Slam', desc: 'A crushing slam with his great shield.', damage: 90, range: 109, cooldownMs: 540, kind: 'melee', knockback: 8 },
      { name: 'Earth Shatter', desc: 'Slam the shield into the ground — a shockwave spreads along the floor.', damage: 84, range: 247, cooldownMs: 1000, kind: 'strike', knockback: 6 },
      { name: 'Iron Wall Charge', desc: 'A full-speed charge behind his shield.', damage: 88, range: 293, cooldownMs: 1080, kind: 'dash', knockback: 10 },
    ],
    ult: { name: 'Indestructible Body', desc: 'Special ultimate: 3 seconds of true invincibility — immune to all damage and control.', damage: 0, range: 0, kind: 'buff', effect: 'invincible', durationMs: 3000 } },
  { id: 'guren', name: 'GUREN', title: 'Crimson Dancer', special: true,
    desc: 'Special fighter — no home-stage buff. A dancer wreathed in crimson flame. Her ultimate doubles her attack for 5 seconds — full fire, unstoppable.',
    color: '#ef4444', accent: '#fca5a5', maxHp: 1335, stats: { atk: 8, def: 4, spd: 8, hp: 5 },
    walkSpeed: 5.6, jumpPower: 22,
    moves: [
      { name: 'Crimson Flame Fists', desc: 'Rapid punches wrapped in flame.', damage: 58, range: 101, cooldownMs: 340, kind: 'melee', knockback: 3 },
      { name: 'Lotus Spin Kick', desc: 'A spinning fire kick — wide and burning.', damage: 82, range: 128, cooldownMs: 640, kind: 'melee', knockback: 7 },
      { name: 'Burst Fireball', desc: 'Throw a fireball that bursts on impact.', damage: 72, range: 20, cooldownMs: 780, kind: 'projectile', knockback: 4 },
    ],
    ult: { name: 'Raging Flame Unleashed', desc: 'Special ultimate: crimson flame fully unleashed — attack power doubled for 5 seconds.', damage: 0, range: 0, kind: 'buff', effect: 'atkboost', durationMs: 5000 } },
  { id: 'kagami', name: 'KAGAMI', title: 'Mirror Shrine Maiden', special: true,
    desc: 'Special fighter — no home-stage buff. A shrine maiden with a mirror. Her ultimate opens a 3-second mirror barrier that reflects all damage back at the attacker.',
    color: '#94a3ff', accent: '#e0e7ff', maxHp: 1440, stats: { atk: 6, def: 7, spd: 5, hp: 7 },
    walkSpeed: 4.5, jumpPower: 21.5,
    moves: [
      { name: 'Mirror Light Palm', desc: 'A quick palm strike flashing with mirror light.', damage: 62, range: 104, cooldownMs: 380, kind: 'melee', knockback: 4 },
      { name: 'Eightfold Mirror Wave', desc: 'Her mirror fires a refracting wave of light.', damage: 74, range: 21, cooldownMs: 800, kind: 'projectile', knockback: 4 },
      { name: 'Mirror Shadow Ambush', desc: 'Slip through the mirror and ambush from nowhere.', damage: 84, range: 320, cooldownMs: 980, kind: 'dash', knockback: 6 },
    ],
    ult: { name: 'Mirror Return Barrier', desc: 'Special ultimate: a barrier for 3 seconds — all damage taken is reflected back at the attacker.', damage: 0, range: 0, kind: 'buff', effect: 'reflect', durationMs: 3000 } },
  { id: 'yulan', name: 'YULAN', title: 'Sealing Songstress', special: true,
    desc: 'Special fighter — no home-stage buff. A songstress who binds her foes with song. Her ultimate seals the enemy’s ultimate for 10 seconds — they can only use normal moves.',
    color: '#facc15', accent: '#fef9c3', maxHp: 1395, stats: { atk: 6, def: 5, spd: 7, hp: 6 },
    walkSpeed: 5.1, jumpPower: 21.5,
    moves: [
      { name: 'Orchid Sound Palm', desc: 'An elegant palm strike carried on a soundwave — pure damage.', damage: 60, range: 104, cooldownMs: 370, kind: 'melee', knockback: 4 },
      { name: 'Soundwave Notes', desc: 'Fire soundwave notes to harass from afar — pure damage.', damage: 66, range: 20, cooldownMs: 740, kind: 'projectile', knockback: 3 },
      { name: 'Finale Shockwave', desc: 'A high note that bursts right where the opponent stands — pure damage.', damage: 84, range: 333, cooldownMs: 1000, kind: 'strike', knockback: 5 },
    ],
    ult: { name: 'Finale Seal', desc: 'Special ultimate: a sealing song — the enemy cannot use their ultimate for 10 seconds.', damage: 0, range: 0, kind: 'buff', effect: 'ultlock', durationMs: 10000 } },
];

export const STAGES = [
  { id: 'neon', name: 'NEON ARENA', desc: 'A cyberpunk neon arena — a glowing round stage in a rainy night.', src: 'assets/arena-bg.webp', thumb: 'assets/stage-neon-thumb.webp', glowL: 'rgba(34,211,238,0.55)', glowR: 'rgba(255,77,46,0.55)', shadeTop: 0.18, shadeBot: 0.34, home: 'kaze' },
  { id: 'volcano', name: 'MAGMA VOLCANO', desc: 'An obsidian arena ringed by lava, a volcano erupting.', src: 'assets/stage-volcano.webp', thumb: 'assets/stage-volcano-thumb.webp', glowL: 'rgba(249,115,22,0.65)', glowR: 'rgba(239,68,68,0.6)', shadeTop: 0.20, shadeBot: 0.36, home: 'gouki' },
  { id: 'ruins', name: 'SUNSET RUINS', desc: 'Ancient ruins in a desert dusk, a stone disc ringed by colossal statues.', src: 'assets/stage-ruins.webp', thumb: 'assets/stage-ruins-thumb.webp', glowL: 'rgba(251,191,36,0.55)', glowR: 'rgba(45,212,191,0.45)', shadeTop: 0.22, shadeBot: 0.44, home: 'titan' },
  { id: 'ice', name: 'AURORA ICE PALACE', desc: 'An ice crystal palace under the aurora, a frozen lake arena.', src: 'assets/stage-ice.webp', thumb: 'assets/stage-ice-thumb.webp', glowL: 'rgba(125,211,252,0.6)', glowR: 'rgba(167,139,250,0.5)', shadeTop: 0.14, shadeBot: 0.30, home: 'yuki' },
  { id: 'storm', name: 'STORM ROOFTOP', desc: 'A rooftop high above a night city in a thunderstorm.', src: 'assets/stage-storm.webp', thumb: 'assets/stage-storm-thumb.webp', glowL: 'rgba(167,139,250,0.6)', glowR: 'rgba(96,165,250,0.55)', shadeTop: 0.18, shadeBot: 0.34, home: 'raiden' },
  { id: 'shrine', name: 'SAKURA SHRINE', desc: 'A moonlit shrine wrapped in cherry blossoms and lanterns, petals drifting.', src: 'assets/stage-shrine.webp', thumb: 'assets/stage-shrine-thumb.webp', glowL: 'rgba(244,114,182,0.55)', glowR: 'rgba(251,191,36,0.5)', shadeTop: 0.20, shadeBot: 0.36, home: 'sakura' },
];

export const RANDOM_CHAR = 'random';

export function fighterById(id) { return FIGHTERS.find((f) => f.id === id) || FIGHTERS[0]; }
export function fighterExists(id) { return FIGHTERS.some((f) => f.id === id); }
export function stageById(id) { return STAGES.find((s) => s.id === id) || STAGES[0]; }
export function stageExists(id) { return STAGES.some((s) => s.id === id); }
export function randomFighterId(excludeId) {
  const pool = excludeId ? FIGHTERS.filter((f) => f.id !== excludeId) : FIGHTERS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}
// Random is only a selection state: it resolves to a real fighter at fight start.
export function resolveFighterId(sel, excludeId) {
  if (sel === RANDOM_CHAR) return randomFighterId(excludeId);
  return fighterExists(sel) ? sel : FIGHTERS[0].id;
}
export function resolveStageId(sel) {
  if (sel === RANDOM_CHAR) return STAGES[Math.floor(Math.random() * STAGES.length)].id;
  return stageExists(sel) ? sel : 'neon';
}
// Home-stage buff: the six classic fighters fight 5% better on their home stage.
export function buffedFighter(def, stageId) {
  if (!def || def.special || def.homeStage !== stageId) return { ...def, stageBuff: false };
  const c = { ...def, stageBuff: true };
  c.stats = {
    atk: +(def.stats.atk * 1.05).toFixed(3), def: +(def.stats.def * 1.05).toFixed(3),
    spd: +(def.stats.spd * 1.05).toFixed(3), hp: +(def.stats.hp * 1.05).toFixed(3),
  };
  c.maxHp = Math.round(def.maxHp * 1.05);
  c.walkSpeed = +(def.walkSpeed * 1.05).toFixed(3);
  return c;
}
