import { AgentRow } from './AgentRow';
import { AttributionLine } from './AttributionLine';
import { InlineCode } from './InlineCode';
import { LevelChip } from '../../../../../../features/auto/level/LevelChip';
import { LEVEL_REACH } from '../../../../../../features/auto/level/levelCopy';
import { ReplyText } from './ReplyText';
import { TargetComposer } from './TargetComposer';
import { TargetFrame } from './TargetFrame';
import { TargetHead } from './TargetHead';
import { ToolFoldLine } from './ToolFoldLine';
import { UserBubble } from './UserBubble';

const FRAME_WIDTH = 760;

const noop = () => undefined;

export const LeadPageScene = () => {
  return (
    <TargetFrame width={FRAME_WIDTH}>
      <TargetHead
        sessionTitle="Fix the Northwind drawer links"
        runTitle="Release checks for payments-api"
        agentTitle={null}
        kind="auto"
        stateLabel="Idle"
        isDone={false}
        spend="$0.12"
      />
      <div className="flex flex-col gap-3 px-6 py-4">
        <ToolFoldLine label="Read 7 files, searched the code 5 times" />
        <ReplyText>
          I asked an Implementer to move the bullets of the Included list (
          <InlineCode>src/drawer/HowItWorks.tsx:27</InlineCode>) inside the white card, in a new
          commit. It pushes only with typecheck, lint and tests green.
        </ReplyText>
        <AttributionLine
          provider="anthropic"
          model="Opus 5.5"
          effort="High"
          route="CLI login"
          time="44s"
        />
        <AgentRow />
        <ReplyText>
          Bullets aligned in <InlineCode>15d895c</InlineCode>, checks green, pushed. The Implementer
          ran on Haiku 5.5, below what your guidance asks for.
        </ReplyText>
        <AttributionLine
          provider="anthropic"
          model="Opus 5.5"
          effort="High"
          route="CLI login"
          time="12s"
        />
        <UserBubble text="Pushed?" />
        <ToolFoldLine label="Searched the code 2 times, read 2 files" />
        <ReplyText>
          Yes: <InlineCode>origin/fix/drawer-links</InlineCode> is at{' '}
          <InlineCode>15d895c</InlineCode>.
        </ReplyText>
        <AttributionLine
          provider="anthropic"
          model="Opus 5.5"
          effort="High"
          route="CLI login"
          time="6s"
        />
      </div>
      <div className="px-6 pb-4">
        <TargetComposer
          placeholder="Message the Lead"
          model="Opus 5.5"
          level={
            <LevelChip
              value={3}
              reach={LEVEL_REACH.goal}
              isDisabled={false}
              hasShortcut={false}
              onPick={noop}
            />
          }
        />
      </div>
    </TargetFrame>
  );
};
