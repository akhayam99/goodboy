import { NOTIFICATION_KIND } from '../../actions/kinds/notification';
import { notificationFactsOf } from '../../notifications/notificationFactsOf';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';

type NotificationArgs = {
  readonly notification: string;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly hasInverse?: boolean;
  readonly restoredText?: string;
};

export const notificationActionCommand = ({
  actionId,
  verb,
  effect,
  risk,
  undo,
  phrases,
  hasInverse,
  restoredText,
}: Params): AnyVoiceCommand =>
  commandFromAction<NotificationArgs>({
    actions: NOTIFICATION_KIND.actions,
    actionId,
    area: 'notifications',
    page: 'anywhere',
    args: { notification: { kind: 'notification' } },
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo,
    phrases,
    ...(restoredText === undefined ? {} : { restoredText }),
    target: ({ args, state }) => {
      const facts = notificationFactsOf({ state, key: args.notification });
      return facts === null ? null : { kind: 'notification', facts };
    },
    describe: ({ args, state }) => {
      const title = notificationFactsOf({ state, key: args.notification })?.title;
      return title === undefined ? `${verb} the notification` : `${verb} "${title}"`;
    },
    touched: ({ args }) => [{ kind: 'notification', id: args.notification }],
    ...(hasInverse === true
      ? { inverseArgs: ({ args }) => ({ notification: args.notification }) }
      : {}),
    unchanged: 'The notification did not change.',
  });
