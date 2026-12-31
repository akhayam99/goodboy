import { wordSetOf } from './wordSetOf';

export const PAGE_ADDRESS = 'pageaddress';
export const NAMED_FILE = 'namedfile';

export const PLACE_WORDS = {
  article: wordSetOf({
    lines: [
      'a an the this that these those its un una uno il lo la le i gli l el los las les cette ce',
      'questo questa questi queste der die das den dem ein eine einen einem o os as um uma',
    ],
  }),
  into: wordSetOf({
    lines: [
      'to in into on onto at under below above inside su nel nella nello nei nelle nell al alla',
      'allo all ai alle sul sulla sullo sotto sopra en sobre dans au aux sur im ins am zu zur zum',
      'auf na no em',
    ],
  }),
  part: wordSetOf({
    lines: [
      'end bottom top start beginning fine fondo inizio cima final inicio principio fin debut bas',
      'haut ende anfang',
    ],
  }),
  of: wordSetOf({ lines: ['of di del della dello dell dei delle de do da du des'] }),
  page: wordSetOf({
    lines: [
      PAGE_ADDRESS,
      'page description comment comments title body thread reply',
      'pagina descrizione commento commenti titolo testo risposta',
      'descripcion comentario comentarios titulo cuerpo respuesta',
      'commentaire commentaires titre corps reponse',
      'seite beschreibung kommentar titel antwort descricao resposta',
    ],
  }),
  holder: wordSetOf({ lines: ['pull request issue ticket task doc document richiesta documento'] }),
  it: wordSetOf({ lines: ['it lo la le es sie ihn o'] }),
  thing: wordSetOf({
    lines: [
      'file files screenshot screenshots image images picture pictures photo photos attachment',
      'attachments immagine immagini foto allegato allegati imagen imagenes archivo archivos',
      'adjunto adjuntos fichier fichiers capture captures datei dateien bild bilder arquivo',
      'arquivos imagem imagens',
    ],
  }),
  nearThing: wordSetOf({
    lines: [
      'my attached i have ve one two three four five both all due tre quattro cinque ho dos tres',
      'deux trois zwei drei dois duas adjuntas 1 2 3 4 5 6 7 8 9 10',
    ],
  }),
} as const;
