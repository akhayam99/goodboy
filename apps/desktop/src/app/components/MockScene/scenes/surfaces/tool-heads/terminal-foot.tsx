import type { ComponentType } from 'react';
import { TerminalFootScene } from './TerminalFootScene';

export const TERMINAL_FOOT_SCENES: Readonly<Record<string, ComponentType>> = {
  'terminal-foot': () => <TerminalFootScene theme="light" />,
  'terminal-foot-dark': () => <TerminalFootScene theme="dark" />,
};
