import { ICON_SIZE, Kbd, SelectableRow, cn } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import type { VoicePorts } from '../../commands/voicePorts';
import { useAppStore } from '../../../store';
import { isSpokenControlOn } from '../isSpokenControlOn';
import { NONE_OF_THESE } from '../noneOfThese';
import { ordinalWordOf } from '../ordinalWordOf';
import { phraseLanguageOf } from '../phraseLanguageOf';
import { FLUSH_ROW } from './flushRow';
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
          <SelectableRow
            key={`${option.label}-${index}`}
            selected={false}
            {...(isFloating ? {} : { role: 'option' as const, ariaSelected: false })}
            onClick={() => onPick({ index })}
            className={cn(FLUSH_ROW, 'h-8 min-w-0 items-center gap-tight')}
          >
            <Kbd look="cap">{index + 1}</Kbd>
            <span className="min-w-0 flex-1 truncate text-ui text-foreground">{option.label}</span>
            {option.detail === null ? null : (
              <span className="max-w-2/5 shrink-0 truncate text-meta text-muted-foreground">
                {option.detail}
              </span>
            )}
          </SelectableRow>
        ))}
        <SelectableRow
          selected={false}
          {...(isFloating ? {} : { role: 'option' as const, ariaSelected: false })}
          onClick={onRefuse}
          className={cn(FLUSH_ROW, 'h-8 min-w-0 items-center gap-tight')}
        >
          <span className="flex w-5 shrink-0 justify-center text-muted-foreground">
            <X size={ICON_SIZE.row} aria-hidden />
          </span>
          <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
            {NONE_OF_THESE}
          </span>
        </SelectableRow>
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
