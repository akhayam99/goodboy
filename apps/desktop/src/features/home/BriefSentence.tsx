import { cn, SentenceWord, tintClasses } from '@goodboy/ui';
import type { BriefPart, HomeDoor } from './model/briefPart';

type DoorParams = {
  readonly door: HomeDoor;
};

type Props = {
  readonly parts: ReadonlyArray<BriefPart>;
  readonly openDoor: HomeDoor | null;
  readonly shutDoors?: ReadonlyArray<HomeDoor>;
  readonly listId: string;
  readonly onDoor: (params: DoorParams) => void;
  readonly isJoining?: boolean;
  readonly onJoin?: () => void;
  readonly onNotes?: () => void;
};

const NO_DOORS: ReadonlyArray<HomeDoor> = [];

export const BriefSentence = ({
  parts,
  openDoor,
  shutDoors = NO_DOORS,
  listId,
  onDoor,
  isJoining = false,
  onJoin = () => undefined,
  onNotes = () => undefined,
}: Props) =>
  parts.map((part, index) => {
    const key = `${index}:${part.kind}`;
    if (part.kind === 'text') {
      return (
        <span key={key} className={cn(part.isStrong === true && 'text-foreground')}>
          {part.text}
        </span>
      );
    }
    if (part.kind === 'join') {
      return (
        <SentenceWord key={key} isBusy={isJoining} onPress={onJoin}>
          {part.text}
        </SentenceWord>
      );
    }
    if (part.kind === 'notes') {
      return (
        <SentenceWord key={key} tone={part.tone} onPress={onNotes}>
          {part.text}
        </SentenceWord>
      );
    }
    if (shutDoors.includes(part.door)) {
      return (
        <span key={key} className={tintClasses(part.tone).text}>
          {part.text}
        </span>
      );
    }
    const isOpen = part.door === openDoor;
    return (
      <SentenceWord
        key={key}
        tone={part.tone}
        isExpanded={isOpen}
        {...(isOpen && { ariaControls: listId })}
        onPress={() => onDoor({ door: part.door })}
      >
        {part.text}
      </SentenceWord>
    );
  });
