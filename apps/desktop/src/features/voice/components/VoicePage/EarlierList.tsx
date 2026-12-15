import type { VoicePorts } from '../../../commands/voicePorts';
import type { VoiceHistoryEntry } from '../../../../store/slices/voice/state';
import { NAMES } from '../../../../shared/utils/names';
import { EarlierRow } from './EarlierRow';

type Props = {
  readonly entries: ReadonlyArray<VoiceHistoryEntry>;
  readonly ports: VoicePorts;
};

export const EarlierList = ({ entries, ports }: Props) => (
  <section aria-label={NAMES.earlierVoiceCommands} className="flex min-w-0 flex-col gap-tight">
    <h2 className="text-heading text-foreground">{NAMES.earlierVoiceCommands}</h2>
    <ul className="flex min-w-0 flex-col divide-y divide-border-soft">
      {entries.map((entry) => (
        <EarlierRow key={entry.id} entry={entry} ports={ports} />
      ))}
    </ul>
  </section>
);
