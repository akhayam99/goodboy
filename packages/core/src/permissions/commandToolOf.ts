export type CommandTool = Readonly<{
  name: string;
  field: string;
  shell: 'bash' | 'powershell';
}>;

type Params = {
  readonly toolName: string;
};

const COMMAND_TOOLS: ReadonlyArray<CommandTool> = [
  { name: 'Bash', field: 'command', shell: 'bash' },
  { name: 'PowerShell', field: 'command', shell: 'powershell' },
];

export const commandToolOf = ({ toolName }: Params): CommandTool | null =>
  COMMAND_TOOLS.find(({ name }) => name === toolName) ?? null;
