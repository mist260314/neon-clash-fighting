// Move data: lookup, timing and energy rules for NEON CLASH.
// Attack ids: a1 = first move (F / J), a2 = second (G / K), a3 = third
// (H / L), ult = ultimate (T / I, needs a full 100% meter).

export function moveOf(def, atk) {
  if (!def) return null;
  if (atk === 'a1') return def.moves[0];
  if (atk === 'a2') return def.moves[1];
  if (atk === 'a3') return def.moves[2];
  if (atk === 'ult') return def.ult;
  return null;
}

// Total animation length of an attack, in milliseconds.
export function atkDuration(atk) {
  if (atk === 'ult') return 720;
  if (atk === 'a2') return 460;
  if (atk === 'a3') return 520;
  return 340;
}

// Time from the attack starting until its hit lands, in milliseconds.
export function atkStartup(atk) {
  if (atk === 'ult') return 300;
  if (atk === 'a3') return 200;
  if (atk === 'a2') return 170;
  return 110;
}

export const ENERGY_ON_HIT_DEALT = 9;
export const ENERGY_ON_HIT_TAKEN = 6;
export const ULT_COST = 100;
