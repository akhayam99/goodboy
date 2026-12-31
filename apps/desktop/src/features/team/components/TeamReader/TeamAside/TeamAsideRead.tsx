import type { WorkspaceId } from '@goodboy/types';
import { Tooltip } from '@goodboy/ui';
import { Fragment } from 'react';
import { lookNameOf } from '../../../view/lookNameOf';
import { lookSpendLineOf } from '../../../view/lookSpendLineOf';
import { openLookPlace } from '../../../work/openLookPlace';
import type { TeamChatTurn } from '../../../work/teamChatTypes';
import { TeamAsideLink } from './TeamAsideLink';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly turn: Pick<TeamChatTurn, 'sources' | 'readers' | 'spend' | 'isAtLimit'>;
  readonly took?: string | null;
};

const AT_LIMIT = 'stopped at the limit';

export const TeamAsideRead = ({ workspaceId, turn, took = null }: Props) => {
  const { sources, readers, isAtLimit } = turn;
  const ends = [
    ...(isAtLimit ? [AT_LIMIT] : []),
    ...(readers.length === 0 ? [] : [readers.map(({ label }) => label).join(', ')]),
    took ?? '',
    lookSpendLineOf(turn) ?? '',
  ].filter((part) => part !== '');
  const named = sources.map((source, index) => ({
    ...source,
    ...lookNameOf(source),
    gap: index === 0 ? '' : ' ',
    comma: index === sources.length - 1 ? '' : ',',
  }));
  return (
    <span className="min-w-0 break-words text-meta text-faint-foreground">
      {named.map(({ key, label, before, short, read, place, gap, comma }) => (
        <Fragment key={key}>
          {gap}
          {before}
          <span className="whitespace-nowrap">
            {place === null ? (
              <Tooltip content={short === label ? undefined : label}>
                <span>{short}</span>
              </Tooltip>
            ) : (
              <TeamAsideLink
                text={short}
                fullText={label}
                look="fact"
                onOpen={() => void openLookPlace({ workspaceId, place, label })}
              />
            )}
            {read === 'none' ? '' : comma}
          </span>
          {read === 'none' ? ` not read${comma}` : ''}
        </Fragment>
      ))}
      {ends.map((end) => `\u00a0· ${end}`).join('')}
    </span>
  );
};
