import * as T from 'three';
export function boulevardTexture({ marble, rajasthan }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d'),
    pixels = ctx.createImageData?.(1024, 1024);
  const color = rajasthan ? (marble ? [243, 216, 181] : [230, 179, 112]) : marble ? [192, 205, 214] : [28, 87, 73];
  let seed = 692;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (pixels)
    for (let y = 0; y < 1024; y++)
      for (let x = 0; x < 1024; x++) {
        const i = 4 * (y * 1024 + x);
        const edge = Math.min(x, 1024 - x, y, 1024 - y);
        const v = marble
          ? x +
            0.66 * y +
            24 * Math.sin(y * 0.019 + x * 0.003) +
            8 * Math.sin((x - y) * 0.042) +
            3 * Math.sin(y * 0.118) +
            random() * 3
          : 0;
        const vein = Math.abs(Math.sin(v * 0.009 + Math.sin(v * 0.004)));
        const tint = marble
          ? -16 * Math.exp(-vein * 9) - 16 * Math.exp(-vein * 100) + 4 * Math.sin(v * 0.03) + random() * 4
          : (random() - 0.5) * 22 - 15 * Math.exp(-edge * 0.023);
        for (let k = 0; k < 3; k++) pixels.data[i + k] = color[k] + tint;
        pixels.data[i + 3] = 255;
      }
  if (pixels) ctx.putImageData(pixels, 0, 0);
  if (rajasthan) drawSandstoneInlay(ctx);
  drawPerimeterRoad(ctx, marble);
  return new T.CanvasTexture(canvas);
}
function drawPerimeterRoad(ctx, marble) {
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(47, 47, 930, 930, 81);
  else ctx.rect(47, 47, 930, 930);
  function stripe(width, color, dash = []) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.setLineDash?.(dash);
    ctx.stroke();
  }
  stripe(88, marble ? '#e8edea' : '#bDA988');
  stripe(74, marble ? '#435567' : '#373c40');
  stripe(65, marble ? '#c5d2db' : '#e5d8ba');
  stripe(61, marble ? '#435567' : '#373c40');
  stripe(4, marble ? '#f9f7ef' : '#ffe4a3', [27, 22]);
  ctx.translate(512, 512);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = marble ? '#e2ebef' : '#f3ecdf';
    ctx.fillRect(-27, -492, 3, 54);
    ctx.fillRect(24, -492, 3, 54);
    for (let j = 0; j < 6; j++) ctx.fillRect(-17, -490 + j * 9, 34, 5);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
}

function drawSandstoneInlay(ctx) {
  ctx.save();
  ctx.translate(512, 512);
  ctx.strokeStyle = '#aa582e';
  ctx.lineWidth = 3;
  ctx.strokeRect(-410, -410, 820, 820);
  ctx.strokeRect(-402, -402, 804, 804);
  ctx.translate(0, -108);
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.moveTo(-24, 181);
    ctx.quadraticCurveTo(-23, 210, 0, 231);
    ctx.quadraticCurveTo(23, 210, 24, 181);
    ctx.stroke();
    ctx.rotate(Math.PI / 12);
  }
  ctx.restore();
}
