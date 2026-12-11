import { writable } from 'svelte/store';

export const hudEffects = writable([]);
let nextEffectId = 0;

export function addHudEffect(effect) {
  hudEffects.update(effects => [...effects, { ...effect, id: nextEffectId++ }]);
}

export function removeHudEffect(id) {
  hudEffects.update(effects => effects.filter(effect => effect.id !== id));
}

export function clearHudEffects() {
  hudEffects.set([]);
}
