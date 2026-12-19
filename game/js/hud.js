// SENJA POST HUD: lit instruments on dark plates.
//
// The sky behind the game is bright orange at dusk and near black at
// night, so every readout sits on a dark plate with a brass edge.
// ALT, SPD and HDG get the big plates in the middle because those
// are the three numbers a player steers by, and they have to stay
// readable even when the screenshot is shrunk to a thumbnail.
// Everything drawn here is read live from the flight model, the
// mission and the weather; the HUD computes nothing of its own
// except distances to the next objective.
var SP = window.SP || {};
SP.Hud = (function () {
  'use strict';

  var PLATE = 'rgba(16,24,28,0.82)';
  var BRASS = '#d9a441', CREAM = '#f7ead2', TEAL = '#39c2b0', RED = '#e4572e';

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function plate(ctx, x, y, w, h) {
    ctx.fillStyle = PLATE;
    roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.65)';
    ctx.lineWidth = 1.5; ctx.stroke();
  }

  // One big centre readout: label, value, unit, stacked.
  function bigReadout(ctx, x, label, value, unit, warn) {
    plate(ctx, x, 18, 168, 80);
    ctx.textAlign = 'center';
    ctx.fillStyle = BRASS; ctx.font = 'bold 15px Verdana';
    ctx.fillText(label, x + 84, 42);
    ctx.fillStyle = warn ? RED : CREAM; ctx.font = 'bold 34px Verdana';
    ctx.fillText(value, x + 84, 76);
    ctx.fillStyle = TEAL; ctx.font = 'bold 11px Verdana';
    ctx.fillText(unit, x + 84, 92);
  }

  // Labelled bar with the value right-aligned over the track.
  // A zero fraction draws no fill at all: an empty damage bar must
  // look empty, not show a red nub that reads as damage taken.
  function bar(ctx, x, y, w, label, frac, color, text) {
    var f = Math.min(1, Math.max(0, frac));
    ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'left';
    ctx.fillStyle = CREAM;
    ctx.fillText(label, x, y - 5);
    ctx.textAlign = 'right';
    ctx.font = 'bold 12px Verdana';
    ctx.fillText(text, x + w, y - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, y, w, 14, 6); ctx.fill();
    if (f > 0.002) {
      ctx.fillStyle = color;
      roundRect(ctx, x, y, Math.max(12, w * f), 14, 6); ctx.fill();
    }
  }

  function pad3(n) { return (n < 10 ? '00' : n < 100 ? '0' : '') + n; }

  // The one line that tells the player what to do next, with the
  // distance to it. Rings first, then the pad or the lane.
  function objectiveLine(s) {
    var f = s.flight, m = s.mission;
    var ring = SP.Missions.nextRing(m);
    if (ring) return 'NEXT RING ' + Math.max(0, Math.round(ring.z - f.z)) + ' m';
    if (m.pad && m.parcel === 'ready') {
      return 'DROP ON PAD ' + Math.max(0, Math.round(m.pad.z - f.z)) + ' m';
    }
    if (m.pad && m.parcel === 'falling') return 'PARCEL FALLING';
    if (m.lane) return 'WATER LANE ' + Math.max(0, Math.round(m.lane.z - f.z)) + ' m';
    return 'ROUTE END AHEAD';
  }

  function draw(ctx, s) {
    var f = s.flight, m = s.mission, w = s.weather;

    // Centre instruments. SPD turns red in a stall, ALT turns red
    // when the water is close enough to matter.
    bigReadout(ctx, 356, 'ALT', String(Math.round(f.y * 3.28)), 'FEET', f.y < 40);
    bigReadout(ctx, 556, 'SPD', String(Math.round(f.speed * 1.94)), 'KNOTS', f.stalled);
    bigReadout(ctx, 756, 'HDG', pad3(SP.Flight.heading(f)) + '°', 'HEADING', false);

    // Left plate: the aircraft's own systems.
    plate(ctx, 18, 18, 252, 196);
    bar(ctx, 36, 58, 216, 'FUEL', f.fuel / f.fuelMax,
      f.fuel < 18 ? RED : BRASS, Math.round(f.fuel) + ' L');
    bar(ctx, 36, 104, 216, 'THROTTLE  Q/E', f.throttle, TEAL,
      Math.round(f.throttle * 100) + '%');
    bar(ctx, 36, 150, 216, 'DAMAGE', f.damage, RED,
      Math.round(f.damage * 100) + '%');
    ctx.textAlign = 'left'; ctx.font = 'bold 14px Verdana';
    ctx.fillStyle = f.engineOn ? TEAL : RED;
    ctx.fillText(f.engineOn ? 'ENGINE RUNNING' : 'ENGINE OUT: GLIDE', 36, 196);

    // Right plate: the mission. Sortie, rings, parcel or lane,
    // score, then wind with its arrow in clear space to the right
    // of the text so the two never draw over each other.
    plate(ctx, 1010, 18, 252, 196);
    ctx.textAlign = 'left';
    ctx.fillStyle = BRASS; ctx.font = 'bold 15px Verdana';
    ctx.fillText(m.sortie.short, 1028, 46);
    ctx.fillStyle = CREAM; ctx.font = 'bold 19px Verdana';
    ctx.fillText('RINGS ' + m.ringsHit + '/' + m.rings.length, 1028, 78);
    if (m.ringsPerfect > 0) {
      ctx.textAlign = 'right'; ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px Verdana';
      ctx.fillText('PERFECT x' + m.ringsPerfect, 1244, 78);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = CREAM; ctx.font = 'bold 15px Verdana';
    ctx.fillText(m.pad ? 'PARCEL: ' + m.parcel.toUpperCase()
      : 'LANE: ' + Math.max(0, Math.round(m.lane.z - f.z)) + ' m', 1028, 106);
    var shownScore = (s.mode === 'fly' || s.mode === 'paused')
      ? s.scoreTotal + m.score : s.scoreTotal;
    ctx.fillText('SCORE ' + shownScore, 1028, 134);

    ctx.fillStyle = TEAL; ctx.font = 'bold 15px Verdana';
    ctx.fillText('WIND ' + Math.abs(w.windKt).toFixed(0) + ' kt', 1028, 166);
    drawWindArrow(ctx, w.windKt, 1158, 1242, 159);

    ctx.fillStyle = CREAM; ctx.font = '12px Verdana';
    ctx.fillText(SP.Weather.label(w) + (s.muted ? '  ·  MUTED' : ''), 1028, 194);

    // Route progress along the bottom centre, objective above it on
    // its own dark pill so it stays readable over the cockpit frame.
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px Verdana';
    var objective = objectiveLine(s);
    var ow = ctx.measureText(objective).width + 36;
    ctx.fillStyle = 'rgba(16,24,28,0.78)';
    roundRect(ctx, 640 - ow / 2, 628, ow, 28, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillText(objective, 640, 648);
    plate(ctx, 356, 664, 568, 44);
    ctx.fillStyle = CREAM; ctx.font = 'bold 12px Verdana';
    ctx.fillText('ROUTE  ' + Math.max(0, Math.round(m.sortie.length - f.z)) + ' m TO GO', 640, 682);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, 372, 690, 536, 8, 3); ctx.fill();
    var routeFrac = Math.min(1, Math.max(0, f.z / m.sortie.length));
    if (routeFrac > 0.002) {
      ctx.fillStyle = BRASS;
      roundRect(ctx, 372, 690, Math.max(10, 536 * routeFrac), 8, 3); ctx.fill();
    }

    drawWarnings(ctx, s);
    drawMessage(ctx, s);

    ctx.fillStyle = 'rgba(247,234,210,0.85)';
    ctx.font = '12px Verdana'; ctx.textAlign = 'left';
    ctx.fillText('W/S pitch · A/D roll · Q/E throttle · SPACE drop · P pause · R restart', 18, 706);
  }

  // Arrow spanning x0..x1 at height y, pointing the way the wind
  // pushes. Kept clear of the WIND text on its left.
  function drawWindArrow(ctx, windKt, x0, x1, y) {
    var dir = windKt >= 0 ? 1 : -1;
    var tailX = dir > 0 ? x0 : x1;
    var headX = dir > 0 ? x1 : x0;
    ctx.strokeStyle = TEAL; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, y); ctx.lineTo(headX, y);
    ctx.lineTo(headX - dir * 14, y - 8);
    ctx.moveTo(headX, y);
    ctx.lineTo(headX - dir * 14, y + 8);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // One warning chip at a time, worst first, flashing gently. It
  // sits above the objective line where the eye already is.
  function drawWarnings(ctx, s) {
    var f = s.flight, text = null;
    if (f.stalled) text = 'STALL: NOSE DOWN, ADD POWER';
    else if (!f.engineOn) text = 'ENGINE OUT: GLIDE TO WATER';
    else if (f.fuel < 18) text = 'LOW FUEL: EASE THE THROTTLE';
    else if (f.damage >= 0.66) text = 'HEAVY DAMAGE: FLY GENTLE';
    if (!text) return;
    if (Math.sin(s.t * 6) < -0.55) return;   // blink, mostly on
    ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
    var tw = ctx.measureText(text).width + 40;
    ctx.fillStyle = 'rgba(120,32,18,0.88)';
    roundRect(ctx, 640 - tw / 2, 596, tw, 36, 10); ctx.fill();
    ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffe9d6';
    ctx.fillText(text, 640, 620);
  }

  // Centre message banner: ring calls, parcel results, briefs.
  function drawMessage(ctx, s) {
    if (!s.message || s.messageT <= 0) return;
    ctx.font = 'bold 30px Verdana'; ctx.textAlign = 'center';
    var tw = Math.min(1180, ctx.measureText(s.message).width + 44);
    ctx.fillStyle = 'rgba(16,24,28,0.75)';
    roundRect(ctx, 640 - tw / 2, 118, tw, 48, 12); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillText(s.message, 640, 152, 1140);
  }

  return {
    draw: draw, plate: plate, roundRect: roundRect,
    BRASS: BRASS, CREAM: CREAM, TEAL: TEAL
  };
})();
