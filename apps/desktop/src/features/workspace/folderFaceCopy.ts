import type { FolderPurpose } from '@goodboy/types';
import { computerWord } from '../../shared/platform/computerWord';

type FaceCopy = {
  readonly label: string;
  readonly hint: string;
  readonly chip: string;
  readonly home: string;
  readonly meaning: string;
};

const FACES = {
  code: {
    label: 'Code project',
    hint: 'Agents edit the code here. Publish it for branches and pull requests.',
    chip: 'No git yet',
    home: 'Code, no git yet',
    meaning: 'Agents edit the code in place, and every change can be restored.',
  },
  documents: {
    label: 'Documents',
    hint: 'Notes, writing, research. Agents edit text; every change can be restored.',
    chip: 'Documents',
    home: 'Documents',
    meaning:
      'Agents edit Markdown and text files in place and leave Word, PDF, Pages and Keynote files alone. Every change can be restored.',
  },
} as const satisfies Record<FolderPurpose, FaceCopy>;

export const FOLDER_FACE_COPY = {
  ...FACES,
  faces: ['code', 'documents'] satisfies ReadonlyArray<FolderPurpose>,
  documentsReadOnly:
    'Agents edit Markdown and text files. Word, PDF, Pages and Keynote files stay read only.',
  documentsSaved: `Every change is saved as a version on this ${computerWord()}.`,
  plainChip: 'Plain folder',
  pickBlock: 'Pick what this folder is for.',
  inPlaceTrust: 'Agents edit files in place. Each turn is saved first, so you can restore it.',
  mixedTrust: 'Agents use branches in online projects, and edit the others in place.',
  branchTrust: 'Agents work on their own branch. Nothing is pushed until you ask.',
} as const;
