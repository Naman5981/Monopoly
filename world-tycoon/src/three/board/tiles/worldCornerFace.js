import { BOARD_FONT_FAMILY, fillRoundRect } from './canvasUtils.js';

const CORNER_COLORS = {
  start: { ground: '#a8c88f', edge: '#285744', label: '#183d31', lettering: '#fff1c9' },
  island: { ground: '#7dcec5', edge: '#2c8290', label: '#184958', lettering: '#fff3d2' },
  festival: { ground: '#d49bb8', edge: '#965778', label: '#59294c', lettering: '#ffedb6' },
  worldtour: { ground: '#a5c1d0', edge: '#577b94', label: '#233d56', lettering: '#fff3dc' }
};

function drawRunway(ctx) {
  ctx.fillStyle = '#7b9cad';
  fillRoundRect(ctx, 60, 68, 176, 123, 18, true, false);
  ctx.beginPath();
  ctx.moveTo(119, 105);
  ctx.lineTo(119, 147);
  ctx.quadraticCurveTo(119, 176, 156, 176);
  ctx.lineTo(306, 176);
  ctx.strokeStyle = '#f5d48d';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.save();
  ctx.translate(277, 123);
  ctx.rotate(-0.70);
  ctx.fillStyle = '#405a73';
  fillRoundRect(ctx, -53, -98, 106, 307, 7, true, false);
  ctx.fillStyle = '#cbdcea';
  ctx.fillRect(-46, -88, 2, 287);
  ctx.fillRect(44, -88, 2, 287);
  ctx.fillStyle = '#fff3dc';
  for (let y = -52; y <= 163; y += 29) ctx.fillRect(-2, y, 4, 15);
  for (let x = -29; x <= 25; x += 13) {
    ctx.fillRect(x, -84, 5, 16);
    ctx.fillRect(x, 181, 5, 16);
  }
  ctx.restore();
}

function drawFestivalPath(ctx) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(381, 92);
  ctx.lineTo(402, 92);
  ctx.quadraticCurveTo(438, 92, 451, 143);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a75a79';
  ctx.lineWidth = 18;
  ctx.stroke();
  ctx.strokeStyle = '#f4ca99';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.restore();
}

function drawCornerRule(ctx, tile) {
  const subtitle = tile.subtitle || '';
  const ruleFont = `800 24px ${BOARD_FONT_FAMILY}`;
  ctx.font = ruleFont;
  if (tile.type !== 'festival' || !subtitle.startsWith('2x ')) {
    ctx.fillText(subtitle, 256, 443, 412);
    return;
  }

  const multiplier = subtitle.slice(0, 2);
  const rule = subtitle.slice(2);
  const ruleWidth = ctx.measureText(rule).width;
  ctx.font = `900 35px ${BOARD_FONT_FAMILY}`;
  const multiplierWidth = ctx.measureText(multiplier).width;
  const start = 256 - (multiplierWidth + ruleWidth) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(multiplier, start, 443);
  ctx.font = ruleFont;
  ctx.fillText(rule, start + multiplierWidth, 443);
}

export function drawWorldCornerFace(ctx, tile) {
  const colors = CORNER_COLORS[tile.type];
  if (!colors) return false;
  ctx.fillStyle = colors.ground;
  fillRoundRect(ctx, 27, 27, 458, 458, 18, true, false);
  ctx.strokeStyle = colors.edge;
  ctx.lineWidth = 3;
  fillRoundRect(ctx, 38, 38, 436, 436, 12, false, true);
  if (tile.type === 'worldtour') drawRunway(ctx);
  if (tile.type === 'festival') drawFestivalPath(ctx);

  ctx.fillStyle = colors.label;
  fillRoundRect(ctx, 38, 352, 436, 122, 12, true, false);
  ctx.fillStyle = colors.lettering;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 54px ${BOARD_FONT_FAMILY}`;
  ctx.fillText(tile.name, 256, 393, 414);
  drawCornerRule(ctx, tile);
  return true;
}
