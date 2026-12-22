import { useState } from 'react';
import { SearchField } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import type { VoicePorts } from '../../../../commands/voicePorts';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { earlierIdsOf } from '../../../earlierIdsOf';
import { earlierLanguagesOf } from '../../../earlierLanguagesOf';
import { voiceWorkspaceOf } from '../../../voiceWorkspaceOf';
import { ClearConversation } from '../ClearConversation';
import { EarlierLanguageFilter } from '../EarlierLanguageFilter';
import { EarlierRow } from '../EarlierRow';

type Props = {
  readonly ports: VoicePorts;
};

export const EarlierList = ({ ports }: Props) => {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const total = useAppStore(
    (state) =>
      earlierIdsOf({
        ids: state.voiceTurnIds,
        turns: state.voiceTurns,
        workspaceId,
        query: '',
        language: null,
      }).length,
  );
  const codes = useAppStore(
    useShallow((state) =>
      earlierLanguagesOf({ ids: state.voiceTurnIds, turns: state.voiceTurns, workspaceId }),
    ),
  );
  const language = chosen !== null && codes.includes(chosen) ? chosen : null;
  const ids = useAppStore(
    useShallow((state) =>
      earlierIdsOf({
        ids: state.voiceTurnIds,
        turns: state.voiceTurns,
        workspaceId,
        query,
        language,
      }),
    ),
  );
  if (total === 0) {
    return null;
  }
  return (
    <section aria-label={NAMES.earlierVoiceCommands} className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center justify-between gap-default">
        <h2 className="text-heading text-foreground">{NAMES.earlierVoiceCommands}</h2>
        {workspaceId === null ? null : <ClearConversation workspaceId={workspaceId} />}
      </div>
      <div className="flex min-w-0 items-center gap-tight">
        <div className="min-w-0 flex-1">
          <SearchField
            value={query}
            onChange={setQuery}
            ariaLabel={NAMES.searchEarlier}
            placeholder="Search what you said or what happened"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <EarlierLanguageFilter codes={codes} language={language} onChange={setChosen} />
      </div>
      <ul className="flex min-w-0 flex-col">
        {ids.map((id, index) => (
          <EarlierRow key={id} id={id} previousId={ids[index - 1] ?? null} ports={ports} />
        ))}
      </ul>
      {ids.length === 0 ? (
        <p className="text-meta text-muted-foreground">{`Nothing matches “${query.trim()}”.`}</p>
      ) : null}
    </section>
  );
};
