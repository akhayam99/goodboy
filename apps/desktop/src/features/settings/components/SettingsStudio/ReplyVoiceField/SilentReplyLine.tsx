import { useReplySilence } from '../../../hooks/useReplySilence';

export const SilentReplyLine = () => {
  const line = useReplySilence();
  return line === null ? null : <span>{line}</span>;
};
