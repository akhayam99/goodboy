import type { ShortcutEntry } from './registry';

export const WORKSPACE_SHORTCUTS = {
  'workspace.switcher': {
    combo: 'cmd+KeyO',
    label: 'Switch workspace',
    plane: 'app',
    group: 'workspaces',
    scope: 'workspace',
  },
  'workspace.1': {
    combo: 'cmd+Digit1',
    label: 'Workspace 1',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.2': {
    combo: 'cmd+Digit2',
    label: 'Workspace 2',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.3': {
    combo: 'cmd+Digit3',
    label: 'Workspace 3',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.4': {
    combo: 'cmd+Digit4',
    label: 'Workspace 4',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.5': {
    combo: 'cmd+Digit5',
    label: 'Workspace 5',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.6': {
    combo: 'cmd+Digit6',
    label: 'Workspace 6',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.7': {
    combo: 'cmd+Digit7',
    label: 'Workspace 7',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.8': {
    combo: 'cmd+Digit8',
    label: 'Workspace 8',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
  'workspace.9': {
    combo: 'cmd+Digit9',
    label: 'Workspace 9',
    plane: 'app',
    group: 'workspaces',
    family: 'workspace-digit',
  },
} as const satisfies Record<string, ShortcutEntry>;
