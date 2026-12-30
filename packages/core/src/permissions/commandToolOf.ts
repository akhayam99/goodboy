export type CommandTool = Readonly<{
  name: string;
  field: string;
  shell: 'bash' | 'powershell';
}>;

type Params = {
  readonly toolName: string;
  readonly isWindows?: boolean;
};

const BASH: CommandTool = { name: 'Bash', field: 'command', shell: 'bash' };

const POWERSHELL: CommandTool = { name: 'PowerShell', field: 'command', shell: 'powershell' };

export const commandToolOf = ({ toolName, isWindows = false }: Params): CommandTool | null => {
  if (toolName === BASH.name) {
    return BASH;
  }
  return isWindows && toolName === POWERSHELL.name ? POWERSHELL : null;
};
