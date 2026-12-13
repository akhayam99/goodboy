const MAX_LEAD_LENGTH = 120;

type Params = {
  readonly text: string;
};

export type LeadParts = {
  readonly lead: string;
  readonly more: string;
};

export const splitLead = ({ text }: Params): LeadParts => {
  if (text.length <= MAX_LEAD_LENGTH) {
    return { lead: text, more: '' };
  }
  const end = text.indexOf('. ');
  if (end === -1) {
    return { lead: text, more: '' };
  }
  return { lead: text.slice(0, end + 1), more: text.slice(end + 2) };
};
