import { useCallback, useState } from 'react';
import type { OpenQuestionId } from '@goodboy/types';
import { useRevealRow } from '../../../../../../../shared/hooks/useRevealRow';
import type { QuestionBranchGroup } from '../../questionsLensModel';
import { questionBranchRowKeyOf } from '../questionRowKeys';

type RowParams = {
  readonly rowKey: string;
};

type Params = {
  readonly branchGroups: ReadonlyArray<QuestionBranchGroup>;
  readonly onPickRow: (params: RowParams) => void;
};

type ToggleParams = {
  readonly key: string;
};

type RevealParams = {
  readonly questionId: OpenQuestionId;
  readonly fromGroupKey: string;
};

type QuestionsReveal = {
  readonly openGroups: ReadonlySet<string>;
  readonly toggleGroup: (params: ToggleParams) => void;
  readonly revealQuestion: (params: RevealParams) => void;
};

export const useQuestionsReveal = ({ branchGroups, onPickRow }: Params): QuestionsReveal => {
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(() => new Set());
  const { revealRow } = useRevealRow({ rowAttribute: 'data-row-key' });

  const toggleGroup = useCallback(({ key }: ToggleParams) => {
    setOpenGroups((open) => {
      const next = new Set(open);
      if (next.has(key)) {
        next.delete(key);
        return next;
      }
      return new Set([...open, key]);
    });
  }, []);

  const revealQuestion = ({ questionId, fromGroupKey }: RevealParams) => {
    const keys = branchGroups
      .filter((group) =>
        [...group.waiting, ...group.answered].some((item) => item.row.question.id === questionId),
      )
      .map((group) => group.key);
    const groupKey = keys[(keys.indexOf(fromGroupKey) + 1) % keys.length];
    if (groupKey === undefined || groupKey === fromGroupKey) {
      return;
    }
    const rowKey = questionBranchRowKeyOf({ groupKey, questionId });
    setOpenGroups((open) => new Set([...open, groupKey]));
    onPickRow({ rowKey });
    revealRow({ rowKey });
  };

  return { openGroups, toggleGroup, revealQuestion };
};
