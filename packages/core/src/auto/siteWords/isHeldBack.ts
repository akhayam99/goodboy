type Params = {
  readonly words: ReadonlyArray<string>;
};

const HOLDS: ReadonlySet<string> = new Set(
  [
    'not no never without don dont doesn cannot cant won draft drafts wait until unless if when',
    't avoid avoiding refuse evita evitare evitate evite evitez vermeide rifiuta rifiutati',
    'before later ask show preview confirm approve approval nothing yet except maybe stop',
    'non mai senza bozza bozze aspetta aspettare attendi finche prima se quando chiedi chiedimi',
    'mostrami fammi conferma confermo approvo niente nulla forse ancora anteprima',
    'nunca sin borrador espera hasta antes si cuando pregunta preguntame muestrame confirmo quiza',
    'nada ne pas jamais sans brouillon attends attendez avant jusqu quand demande montre confirme',
    'rien nicht kein keine keinen nie niemals ohne entwurf warte warten bevor bis wenn falls frag',
    'frage zeig zeige erst nichts noch vorschau nao sem rascunho espere ate pergunte mostre',
  ].flatMap((line) => line.split(' ')),
);

export const isHeldBack = ({ words }: Params): boolean => words.some((word) => HOLDS.has(word));
