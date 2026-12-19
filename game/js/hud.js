// Lit instrument HUD on dark plates so ALT / SPD / HDG stay readable
// at thumbnail size against a bright dusk sky. Every number here is
// read from the live flight model, mission and weather objects.
var SP = window.SP || {};
SP.Hud = (function () {
  'use strict';
  var PLATE = 'rgba(16,24,28,0.82)', BRASS = '#d9a441', CREAM = '#f7ead2', TEAL = '#39c2b0';

  function plate(ctx, x, y, w, h) {
    ctx.fillStyle = PLATE; roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function bigReadout(ctx, x, label, value, unit) {
    plate(ctx, x, 18, 168, 74);
    ctx.fillStyle = BRASS; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(label, x + 84, 42);
    ctx.fillStyle = CREAM; ctx.font = 'bold 34px Verdana';
    ctx.fillText(value, x + 84, 78);
    ctx.fillStyle = TEAL; ctx.font = 'bold 12px Verdana';
    ctx.fillText(unit, x + 84, 90 - 2);
  }
  function bar(ctx, x, y, w, label, frac, color, text) {
    ctx.fillStyle = CREAM; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, x, y, w, 14, 6); ctx.fill();
    ctx.fillStyle = color; roundRect(ctx, x, y, Math.max(4, w * Math.min(1, Math.max(0, frac))), 14, 6); ctx.fill();
    ctx.fillStyle = CREAM; ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'right';
    ctx.fillText(text, x + w, y - 5);
  }

  function draw(ctx, s) {
    var f = s.flight, m = s.mission, w = s.weather;
    bigReadout(ctx, 356, 'ALT', String(Math.round(f.y * 3.28)), 'FEET');
    bigReadout(ctx, 556, 'SPD', String(Math.round(f.speed * 1.94)), 'KNOTS');
    bigReadout(ctx, 756, 'HDG', pad3(SP.Flight.heading(f)) + '°', 'HEADING');
    // Left systems plate.
    plate(ctx, 18, 18, 252, 196);
    bar(ctx, 36, 58, 216, 'FUEL', f.fuel / f.fuelMax, f.fuel < 18 ? '#e4572e' : BRASS,
      Math.round(f.fuel) + ' L');
    bar(ctx, 36, 104, 216, 'THROTTLE  Q/E', f.throttle, TEAL, Math.round(f.throttle * 100) + '%');
    bar(ctx, 36, 150, 216, 'DAMAGE', f.damage, '#e4572e', Math.round(f.damage * 100) + '%');
    ctx.fillStyle = f.engineOn ? TEAL : '#e4572e'; ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'left';
    ctx.fillText(f.engineOn ? 'ENGINE RUNNING' : 'ENGINE OUT: GLIDE', 36, 196);
    // Right mission plate.
    plate(ctx, 1010, 18, 252, 196);
    ctx.fillStyle = BRASS; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'left';
    ctx.fillText(m.sortie.short, 1028, 46);
    ctx.fillStyle = CREAM; ctx.font = 'bold 19px Verdana';
    ctx.fillText('RINGS ' + m.ringsHit + '/' + m.rings.length, 1028, 78);
    ctx.font = 'bold 15px Verdana';
    ctx.fillText(m.pad ? ('PARCEL: ' + m.parcel.toUpperCase()) :
      ('LANE: ' + Math.max(0, Math.round(m.lane.z - f.z)) + ' m'), 1028, 106);
    ctx.fillText('SCORE ' + (s.mode === 'fly' || s.mode === 'paused' ? s.scoreTotal + m.score : s.scoreTotal), 1028, 134);
    // Wind arrow + value.
    ctx.fillStyle = TEAL; ctx.font = 'bold 15px Verdana';
    ctx.fillText('WIND ' + Math.abs(w.windKt).toFixed(0) + ' kt', 1028, 166);
    var dir = w.windKt >= 0 ? 1 : -1;
    ctx.strokeStyle = TEAL; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(1140 - dir * 34, 158); ctx.lineTo(1140 + dir * 34, 158);
    ctx.lineTo(1140 + dir * 20, 149); ctx.moveTo(1140 + dir * 34, 158);
    ctx.lineTo(1140 + dir * 20, 167); ctx.stroke();
    ctx.fillStyle = CREAM; ctx.font = '12px Verdana';
    ctx.fillText(SP.Weather.label(w) + (s.muted ? '  ·  MUTED' : ''), 1028, 194);
    // Route progress strip.
    plate(ctx, 356, 664, 568, 44);
    ctx.fillStyle = CREAM; ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('ROUTE  ' + Math.max(0, Math.round(m.sortie.length - f.z)) + ' m TO GO', 640, 682);
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; roundRect(ctx, 372, 690, 536, 8, 3); ctx.fill();
    ctx.fillStyle = BRASS;
    roundRect(ctx, 372, 690, 536 * Math.min(1, f.z / m.sortie.length), 8, 3); ctx.fill();
    if (s.message && s.messageT > 0) {
      ctx.font = 'bold 30px Verdana'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(16,24,28,0.75)';
      var tw = ctx.measureText(s.message).width + 44;
      roundRect(ctx, 640 - tw / 2, 118, tw, 48, 12); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillText(s.message, 640, 152);
    }
    // Controls reminder, small, bottom left.
    ctx.fillStyle = 'rgba(247,234,210,0.85)'; ctx.font = '12px Verdana'; ctx.textAlign = 'left';
    ctx.fillText('W/S pitch · A/D roll · Q/E throttle · SPACE drop · P pause · R restart', 18, 706);
  }
  function pad3(n) { return (n < 10 ? '00' : n < 100 ? '0' : '') + n; }
  return { draw: draw, plate: plate, roundRect: roundRect, BRASS: BRASS, CREAM: CREAM, TEAL: TEAL };
})();
