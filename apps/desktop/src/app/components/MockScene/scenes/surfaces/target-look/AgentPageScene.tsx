import { Check, GitCommitHorizontal } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import { AttributionLine } from './AttributionLine';
import { InlineCode } from './InlineCode';
import { ReplyText } from './ReplyText';
import { TargetComposer } from './TargetComposer';
import { TargetFrame } from './TargetFrame';
import { TargetHead } from './TargetHead';
import { TaskBlock } from './TaskBlock';
import { ToolFoldLine } from './ToolFoldLine';

const FRAME_WIDTH = 760;

export const AgentPageScene = () => (
  <TargetFrame width={FRAME_WIDTH}>
    <TargetHead
      sessionTitle="Fix the Northwind drawer links"
      runTitle="Release checks"
      agentTitle="Implementer"
      kind="implementer"
      stateLabel="Done"
      isDone
      spend={null}
    />
    <div className="flex flex-col gap-3 px-6 py-4">
      <TaskBlock />
      <ToolFoldLine label="Read 3 files, edited HowItWorks.tsx, ran 7 commands" />
      <ReplyText>
        Fixed <InlineCode>HowItWorks.tsx</InlineCode>: the included list now has{' '}
        <InlineCode>pl-md</InlineCode> and <InlineCode>list-disc</InlineCode>, same as{' '}
        <InlineCode>Notes.tsx</InlineCode>. Format, typecheck, lint and 50 tests pass.
      </ReplyText>
      <AttributionLine
        provider="anthropic"
        model="Haiku 5.5"
        effort="Low"
        route="CLI login"
        time="57s"
      />
      <div className="flex items-center gap-2 text-ui">
        <Check size={ICON_SIZE.control} className="text-success" aria-hidden />
        <span className="text-row text-foreground">Done</span>
        <span className="text-meta tabular-nums text-muted-foreground">1 file +1 -1</span>
        <GitCommitHorizontal size={ICON_SIZE.row} className="text-muted-foreground" aria-hidden />
        <span className="text-meta tabular-nums text-muted-foreground">15d895c</span>
        <span className="flex-1" />
        <button type="button" className="text-meta text-muted-foreground hover:text-foreground">
          Back to the Lead
        </button>
      </div>
    </div>
    <div className="px-6 pb-4">
      <TargetComposer placeholder="Message the Implementer" model={null} level={null} />
    </div>
  </TargetFrame>
);
