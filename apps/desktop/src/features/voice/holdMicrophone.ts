import { voiceTalkPort } from './voiceTalkPort';

export const holdMicrophone = (): void => {
  const { hold } = voiceTalkPort;
  if (hold === null) {
    return;
  }
  const release = (): void => {
    window.removeEventListener('mouseup', release);
    window.removeEventListener('blur', release);
    hold.release();
  };
  window.addEventListener('mouseup', release);
  window.addEventListener('blur', release);
  hold.press();
};
