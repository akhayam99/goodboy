const TITLE_MAX = 60;
const CLAUSE = /,|:| and /g;
const CLAUSE_FLOOR = 30;
const TAIL = /[ .,;:]+$/;

type Params = {
  readonly title: string;
};

export const fitTitle = ({ title }: Params) => {
  if (title.length <= TITLE_MAX) {
    return title;
  }
  const clauses = [...title.matchAll(CLAUSE)]
    .map((match) => match.index ?? 0)
    .filter((index) => index >= CLAUSE_FLOOR && index <= TITLE_MAX);
  if (clauses.length > 0) {
    return title.slice(0, Math.max(...clauses)).replace(TAIL, '');
  }
  const space = title.lastIndexOf(' ', TITLE_MAX);
  return title.slice(0, space > 0 ? space : TITLE_MAX).replace(TAIL, '');
};
