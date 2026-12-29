import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { factsOf } from './factsOf.mjs';

const SCREEN = `& {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $picture = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  $pen = [System.Drawing.Graphics]::FromImage($picture)
  $pen.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $picture.Save($env:PICTURE, [System.Drawing.Imaging.ImageFormat]::Png)
}`;

export const picturesIn = ({ folder }) => ({
  ofPage: async ({ page, name }) => {
    const { data } = await page.send({
      method: 'Page.captureScreenshot',
      params: { format: 'png' },
    });
    writeFileSync(join(folder, `${name}.png`), Buffer.from(data, 'base64'));
  },
  ofScreen: ({ name }) =>
    factsOf({ script: SCREEN, env: { PICTURE: join(folder, `${name}-screen.png`) } }),
});
