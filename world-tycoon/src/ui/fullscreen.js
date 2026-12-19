/**
 * ui/fullscreen.js
 * Cross-browser Fullscreen API helper with resize sync and iOS Safari fallback hint.
 */

import { fullscreenMode } from '../svelte/stores/hudStore.js';

export async function reserveFullscreenEscape(keyboard) {
  if (!keyboard?.lock || !keyboard.unlock) return false;
  try {
    await keyboard.lock(['Escape']);
    return true;
  } catch {
    return false;
  }
}

export async function toggleGameFullscreen() {
  if (isDocumentFullscreen()) return toggleFullscreen();
  const keyboard = navigator.keyboard;
  if (navigator.platform.startsWith('Win')) {
    if (!await reserveFullscreenEscape(keyboard)) {
      fullscreenMode.set('offer-f11');
      return false;
    }
    if (!await toggleFullscreen()) {
      keyboard.unlock();
      return false;
    }
    fullscreenMode.set('locked');
    return true;
  }
  if (!await toggleFullscreen()) return false;
  const locked = await reserveFullscreenEscape(keyboard);
  if (isDocumentFullscreen()) fullscreenMode.set(locked ? 'locked' : 'browser-escape');
  else if (locked) keyboard.unlock();
  return isDocumentFullscreen();
}

export function isDocumentFullscreen() {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement
  );
}

export function isFullscreenSupported() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  return Boolean(
    el.requestFullscreen ||
    el.webkitRequestFullscreen ||
    el.mozRequestFullScreen ||
    el.msRequestFullscreen
  );
}

export async function toggleFullscreen() {
  if (typeof document === 'undefined') return false;
  try {
    if (isDocumentFullscreen()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
      if (exitFn) await exitFn.call(document);
    } else {
      const el = document.documentElement;
      const reqFn = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      if (!reqFn) {
        window.showTurnLockToast?.('Add to Home Screen (Share) for fullscreen on this browser');
        return false;
      }
      await reqFn.call(el, { navigationUI: 'hide' });
    }
    setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
    return isDocumentFullscreen();
  } catch (err) {
    window.showTurnLockToast?.('Tap Share → Add to Home Screen for fullscreen');
    return false;
  }
}

export function subscribeFullscreenChange(callback) {
  if (typeof document === 'undefined') return () => {};
  const handler = () => callback(isDocumentFullscreen());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}
