export const PLAIN_HINTS = {
  'else-branch': 'return early with a guard clause, no else (AGENTS.md rule 6)',
  'extra-component-per-file':
    'move the second component to its own file in the same folder (AGENTS.md rule 4)',
  'function-component': 'write export const Name = () => instead of function (AGENTS.md rule 4)',
  comment:
    'delete it and say it with a name; a // inside a regex counts too, write [/] there (AGENTS.md rule 8)',
  'config-comment': 'delete the comment, the reason goes in the commit body (AGENTS.md rule 8)',
  'em-dash': 'use a comma, a colon or two sentences, never an em or en dash (AGENTS.md rule 9)',
  interface: 'use type, never interface (docs/typescript/data.md)',
  'export-function':
    'write export const name = () => instead of export function (AGENTS.md rule 4)',
  'export-default': 'export it by name, never as default (AGENTS.md rule 4)',
  any: 'name the real type, or unknown with a guard that narrows it',
  'invoke-in-component-or-hook': 'call the store action or the lib function that owns the command',
};
