import { useAppStore } from '../../../../store';
import { NOT_UNDERSTOOD } from '../../historyOutcomeOf';
import { UNHEARD_LINE } from '../../unheardLine';

export const HeardLine = () => {
  const verdict = useAppStore((state) => state.voiceHeard?.verdict ?? 'idle');
  const said = useAppStore((state) => state.voiceHeard?.said ?? '');
  const error = useAppStore((state) => state.voiceHeard?.error ?? null);
  const question = useAppStore((state) => state.voiceHeard?.question ?? null);
  if (verdict === 'notUnderstood') {
    return (
      <p role="status" className="text-ui text-muted-foreground">
        {question === null ? `“${said}”: ${NOT_UNDERSTOOD}.` : `“${said}”: ${question}`}
      </p>
    );
  }
  if (verdict === 'unheard') {
    return (
      <p role="status" className="text-ui text-muted-foreground">
        {UNHEARD_LINE}
      </p>
    );
  }
  if (verdict === 'failed' && error !== null) {
    return (
      <p role="alert" className="text-ui text-danger">
        {error}
      </p>
    );
  }
  return null;
};
