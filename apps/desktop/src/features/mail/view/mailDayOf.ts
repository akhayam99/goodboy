type Params = {
  readonly word: string;
  readonly from: number;
};

const WEEKDAYS: ReadonlyMap<string, number> = new Map([
  ['sunday', 0],
  ['domenica', 0],
  ['monday', 1],
  ['lune', 1],
  ['tuesday', 2],
  ['mart', 2],
  ['wednesday', 3],
  ['merc', 3],
  ['thursday', 4],
  ['giov', 4],
  ['friday', 5],
  ['vene', 5],
  ['saturday', 6],
  ['sabato', 6],
]);

export const mailDayOf = ({ word, from }: Params): number | null => {
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  const said = word.toLowerCase();
  if (said === 'today' || said === 'oggi') {
    return day.getTime();
  }
  if (said === 'tomorrow' || said === 'domani') {
    day.setDate(day.getDate() + 1);
    return day.getTime();
  }
  const weekday = WEEKDAYS.get(said) ?? WEEKDAYS.get(said.slice(0, 4));
  if (weekday === undefined) {
    return null;
  }
  day.setDate(day.getDate() + ((weekday - day.getDay() + 7) % 7));
  return day.getTime();
};
