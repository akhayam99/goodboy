const WANTED_LENGTH = 110;
const MIN_LENGTH = 70;
const ENTRIES_MAX = 155;

type Params = {
  readonly version: string;
  readonly date: string;
  readonly summary: string;
  readonly notes: string;
};

type EntriesParams = {
  readonly notes: string;
};

const entriesOf = ({ notes }: EntriesParams) =>
  notes
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !/^[#|<]/.test(line))
    .map((line) =>
      line
        .replace(/^[-*]\s+/, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .trim(),
    )
    .filter((line) => line !== '');

export const releaseDescription = ({ version, date, summary, notes }: Params) => {
  const lead = `Goodboy ${version}:`;
  const parts = [lead, summary];
  entriesOf({ notes })
    .filter((entry) => entry !== summary)
    .forEach((entry) => {
      const isShort = parts.join(' ').length < WANTED_LENGTH;
      if (isShort && parts.join(' ').length + entry.length < ENTRIES_MAX) {
        parts.push(entry);
      }
    });
  const text = parts.join(' ').trim();
  const padded =
    text.length < MIN_LENGTH
      ? `${text} Release notes for Goodboy ${version}, published ${date}, with every change in it.`
      : text;
  return padded;
};
