type Params = {
  readonly word: string;
};

const ENGLISH = `
  the a an and or but so then also because if when while until before after since though however
  that this these those there here it its he she we you they his her our your my their who what
  which where why how is are was were be been do does did has have had can could should would must
  might not no yes please thanks now today tomorrow yesterday only just very really maybe perhaps
  still again already almost always never every each all some any both many much more most less few
  other another same such than too about above across against around as at by down during for from
  in inside instead into like near of off on onto out outside over through to toward under up with
  within without
  open close show check add remove make let get go give take put send write read run start stop keep
  move merge push pull commit rebase review fix update change create delete rename restart deploy
  build test tell ask call wait look see find use try need want think know say
  session task agent branch project page file text list button card message code
  new old first last next previous good bad
`;

const ITALIAN = `
  il lo la i gli le un uno una e o oppure ma però poi quindi allora anche ancora già mai sempre solo
  soltanto molto poco troppo tanto più meno se quando mentre finché prima dopo perché siccome che chi
  cosa quale quanto dove come questo questa questi queste quello quella quelli quelle quel quei è
  sono era erano sia ho hai ha abbiamo hanno non sì per grazie adesso ora oggi domani ieri subito
  forse magari di del dello della dei degli delle da dal dallo dalla dai dagli dalle al allo alla ai
  agli alle in nel nello nella nei negli nelle con su sul sullo sulla sui sugli sulle tra fra senza
  verso contro sotto sopra dentro fuori mi ti ci vi si ne mio mia tuo tua suo sua nostro nostra
  vostro vostra loro lui noi voi io tu ogni tutto tutta tutti tutte altro altra altri altre stesso
  stessa
  apri chiudi mostra mostrami controlla aggiungi togli rimuovi metti manda scrivi leggi fai fammi vai
  va avvia ferma crea cambia modifica aggiorna sposta unisci elimina cancella rinomina riavvia prova
  chiedi chiama aspetta guarda cerca trova usa serve manca bisogna devi dobbiamo vorrei voglio posso
  puoi può
  sessione agente progetto pagina testo bottone riunione messaggio nuovo nuova nuovi nuove vecchio
  vecchia primo ultimo ultima prossimo prossima bene
`;

const OTHERS = `
  el los las y pero para por sin cuando como donde también ahora este esta
  les des et mais ou donc avec sans pour dans sur que qui quand comment où aussi maintenant ce cette
  ces je nous vous ils est
  der die das den dem ein eine einen und aber oder dann wenn weil dass mit ohne für auf aus bei nach
  von zu ich wir ist sind nicht auch jetzt noch nur bitte
`;

const BEFORE_APOSTROPHE =
  'l dell all nell sull dall un c d s m t n j qu quest quell com dov tutt anch don doesn didn isn aren wasn weren won couldn shouldn wouldn hasn haven it that there let he she we you they what who';

const wordsOf = ({ word: text }: Params): ReadonlyArray<string> =>
  text.split(/\s+/u).filter((word) => word !== '');

const OPENING_WORDS: ReadonlySet<string> = new Set(
  [ENGLISH, ITALIAN, OTHERS].flatMap((text) => wordsOf({ word: text })),
);

const CUT_WORDS: ReadonlySet<string> = new Set(wordsOf({ word: BEFORE_APOSTROPHE }));

export const isOpeningWord = ({ word }: Params): boolean => {
  const [start = '', ...rest] = word.toLowerCase().split(/['\u2019]/u);
  return rest.length > 0 ? CUT_WORDS.has(start) : OPENING_WORDS.has(start);
};
