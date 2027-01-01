export type ConfigPieceKind =
  'skill' | 'command' | 'linkedSkills' | 'hooks' | 'servers' | 'plugins' | 'git' | 'settings';

export type ConfigPiece = {
  readonly kind: ConfigPieceKind;
  readonly name: string;
};

type Params = {
  readonly file: string;
};

type HoldsParams = Params & {
  readonly folder: string;
};

const PLUGIN_FOLDERS = [
  '.opencode/plugin/',
  '.opencode/plugins/',
  '.opencode/tool/',
  '.opencode/tools/',
];

const isIn = ({ file, folder }: HoldsParams): boolean => `/${file}`.includes(`/${folder}`);

export const configPieceOf = ({ file }: Params): ConfigPiece => {
  const parts = file.split('/');
  const last = parts.at(-1) ?? '';
  const isSkill = isIn({ file, folder: '.claude/skills/' });
  const isCommand = isIn({ file, folder: '.claude/commands/' });
  if ((isSkill || isCommand) && last === '') {
    return { kind: 'linkedSkills', name: '' };
  }
  if (isSkill) {
    return { kind: 'skill', name: parts.at(-2) ?? last };
  }
  if (isCommand) {
    return { kind: 'command', name: last.slice(0, last.lastIndexOf('.')) };
  }
  if (isIn({ file, folder: '.git/' })) {
    return { kind: 'git', name: '' };
  }
  if (PLUGIN_FOLDERS.some((folder) => isIn({ file, folder }))) {
    return { kind: 'plugins', name: '' };
  }
  if (last === '.mcp.json' || last === 'mcp.json') {
    return { kind: 'servers', name: '' };
  }
  if (last === 'hooks.json' || isIn({ file, folder: '.github/hooks/' })) {
    return { kind: 'hooks', name: '' };
  }
  return { kind: 'settings', name: '' };
};
