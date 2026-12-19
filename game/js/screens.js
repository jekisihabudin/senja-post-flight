// Title, hangar and flight-recorder debrief screens, drawn over the
// live scene so the aircraft and archipelago stay in frame. Buttons
// are real: click targets match the drawn rectangles exactly.
var SP = window.SP || {};
SP.Screens = (function () {
  'use strict';
  var BRASS = '#d9a441', CREAM = '#f7ead2', TEAL = '#39c2b0';
  var START_BTN = { x: 490, y: 520, w: 300, h: 62 };
  var REFIT_BTNS = [0, 1, 2].map(function (i) { return { x: 190 + i * 320, y: 400, w: 280, h: 150 }; });
  var DEBRIEF_BTN = { x: 490, y: 528, w: 300, h: 56 };

  function shade(ctx) { ctx.fillStyle = 'rgba(10,20,28,0.45)'; ctx.fillRect(0, 0, 1280, 720); }
  function button(ctx, b, label, sub) {
    ctx.fillStyle = '#17323e'; SP.Hud.roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = BRASS; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = CREAM; ctx.font = 'bold 25px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(label, b.x + b.w / 2, b.y + (sub ? 34 : b.h / 2 + 9));
    if (sub) { ctx.fillStyle = TEAL; ctx.font = '15px Verdana'; ctx.fillText(sub, b.x + b.w / 2, b.y + 62); }
  }
  function title(ctx, s) {
    shade(ctx);
    ctx.textAlign = 'center';
    ctx.fillStyle = BRASS; ctx.font = 'bold 84px Verdana';
    ctx.fillText('SENJA POST', 640, 168);
    ctx.fillStyle = CREAM; ctx.font = 'bold 30px Verdana';
    ctx.fillText('Archipelago Mail Run', 640, 214);
    ctx.font = '19px Verdana';
    ctx.fillText('Fly the mail seaplane through three sorties before the night storm closes the route.', 640, 262);
    ctx.fillText('Rings, a parcel drop, crosswind, tight fuel and a graded night water landing.', 640, 292);
    // Sortie cards.
    SP.Missions.SORTIES.forEach(function (sortie, i) {
      var x = 190 + i * 320;
      SP.Hud.plate(ctx, x, 330, 280, 132);
      ctx.fillStyle = BRASS; ctx.font = 'bold 19px Verdana';
      ctx.fillText(sortie.name, x + 140, 364);
      ctx.fillStyle = CREAM; ctx.font = '14.5px Verdana';
      wrap(ctx, sortie.brief, x + 140, 392, 244, 20);
    });
    button(ctx, START_BTN, 'START SORTIE 1', 'or press Enter');
    ctx.fillStyle = CREAM; ctx.font = '16px Verdana';
    ctx.fillText('W/S pitch · A/D roll · Q/E throttle · SPACE drop parcel · P pause · R restart · M mute', 640, 636);
  }
  function hangar(ctx, s) {
    shade(ctx);
    ctx.textAlign = 'center';
    ctx.fillStyle = BRASS; ctx.font = 'bold 52px Verdana';
    ctx.fillText('HANGAR REFIT', 640, 150);
    ctx.fillStyle = CREAM; ctx.font = '21px Verdana';
    var last = s.results[s.results.length - 1];
    ctx.fillText(last ? (last.name + ' flown: ' + last.score + ' pts, medal ' + last.medal) : '', 640, 196);
    ctx.fillText('Next: ' + SP.Missions.SORTIES[s.sortieIndex].name + '. Pick one refit (keys 1, 2, 3 or click).', 640, 232);
    ctx.fillText(SP.Missions.SORTIES[s.sortieIndex].brief, 640, 264);
    SP.Hangar.REFITS.forEach(function (refit, i) {
      var b = REFIT_BTNS[i];
      button(ctx, b, refit.key + '  ' + refit.name, refit.desc);
      ctx.fillStyle = CREAM; ctx.font = '15px Verdana';
      ctx.fillText('Fuel ' + SP.Hangar.apply(refit, SP.Missions.SORTIES[s.sortieIndex].fuelScale).fuel + ' L this sortie', b.x + b.w / 2, b.y + 98);
      ctx.fillText('Power x' + refit.power + ' · Agility x' + refit.agility, b.x + b.w / 2, b.y + 124);
    });
    ctx.font = '16px Verdana';
    ctx.fillText('Every refit changes the flight model. Choose for the weather ahead.', 640, 620);
  }
  function debrief(ctx, s) {
    shade(ctx);
    SP.Hud.plate(ctx, 330, 92, 620, 520);
    ctx.textAlign = 'center';
    ctx.fillStyle = BRASS; ctx.font = 'bold 42px Verdana';
    ctx.fillText('FLIGHT RECORDER', 640, 156);
    ctx.fillStyle = CREAM; ctx.font = '18px Verdana';
    ctx.fillText('Senja Post evening route, complete.', 640, 190);
    var y = 244;
    s.results.forEach(function (r) {
      ctx.textAlign = 'left'; ctx.fillStyle = CREAM; ctx.font = 'bold 19px Verdana';
      ctx.fillText(r.name, 386, y);
      ctx.textAlign = 'right'; ctx.fillStyle = BRASS;
      ctx.fillText(r.score + ' pts · ' + r.medal, 894, y);
      ctx.textAlign = 'left'; ctx.fillStyle = TEAL; ctx.font = '15px Verdana';
      ctx.fillText(r.detail, 386, y + 26);
      y += 74;
    });
    ctx.textAlign = 'center'; ctx.fillStyle = CREAM; ctx.font = 'bold 30px Verdana';
    ctx.fillText('TOTAL ' + s.scoreTotal + ' pts', 640, y + 18);
    if (s.landingGrade) {
      ctx.fillStyle = BRASS; ctx.font = 'bold 24px Verdana';
      ctx.fillText('Night landing grade ' + s.landingGrade.letter + ': ' + s.landingGrade.note, 640, y + 58);
    }
    button(ctx, DEBRIEF_BTN, 'FLY AGAIN (Enter)');
  }
  function paused(ctx) {
    shade(ctx); ctx.textAlign = 'center';
    ctx.fillStyle = CREAM; ctx.font = 'bold 56px Verdana'; ctx.fillText('PAUSED', 640, 340);
    ctx.font = '20px Verdana'; ctx.fillText('P or Esc to resume · R to restart this sortie', 640, 392);
  }
  function wrap(ctx, text, cx, y, maxWidth, lineHeight) {
    var words = text.split(' '), line = '', yy = y;
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { ctx.fillText(line, cx, yy); yy += lineHeight; line = word; }
      else line = test;
    });
    if (line) ctx.fillText(line, cx, yy);
  }
  function hit(click, b) {
    return click && click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h;
  }
  return { title: title, hangar: hangar, debrief: debrief, paused: paused,
    START_BTN: START_BTN, REFIT_BTNS: REFIT_BTNS, DEBRIEF_BTN: DEBRIEF_BTN, hit: hit };
})();
