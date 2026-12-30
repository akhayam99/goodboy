const ENGLISH =
  'a an and any are as at be but by can did do for get got had has he her him his how i if in is it its let me my no nor not now of off on or our out own per she so the to too up us was we who why yet you say ask all';
const ITALIAN =
  'il lo la gli le un uno una di da con su per tra fra e ed o ma se che chi cui non piu ci si mi ti vi ne al ai del dei nel nei sul sui ho ha hai era tu io noi voi lei lui mio tuo suo';
const FRENCH =
  'les une des du de et ou au aux en que qui pas par il je ce ces son sa ses mon mes est ont nos vos';
const SPANISH = 'el los las y sin es sus mis muy ya fue';
const PORTUGUESE = 'os um uma das dos em na nas nos ao aos eu ele foi';
const GERMAN =
  'der die das ein und im am zu mit von vom zur zum auf fur ist war hat wir ich er sie wie wer nur den dem bei aus';

export const COMMON_SHORT_WORDS: ReadonlySet<string> = new Set(
  [ENGLISH, ITALIAN, FRENCH, SPANISH, PORTUGUESE, GERMAN].join(' ').split(' '),
);
