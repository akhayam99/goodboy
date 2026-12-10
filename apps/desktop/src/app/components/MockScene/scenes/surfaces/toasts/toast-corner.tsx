import { ToastCornerScene } from './ToastCornerScene';

export const TOAST_CORNER_SCENES = {
  'toast-corner-window': () => <ToastCornerScene theme="light" />,
  'toast-corner-window-dark': () => <ToastCornerScene theme="dark" />,
} as const;
