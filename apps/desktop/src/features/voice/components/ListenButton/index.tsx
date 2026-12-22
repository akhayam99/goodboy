import { cn, IconButton, TOP_BAR_CONTROL } from '@goodboy/ui';
import { Microphone, MicrophoneSlash } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { toggleListening } from '../../listening/toggleListening';
import { listenLookOf } from '../../listening/listenLookOf';
import { ListenBars } from './ListenBars';

type Props = {
  readonly place: 'bar' | 'composer';
};

const ICONS = { off: Microphone, on: ListenBars, paused: MicrophoneSlash } as const;

const toggle = (): void => toggleListening({ getState: useAppStore.getState });

export const ListenButton = ({ place }: Props) => {
  const look = useAppStore((state) => listenLookOf({ listening: state.voiceListening }));
  const name = look === 'off' ? NAMES.startListening : NAMES.stopListening;
  return (
    <IconButton
      icon={ICONS[look]}
      label={`${name} (${shortcutGlyphs('voice.talk')})`}
      shortcut="voice.talk"
      tooltipSide={place === 'bar' ? 'bottom' : 'top'}
      size="sm"
      variant={look === 'on' ? 'outline' : 'ghost'}
      tone={look === 'on' ? 'danger' : 'neutral'}
      aria-pressed={look !== 'off'}
      aria-keyshortcuts="Alt+Space"
      data-listen-button={look}
      data-listen-place={place}
      className={cn(
        TOP_BAR_CONTROL.square,
        TOP_BAR_CONTROL.radius,
        'shrink-0',
        look === 'paused' && 'bg-subtle text-faint-foreground',
      )}
      onClick={toggle}
    />
  );
};
