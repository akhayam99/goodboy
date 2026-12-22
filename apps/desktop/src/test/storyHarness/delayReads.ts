import { delaySqliteReads } from '../sqliteDb';
import { storySpies } from './spies';

type Params = {
  readonly names: ReadonlyArray<string>;
  readonly ms: number;
};

type SqlParams = {
  readonly args: unknown;
};

const sqlOf = ({ args }: SqlParams): string => {
  if (typeof args !== 'object' || args === null) {
    return '';
  }
  const sql: unknown = Reflect.get(args, 'sql');
  return typeof sql === 'string' ? sql : '';
};

export const delayReads = ({ names, ms }: Params): void => {
  const inner = storySpies.tauriInvoke.getMockImplementation();
  storySpies.tauriInvoke.mockImplementation(async (command?: unknown, args?: unknown) => {
    const commandName = String(command);
    const sql = commandName === 'db_select' ? sqlOf({ args }) : '';
    const isDelayed = names.some(
      (wanted) => wanted === commandName || (sql !== '' && sql.includes(wanted)),
    );
    if (isDelayed) {
      await new Promise<void>((resolve) => setTimeout(resolve, ms));
    }
    return inner?.(command, args);
  });
  for (const name of names) {
    delaySqliteReads({ name, ms });
  }
};
