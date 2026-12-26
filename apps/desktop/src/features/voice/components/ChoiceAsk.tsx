import { ChoiceRow } from '@goodboy/ui';
import type { VoicePorts } from '../../commands/voicePorts';
import { useAppStore } from '../../../store';
import { isSpokenControlOn } from '../isSpokenControlOn';
import { NONE_OF_THESE } from '../noneOfThese';
import { ordinalWordOf } from '../ordinalWordOf';
import { phraseLanguageOf } from '../phraseLanguageOf';
import { SpokenWord } from './SpokenWord';

export type ChoiceOption = {
  readonly label: string;
  readonly detail: string | null;
};

type PickParams = {
  readonly index: number;
};

type Props = {
  readonly turnId: string;
  readonly question: string;
  readonly options: ReadonlyArray<ChoiceOption>;
  readonly more?: number;
  readonly isFloating?: boolean;
  readonly ports: VoicePorts;
  readonly onPick: (params: PickParams) => void;
  readonly onRefuse: () => void;
};

export const ChoiceAsk = ({
  turnId,
  question,
  options,
  more = 0,
  isFloating = false,
  ports,
  onPick,
  onRefuse,
}: Props) => {
  const word = useAppStore((state) => {
    const plan = state.voicePlan?.id === turnId ? state.voicePlan : null;
    const turn = state.voiceTurns[turnId];
    const isSpoken = (plan?.source ?? turn?.source) === 'voice';
    if (
      !(isSpoken || state.voiceListening !== null) ||
      !isSpokenControlOn({ commands: ports.commands })
    ) {
      return null;
    }
    const said = plan?.utterance ?? turn?.said ?? '';
    const language = plan?.language ?? turn?.languages[0] ?? null;
    return ordinalWordOf({ language: phraseLanguageOf({ state, turnId, said, language }) });
  });
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <p className="text-prose break-words text-foreground">{question}</p>
      <div
        role={isFloating ? 'group' : 'listbox'}
        aria-label={question}
        className="flex min-w-0 flex-col"
      >
        {options.map((option, index) => (
          <ChoiceRow
            key={`${option.label}-${index}`}
            index={index}
            label={option.label}
            detail={option.detail}
            isShort
            kind={isFloating ? 'act' : 'pick'}
            onSelect={() => onPick({ index })}
          />
        ))}
        <ChoiceRow
          index={null}
          label={NONE_OF_THESE}
          isShort
          kind={isFloating ? 'act' : 'pick'}
          onSelect={onRefuse}
        />
      </div>
      {more > 0 ? (
        <p className="text-meta text-faint-foreground">{`${more} more in Search or run`}</p>
      ) : null}
      {word === null ? null : (
        <div className="flex">
          <SpokenWord word={word} />
        </div>
      )}
    </div>
  );
};
