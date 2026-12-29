import { parseIssueCode } from '../../integrations/issueCode/parseIssueCode';

type Params = {
  readonly text: string;
};

export const taskCodeOf = ({ text }: Params): string | null => {
  const whole = text.trim();
  const parts = [whole, ...whole.split(/\s+/u)];
  return (
    parts.find(
      (part) =>
        parseIssueCode(part).kind !== 'text' && (/\d/u.test(part) || part === part.toUpperCase()),
    ) ?? null
  );
};
