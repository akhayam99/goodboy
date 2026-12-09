import { createContext } from 'react';

export type ShellRailForm = 'wide' | 'narrow' | 'sidebar';

export const ShellRailFormContext = createContext<ShellRailForm>('wide');
