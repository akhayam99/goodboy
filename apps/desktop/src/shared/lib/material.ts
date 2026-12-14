import { useSyncExternalStore } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { currentPlatform } from '../platform';
import { STORAGE_KEYS } from './storage-keys';

export type Material = 'solid' | 'glass';

const ATTRIBUTE = 'data-material';
const VIBRANCY_ATTRIBUTE = 'data-vibrancy';
const MAIN_WINDOW = 'main';
const LIT_SURFACE = '.material-lens';
const BLOOM_SURFACE = '.material-lens, .material-lens-quiet';
const BLOOM_MAX = 0.04;
const BLOOM_PX = 6;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

type MaterialOfParams = {
  readonly raw: string | null;
};

const materialOf = ({ raw }: MaterialOfParams): Material => (raw === 'glass' ? 'glass' : 'solid');

const readStored = (): Material => {
  try {
    return materialOf({ raw: localStorage.getItem(STORAGE_KEYS.material) });
  } catch {
    return 'solid';
  }
};

type MaterialParams = {
  readonly material: Material;
};

const writeStored = ({ material }: MaterialParams): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.material, material);
  } catch {
    return;
  }
};

const listeners = new Set<() => void>();

const announceMaterial = (): void => {
  listeners.forEach((listener) => listener());
};

export const getAppliedMaterial = (): Material =>
  materialOf({ raw: document.documentElement.getAttribute(ATTRIBUTE) });

export const useAppliedMaterial = (): Material =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, getAppliedMaterial);

let litSurface: HTMLElement | null = null;

const dimLight = (): void => {
  if (litSurface === null) {
    return;
  }
  litSurface.style.removeProperty('--material-x');
  litSurface.style.removeProperty('--material-y');
  litSurface = null;
};

export const applyDocumentMaterial = ({ material }: MaterialParams): void => {
  if (getAppliedMaterial() === material) {
    return;
  }
  const root = document.documentElement;
  if (material === 'solid') {
    root.removeAttribute(ATTRIBUTE);
    dimLight();
    announceMaterial();
    return;
  }
  root.setAttribute(ATTRIBUTE, 'glass');
  announceMaterial();
};

type SwitchMaterialParams = {
  readonly to: Material;
};

export const switchMaterial = ({ to }: SwitchMaterialParams): void => {
  writeStored({ material: to });
  applyDocumentMaterial({ material: to });
};

const isMotionReduced = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;

type PointerParams = Pick<PointerEvent, 'target' | 'clientX' | 'clientY'>;

export const followPointer = ({ target, clientX, clientY }: PointerParams): void => {
  const surface = target instanceof Element ? target.closest(LIT_SURFACE) : null;
  const canLight =
    surface instanceof HTMLElement && getAppliedMaterial() === 'glass' && !isMotionReduced();
  if (!canLight) {
    dimLight();
    return;
  }
  if (surface !== litSurface) {
    dimLight();
  }
  const box = surface.getBoundingClientRect();
  surface.style.setProperty('--material-x', `${clientX - box.left}px`);
  surface.style.setProperty('--material-y', `${clientY - box.top}px`);
  litSurface = surface;
};

type PressParams = Pick<PointerEvent, 'target'>;

export const sizeBloom = ({ target }: PressParams): void => {
  const surface = target instanceof Element ? target.closest(BLOOM_SURFACE) : null;
  if (!(surface instanceof HTMLElement)) {
    return;
  }
  const { width } = surface.getBoundingClientRect();
  if (width <= 0) {
    return;
  }
  const growth = Math.floor(Math.min(BLOOM_MAX, BLOOM_PX / width) * 10000) / 10000;
  surface.style.setProperty('--material-bloom', String(1 + growth));
};

type StorageParams = Pick<StorageEvent, 'key' | 'newValue'>;

const onStorage = ({ key, newValue }: StorageParams): void => {
  if (key !== STORAGE_KEYS.material) {
    return;
  }
  applyDocumentMaterial({ material: materialOf({ raw: newValue }) });
};

const markVibrancy = (): void => {
  if (currentPlatform() !== 'darwin' || !isTauri() || getCurrentWindow().label !== MAIN_WINDOW) {
    return;
  }
  document.documentElement.setAttribute(VIBRANCY_ATTRIBUTE, '');
};

export const bootstrapMaterial = (): (() => void) => {
  markVibrancy();
  applyDocumentMaterial({ material: readStored() });
  window.addEventListener('storage', onStorage);
  document.addEventListener('pointermove', followPointer, { passive: true });
  document.addEventListener('pointerleave', dimLight);
  document.addEventListener('pointerdown', sizeBloom, { passive: true, capture: true });
  return () => {
    document.removeEventListener('pointerdown', sizeBloom, { capture: true });
    window.removeEventListener('storage', onStorage);
    document.removeEventListener('pointermove', followPointer);
    document.removeEventListener('pointerleave', dimLight);
    dimLight();
  };
};
