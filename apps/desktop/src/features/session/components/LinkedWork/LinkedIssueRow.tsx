import { SelectableRow } from '@goodboy/ui';
import type { LinkedIssue, SessionId } from '@goodboy/types';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import { openGithubIssue } from '../../openGithubIssue';
import { LINKED_ROW } from './linkedRow';
import { LinkedKey } from './LinkedKey';

type Props = {
  readonly sessionId: SessionId;
  readonly issue: LinkedIssue;
  readonly onOpened: () => void;
};

export const LinkedIssueRow = ({ sessionId, issue, onOpened }: Props) => (
  <ObjectMenuArea
    target={{ kind: 'link', href: issue.url }}
    anchorKey={`linked-issue:${issue.url}`}
  >
    <SelectableRow
      selected={false}
      ariaLabel={`Open issue #${issue.number}`}
      onClick={() => {
        openGithubIssue({ sessionId, issueNumber: issue.number });
        onOpened();
      }}
      className={LINKED_ROW}
    >
      <IntegrationGlyph provider="github" size="xs" className="shrink-0" />
      <LinkedKey identifier={`#${issue.number}`} />
      <span className="min-w-0 flex-1 truncate text-foreground">{issue.title ?? ''}</span>
    </SelectableRow>
  </ObjectMenuArea>
);
