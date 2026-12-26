import type { ReactNode } from 'react';
import { InteractiveRow, type InteractiveRowProps, type Tone } from '@goodboy/ui';
import { BoardCardLines } from './BoardCardLines';
import { BOARD_CARD_TITLE_CLASS } from './boardCardTitleClass';
import { boardCardShell } from './boardCardShell';
import { CardMetaLine } from './CardMetaLine';
import { CardNowLine } from './CardNowLine';
import { CardNowWords } from './CardNowWords';

type Props = Pick<InteractiveRowProps, 'label' | 'onOpen' | 'dataAttributes' | 'menu'> & {
  readonly title: string;
  readonly projects: string;
  readonly words: string;
  readonly tone: Tone;
  readonly facts?: ReactNode;
};

export const WaitingCard = ({
  label,
  onOpen,
  dataAttributes,
  menu,
  title,
  projects,
  words,
  tone,
  facts = null,
}: Props) => (
  <InteractiveRow
    label={label}
    isSelected={false}
    onOpen={onOpen}
    radius="lg"
    menu={menu}
    dataAttributes={dataAttributes}
    frameClassName={`w-full min-w-0 [&>button]:ring-inset ${boardCardShell({ density: 'card' })}`}
    className="flex min-w-0 flex-col gap-tight p-default text-left select-none"
  >
    <BoardCardLines
      title={<span className={BOARD_CARD_TITLE_CLASS}>{title}</span>}
      meta={<CardMetaLine projects={projects} />}
      facts={facts}
      now={
        <CardNowLine tone={tone}>
          <CardNowWords words={words} />
        </CardNowLine>
      }
    />
  </InteractiveRow>
);
