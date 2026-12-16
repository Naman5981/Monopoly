export function drawRajasthanCornerFace(ctx, tile) {
  const [ground, ink, rule] = {
    0: ["#97d2ab", "#124b40", "Pass +250K / Land +350K"],
    8: ["#ffbf70", "#702f20", "Roll doubles to leave"],
    16: ["#f59db1", "#741e47", "2× rent boost"],
    24: ["#98c8de", "#173b5a", "Choose a destination"],
  }[tile.id];
  function panel(color, x, y, w, h) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fillStyle = color;
    ctx.fill();
  }
  panel(ink, 26, 26, 460, 460);
  panel(ground, 31, 31, 450, 450);
  ctx.save();
  ctx.translate(256, 249);
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.ellipse(0, 58, 14, 33, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  for (const x of [63, 449])
    for (const y of [64, 317]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-10, -10, 20, 20);
      ctx.restore();
    }
  panel(ink, 38, 352, 436, 122);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff2cb";
  ctx.font = "900 53px system-ui";
  ctx.fillText(tile.name, 256, 392, 409);
  ctx.font = "bold 26px system-ui";
  ctx.fillText(rule, 256, 444, 405);
}
