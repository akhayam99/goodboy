import { FileWholeDrawer } from '../../../../../../features/diff/components/FileWholeDrawer';
import { useFakeTauri } from '../../brand/fakeTauri';
import { FILE, HANDLERS } from './seed';

export const DrawerScene = () => {
  useFakeTauri({ handlers: HANDLERS, holdMs: 60_000 });
  return (
    <div className="flex h-[34rem] w-[40rem] flex-col bg-drawer text-foreground">
      <FileWholeDrawer
        worktreePath="/mock/ledger-core"
        whole={{ file: FILE, oldRev: null, newRev: null, baseBranch: 'main' }}
        onClose={() => undefined}
      />
    </div>
  );
};
