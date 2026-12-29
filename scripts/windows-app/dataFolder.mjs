import { homedir } from 'node:os';
import { join } from 'node:path';

export const DATA_FOLDER = join(homedir(), '.goodboy');
