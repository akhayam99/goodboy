import { useSyncExternalStore } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isOffered } from '../platform/isOffered';
import { STORAGE_KEYS } from './storage-keys';

export type Material = 'solid' | 'glass';

const ATTRIBUTE = 'data-material';
const VIBRANCY_ATTRIBUTE = 'data-vibrancy';
const MAIN_WINDOW = 'main';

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

export const applyDocumentMaterial = ({ material }: MaterialParams): void => {
  if (getAppliedMaterial() === material) {
    return;
  }
  const root = document.documentElement;
  if (material === 'solid') {
    root.removeAttribute(ATTRIBUTE);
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

type StorageParams = Pick<StorageEvent, 'key' | 'newValue'>;

const onStorage = ({ key, newValue }: StorageParams): void => {
  if (key !== STORAGE_KEYS.material) {
    return;
  }
  applyDocumentMaterial({ material: materialOf({ raw: newValue }) });
};

const markVibrancy = (): void => {
  if (
    !isOffered({ thing: 'desktopGlass' }) ||
    !isTauri() ||
    getCurrentWindow().label !== MAIN_WINDOW
  ) {
    return;
  }
  document.documentElement.setAttribute(VIBRANCY_ATTRIBUTE, '');
};

export const bootstrapMaterial = (): (() => void) => {
  markVibrancy();
  applyDocumentMaterial({ material: readStored() });
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
  };
};
