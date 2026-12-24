import { copySetupFiles } from '../../worktree/copySetupFiles';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { mountLabelOf } from './mountLabelOf';
import { mountOwnerOf } from './mountOwnerOf';

type Args = {
  readonly mount: string;
};

const GONE = 'That branch is no longer in the session.';

export const MOUNT_COPY_SETUP_FILES: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'mount.copySetupFiles',
    area: 'branches',
    page: 'anywhere',
    args: { mount: { kind: 'mount', isScreenDefault: true } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    verb: 'Copy setup files',
    phrases: {
      it: ['copia le .env su questo branch', 'copia i file di setup nel branch'],
      en: ['copy the env files into this branch', 'copy the setup files into the branch'],
    },
    pre: ({ args, state }) =>
      mountOwnerOf({ state, mountId: args.mount }) === null ? { reason: GONE } : null,
    describe: ({ args, state }) =>
      `Copy setup files into ${mountLabelOf({ state, mountId: args.mount })}`,
    run: async ({ args, env }) => {
      const owner = mountOwnerOf({ state: env.getState(), mountId: args.mount });
      if (owner === null) {
        return { isOk: false, reason: GONE };
      }
      const { isCopied, isInPlace, line } = await copySetupFiles({
        getState: env.getState,
        sessionId: owner.sessionId,
        mountId: owner.view.id,
      });
      if (!isCopied && !isInPlace) {
        return { isOk: false, reason: line };
      }
      env.showToast({ kind: isCopied ? 'success' : 'info', message: line });
      return {
        isOk: true,
        touched: [],
        answer: { headline: line, facts: [], target: null, items: [], asOf: Date.now() },
      };
    },
  },
});
