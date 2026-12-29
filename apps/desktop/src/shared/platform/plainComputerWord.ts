import { currentPlatform } from './index';

export const plainComputerWord = (): 'Mac' | 'computer' =>
  currentPlatform() === 'darwin' ? 'Mac' : 'computer';
