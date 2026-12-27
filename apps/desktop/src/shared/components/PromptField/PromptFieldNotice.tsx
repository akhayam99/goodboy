import type { LastWordsField } from '../../dictation/lastWords';

type Props = {
  readonly notice: string | null;
  readonly lastWords: LastWordsField | undefined;
};

export const PromptFieldNotice = ({ notice, lastWords }: Props) => (
  <>
    {lastWords === undefined || lastWords.notice === null ? null : (
      <p role="status" className="px-3 pb-1 text-meta text-muted-foreground">
        {lastWords.notice}
      </p>
    )}
    {notice === null || notice === '' ? null : (
      <p role="alert" className="px-3 pb-1 text-meta text-warning">
        {notice}
      </p>
    )}
  </>
);
