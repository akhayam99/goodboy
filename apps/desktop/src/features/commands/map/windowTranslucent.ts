import { getAppliedMaterial, switchMaterial } from '../../../shared/lib/material';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type TranslucentArgs = {
  readonly mode: string;
};

export const WINDOW_TRANSLUCENT: AnyVoiceCommand = commandFromStoreWrite<TranslucentArgs>({
  command: {
    id: 'window.translucent',
    area: 'look',
    page: 'anywhere',
    args: { mode: { kind: 'choice', choices: ['on', 'off'] } },
    effect: 'write',
    risk: 'reversible',
    canRunAfterOutsideText: true,
    undo: { inverse: 'window.translucent' },
    restoredText: 'Window look restored',
    phrases: {
      it: ['rendi la finestra traslucida', 'superfici solide'],
      en: ['make the window translucent', 'make surfaces solid'],
    },
    pre: () => null,
    describe: ({ args }) =>
      args.mode === 'on' ? 'Make surfaces translucent' : 'Make surfaces solid',
    run: async ({ args }) => {
      const previous = getAppliedMaterial();
      switchMaterial({ to: args.mode === 'on' ? 'glass' : 'solid' });
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'material' }],
        inverse: { args: { mode: previous === 'glass' ? 'on' : 'off' } },
      };
    },
  },
});
