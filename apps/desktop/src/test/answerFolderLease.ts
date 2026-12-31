import { vi } from 'vitest';

type Params = {
  readonly busyWith?: string;
  readonly lostAtCheck?: number;
};

export type FolderLeaseCalls = {
  readonly holders: ReadonlyArray<string>;
};

export const answerFolderLease = async ({
  busyWith,
  lostAtCheck,
}: Params = {}): Promise<FolderLeaseCalls> => {
  const contract = await import('../store/slices/turn/folderLease/withFolderLease');
  const holders: string[] = [];
  let checks = 0;
  vi.spyOn(contract, 'withFolderLease').mockImplementation(async ({ holder, run }) => {
    holders.push(holder);
    if (busyWith !== undefined) {
      return { kind: 'busy', writer: busyWith };
    }
    const value = await run({
      throwIfLost: () => {
        checks += 1;
        if (checks === lostAtCheck) {
          throw new Error('Another session took harborline. Retry.');
        }
      },
    });
    return { kind: 'done', value };
  });
  return { holders };
};
