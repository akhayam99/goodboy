type Params = {
  readonly word: string;
  readonly step?: string | null;
  readonly seconds: number | null;
};

export type BusyWord = {
  readonly detail: string | null;
  readonly label: string;
};

export const busyWordOf = ({ word, step = null, seconds }: Params): BusyWord => {
  const detail = [step, seconds === null ? null : `${seconds}s`]
    .filter((part) => part !== null)
    .join(' · ');
  return {
    detail: detail === '' ? null : detail,
    label: detail === '' ? word : `${word} ${detail}`,
  };
};
