import { wordSetOf } from './wordSetOf';

export const PAGE_ADDRESS = 'pageaddress';
export const NAMED_FILE = 'namedfile';

export const PLACE_WORDS = {
  article: wordSetOf({
    lines: [
      'a an the this that its un una uno il lo la le i gli l el los las les der die das den dem',
      'ein eine einen einem o os as um uma',
    ],
  }),
  into: wordSetOf({
    lines: [
      'to in into on onto at under below above inside nel nella nello nei nelle nell al alla allo',
      'all ai alle sul sulla sullo sotto sopra en sobre dans au aux sur im ins zu zur zum auf na em',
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
      'page description comment comments title body status thread reply issue ticket pull request',
      'pagina descrizione commento commenti titolo testo stato risposta richiesta',
      'descripcion comentario comentarios titulo cuerpo estado respuesta',
      'commentaire commentaires titre corps reponse',
      'seite beschreibung kommentar titel antwort descricao resposta',
    ],
  }),
  elsewhere: wordSetOf({
    lines: [
      'readme changelog code codice codigo repo repository branch commit test tests script folder',
      'cartella terminal function component module chat notes disk desktop clipboard here qui aqui',
      'ici hier me mi myself moi mir',
    ],
  }),
  it: wordSetOf({ lines: ['it lo la le es sie ihn o'] }),
  state: wordSetOf({
    lines: [
      'is are was were says said looks seems needs has sembra dice manca era sono parece dit',
    ],
  }),
  thing: wordSetOf({
    lines: [
      'file files screenshot screenshots image images picture pictures photo photos attachment pdf',
      'immagine immagini foto allegato allegati imagen imagenes archivo archivos adjunto fichier',
      'fichiers capture captures datei dateien bild bilder arquivo arquivos imagem imagens',
    ],
  }),
} as const;
