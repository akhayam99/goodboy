import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { controlsOn } from './controlsOn.mjs';
import { factsOf } from './factsOf.mjs';

const SCREEN = `& {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $picture = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  $pen = [System.Drawing.Graphics]::FromImage($picture)
  $pen.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $picture.Save($env:PICTURE, [System.Drawing.Imaging.ImageFormat]::Png)
}`;

const lineOf = ({ role, name, isDisabled }) => `${role}: ${name}${isDisabled ? ' (off)' : ''}`;

export const picturesIn = ({ folder }) => {
  const ofPage = async ({ page, name }) => {
    const { data } = await page.send({
      method: 'Page.captureScreenshot',
      params: { format: 'png' },
    });
    writeFileSync(join(folder, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const wordsOn = async ({ page }) => {
    const text = await page.read({ expression: 'document.body.innerText' });
    const controls = (await controlsOn({ page })).filter((control) => control.name !== '');
    return `${text}\n\n${controls.map((control) => lineOf(control)).join('\n')}\n`;
  };
  const ofWords = async ({ page, name }) =>
    writeFileSync(join(folder, `${name}.txt`), await wordsOn({ page }));
  const ofScreen = ({ name }) =>
    factsOf({ script: SCREEN, env: { PICTURE: join(folder, `${name}-screen.png`) } });
  const ofBoth = async ({ page, name }) => {
    await ofPage({ page, name });
    await ofWords({ page, name });
    ofScreen({ name });
  };
  return { ofScreen, ofBoth, wordsOn };
};
