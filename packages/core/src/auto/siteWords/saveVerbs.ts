import { wordSetOf } from './wordSetOf';

export type AskedSaveKind = 'save' | 'send' | 'reply' | 'publish';

const ATTACH_LINES: ReadonlyArray<string> = [
  'attach upload allega allegalo allegala allegali allegale allegare carica caricalo caricala',
  'caricali caricale caricare adjunta adjuntalo adjuntar sube subir joins joindre anexe anexar',
];

const WRITE_LINES: ReadonlyArray<string> = [
  'write scrivi scrivilo scrivila scrivere scriva escribe escribelo escribir ecris ecrivez ecrire',
  'schreibe schreib schreiben escreva escrever',
];

const ADD_LINES: ReadonlyArray<string> = [
  'add put insert metti mettilo mettila mettili mettile mettere metta aggiungi aggiungilo',
  'aggiungila aggiungili aggiungile aggiungere aggiunga inserisci inseriscilo inseriscila inserire',
  'pon ponlo ponla poner anade anadir agrega agregalo agregala agregar mets mettez mettre ajoute',
  'ajoutez ajouter fuge setze hange hinzufugen coloque coloca colocar ponha adicione adicionar',
  'acrescente',
];

export const ATTACH_VERBS = wordSetOf({ lines: ATTACH_LINES });
export const WRITE_VERBS = wordSetOf({ lines: WRITE_LINES });
export const ADD_VERBS = wordSetOf({ lines: ADD_LINES });

export const SAVE_VERBS: Readonly<Record<AskedSaveKind, ReadonlySet<string>>> = {
  save: wordSetOf({
    lines: [
      ...ATTACH_LINES,
      ...WRITE_LINES,
      ...ADD_LINES,
      'save update edit change fill set',
      'salva salvalo salvala salvare aggiorna aggiornalo aggiornala aggiornare modifica modificalo',
      'modificala modificare compila compilalo compilare',
      'guardar guardalo guardala actualiza actualizar',
      'enregistre enregistrez enregistrer sauvegarde sauvegarder',
      'speichere speichern aktualisiere aktualisieren bearbeite bearbeiten',
      'salve salvar atualize atualizar',
    ],
  }),
  send: wordSetOf({
    lines: [
      'send invia inviare invialo inviala inviagli manda mandare mandalo mandala',
      'envia enviar envialo enviala enviale envoie envoyez envoyer',
      'sende senden schick schicke envie',
    ],
  }),
  reply: wordSetOf({
    lines: [
      'reply comment respond rispondi rispondere commenta commentare responde responder',
      'reponds repondez repondre commente commenter antworte antworten kommentiere responda',
    ],
  }),
  publish: wordSetOf({
    lines: [
      'publish post pubblica pubblicare pubblicalo pubblicala publica publicar publicalo',
      'publie publiez publier veroffentliche veroffentlichen publique',
    ],
  }),
};

export const OPENING_VERBS = wordSetOf({
  lines: [
    'open go take look read find copy use pick',
    'apri aprire vai prendi leggi trova copia usa guarda',
    'abre ve toma lee busca usa',
    'ouvre ouvrez va prends lis trouve copie utilise',
    'offne geh nimm lies finde kopiere nutze',
    'abra pegue leia encontre copie',
  ],
});
