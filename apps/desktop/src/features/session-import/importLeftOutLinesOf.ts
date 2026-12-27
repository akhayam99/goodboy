import type { ImportedConversation } from '@goodboy/core/session-import';
import { countNoun } from '../../shared/utils/countNoun';

type Params = {
  readonly conversation: Pick<
    ImportedConversation,
    'olderLeftOut' | 'unreadableLines' | 'hiddenSecrets'
  >;
};

export const importLeftOutLinesOf = ({ conversation }: Params): ReadonlyArray<string> => {
  const { olderLeftOut, unreadableLines, hiddenSecrets } = conversation;
  const lines: string[] = [];
  if (olderLeftOut > 0) {
    lines.push(`${countNoun({ count: olderLeftOut, one: 'older message' })} left out.`);
  }
  if (unreadableLines > 0) {
    const was = unreadableLines === 1 ? 'was' : 'were';
    lines.push(
      `${countNoun({ count: unreadableLines, one: 'line' })} couldn't be read and ${was} skipped.`,
    );
  }
  if (hiddenSecrets > 0) {
    const verb =
      hiddenSecrets === 1
        ? 'value that looks like a secret is'
        : 'values that look like secrets are';
    lines.push(`${hiddenSecrets} ${verb} hidden. This can miss some.`);
  }
  return lines;
};
