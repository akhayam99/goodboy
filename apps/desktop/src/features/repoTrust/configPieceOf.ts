export type ConfigPieceKind =
  | 'skill'
  | 'skillFolder'
  | 'command'
  | 'agent'
  | 'hooks'
  | 'servers'
  | 'plugins'
  | 'git'
  | 'settings';

export type ConfigPiece = {
  readonly kind: ConfigPieceKind;
  readonly name: string;
};

type Params = {
  readonly file: string;
};

type NameParams = Params & {
  readonly inside: string;
};

const PLACE =
  /(?:^|\/)\.(?:agents?|claude|codex|cursor|gemini|github|grok|opencode)\/([^/]+)\/(.*)$/;
const SERVER_FILES = ['.mcp.json', 'mcp.json', 'mcp_config.json', 'lsp.json'];

const withoutEnding = ({ file }: Params): string => file.replace(/(?:\.agent)?\.[^.]+$/, '');

const skillOf = ({ file, inside }: NameParams): ConfigPiece => {
  const parts = inside.split('/').filter((part) => part !== '');
  if (file.toLowerCase().endsWith('/skill.md')) {
    return { kind: 'skill', name: parts.at(-2) ?? '' };
  }
  return { kind: 'skillFolder', name: parts[0] ?? '' };
};

export const configPieceOf = ({ file }: Params): ConfigPiece => {
  const last = file.split('/').at(-1) ?? '';
  const place = PLACE.exec(file);
  const folder = place?.[1]?.toLowerCase() ?? '';
  const inside = place?.[2] ?? '';
  const name = withoutEnding({ file: last });
  if (folder === 'skills' || folder === 'skill') {
    return skillOf({ file, inside });
  }
  if (folder === 'commands' || folder === 'command') {
    return { kind: 'command', name };
  }
  if (folder === 'agents' || folder === 'agent') {
    return { kind: 'agent', name };
  }
  if (`/${file}`.includes('/.git/')) {
    return { kind: 'git', name: '' };
  }
  if (['plugin', 'plugins', 'tool', 'tools', 'extensions'].includes(folder)) {
    return { kind: 'plugins', name: '' };
  }
  if (SERVER_FILES.includes(last)) {
    return { kind: 'servers', name: '' };
  }
  if (last === 'hooks.json' || folder === 'hooks') {
    return { kind: 'hooks', name: '' };
  }
  return { kind: 'settings', name: '' };
};
