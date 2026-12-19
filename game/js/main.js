// SENJA POST main loop and state machine: title, fly, hangar between
// sorties, debrief flight recorder, pause and crash recovery. The
// ?shot= presets place the real simulation in a named state for
// screenshots; the debrief preset flies all three sorties on
// autopilot through the same model a player flies, so its scores and
// landing grade are computed, never typed in.
var SP = window.SP || {};
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  SP.Input.init(canvas);

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    canvas.style.width = Math.floor(1280 * scale) + 'px';
    canvas.style.height = Math.floor(720 * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas); fitCanvas();

  var s = {
    mode: 'title', sortieIndex: 0, flight: null, mission: null, weather: null,
    refit: SP.Hangar.apply(null, 1), refitName: 'Standard rig', refitChoice: null,
    scoreTotal: 0, results: [], landingGrade: null,
    message: '', messageT: 0, t: 0, muted: false, frozen: false, crashReason: ''
  };

  function startSortie(index, refitChoice) {
    var sortie = SP.Missions.SORTIES[index];
    s.sortieIndex = index;
    s.refitChoice = refitChoice;
    s.landingGrade = null;
    s.refit = SP.Hangar.apply(refitChoice, sortie.fuelScale);
    s.refitName = s.refit.name;
    s.flight = SP.Flight.create(s.refit);
    s.mission = SP.Missions.build(sortie);
    s.weather = SP.Weather.create(sortie);
    s.mode = 'fly'; s.crashReason = '';
    say(sortie.name + ': ' + sortie.brief, 4.2);
  }
  function say(text, seconds) { s.message = text; s.messageT = seconds || 2.4; }

  function finishSortie(outcome) {
    var m = s.mission, f = s.flight;
    var fuelBonus = outcome === 'crash' ? 0 : Math.min(150, Math.round(f.fuel * 1.5));
    m.score += fuelBonus;
    var detail = 'Rings ' + m.ringsHit + '/' + m.rings.length +
      (m.pad ? ' · parcel ' + m.parcelScore + ' pts' : '') +
      ' · fuel bonus ' + fuelBonus + ' · ' + s.refitName +
      (outcome === 'forced' ? ' · forced water landing' : '');
    if (s.landingGrade && m.sortie.landing) {
      detail += ' · landing grade ' + s.landingGrade.letter;
    }
    s.results.push({
      name: m.sortie.name, score: m.score,
      medal: SP.Missions.medal(m.score, SP.Missions.maxScore(m)), detail: detail
    });
    s.scoreTotal += m.score;
    s.message = ''; s.messageT = 0;
    if (s.sortieIndex >= SP.Missions.SORTIES.length - 1) s.mode = 'debrief';
    else { s.sortieIndex++; s.mode = 'hangar'; }
  }

  function touchdown() {
    var m = s.mission, f = s.flight;
    SP.Audio.splash();
    if (f.speed > 86 || f.vy < -30) {
      s.crashReason = 'Hit the water too hard at ' + Math.round(f.speed * 1.94) + ' knots.';
      s.mode = 'crashed';
    } else if (m.sortie.landing && f.z > m.lane.z - 160 &&
               Math.abs(f.x - m.lane.x) <= m.lane.width * 0.75) {
      s.landingGrade = SP.LandingGrader.grade({
        vy: f.vy, x: f.x, laneX: m.lane.x, speed: f.speed
      });
      m.score += s.landingGrade.points;
      say('Touchdown: grade ' + s.landingGrade.letter, 3);
      finishSortie('landed');
    } else {
      say('Forced water landing. Mail kept dry.', 3);
      finishSortie('forced');
    }
  }

  function stepFly(dt, input) {
    var f = s.flight, m = s.mission;
    SP.Weather.step(s.weather, dt);
    SP.Flight.step(f, input, dt, s.weather.windKt, s.refit);
    var events = SP.Missions.step(m, f, s.t);
    if (f.y <= 8.5 && f.z > 240) { touchdown(); if (s.mode !== 'fly') return; }
    events.forEach(function (ev) {
      if (ev === 'ring') { SP.Audio.ring(); say('Clean ring! ' + m.ringsHit + '/' + m.rings.length, 1.6); }
      if (ev === 'clip') { SP.Audio.clip(); say('Clipped the ring: damage ' + Math.round(f.damage * 100) + '%', 2); }
      if (ev === 'miss') say('Ring missed. Next one ahead.', 1.6);
      if (ev === 'drop') {
        SP.Audio.drop();
        say(m.parcelScore > 0 ? 'Parcel on the pad: +' + m.parcelScore : 'Parcel in the sea. No points.', 2.4);
      }
      if (ev === 'end') {
        if (m.sortie.landing && !s.landingGrade) {
          // Flew past the lane without touching down: graded on the
          // actual height, offset and speed at the route end, and the
          // altitude itself earns nothing.
          s.landingGrade = SP.LandingGrader.grade({ vy: f.vy, x: f.x, laneX: m.lane.x, speed: f.speed });
          if (f.y > 30) s.landingGrade = { points: 0, letter: 'D', note: 'Never landed. The mail flies on.' };
          m.score += s.landingGrade.points;
        }
        finishSortie('complete');
      }
    });
    if (s.mode === 'fly' && f.y <= 8.5 && f.z > 240) touchdown();
    if (s.mode === 'fly' && f.damage >= 1) {
      s.crashReason = 'Damage reached 100%. The old girl needs the hangar.';
      s.mode = 'crashed';
    }
    SP.Audio.engine(f.throttle, f.engineOn && s.mode === 'fly');
  }

  // Steering used only by screenshot presets; a player flies by hand.
  function autopilotInput() {
    var f = s.flight, m = s.mission, tx = 0, ty = 140;
    var ring = null, i;
    for (i = 0; i < m.rings.length; i++) if (m.rings[i].state === 'open') { ring = m.rings[i]; break; }
    if (ring) { tx = ring.liveX !== undefined ? ring.liveX : ring.x; ty = ring.y; }
    else if (m.pad && m.parcel === 'ready') { tx = m.pad.x; ty = 120; }
    else if (m.lane) {
      tx = m.lane.x;
      ty = f.z > m.lane.z - 1100 ? Math.max(7, 118 - (f.z - (m.lane.z - 1100)) * 0.16) : 118;
    }
    if (m.pad && m.parcel === 'ready' && Math.abs(f.z - (m.pad.z - 130)) < 26) {
      SP.Missions.dropParcel(m, f);
    }
    var targetThrottle = (m.lane && f.z > m.lane.z - 900) ? 0.22 : 0.62;
    return {
      pitch: SP.Flight.clamp((ty - f.y) / 34, -1, 1),
      roll: SP.Flight.clamp((tx - f.x) / 52, -1, 1),
      throttleDelta: f.throttle < targetThrottle - 0.04 ? 1 : f.throttle > targetThrottle + 0.04 ? -1 : 0
    };
  }
  function fastForward(seconds) {
    var steps = Math.floor(seconds / 0.05), i;
    for (i = 0; i < steps && s.mode === 'fly'; i++) { s.t += 0.05; stepFly(0.05, autopilotInput()); }
  }

  function resetGame() {
    s.scoreTotal = 0; s.results = []; s.landingGrade = null;
    startSortie(0, null);
  }

  // Screenshot presets: real states of the real simulation.
  var shot = new URLSearchParams(window.location.search).get('shot');
  startSortie(0, null); s.mode = 'title';
  if (shot === 'play') {
    resetGame(); fastForward(9.2); s.frozen = true;
    say('RING AHEAD: W/S pitch, A/D roll', 99);
  } else if (shot === 'storm') {
    s.scoreTotal = 0; s.results = []; startSortie(1, SP.Hangar.REFITS[0]);
    fastForward(21); s.frozen = true;
    say('STORM GAP: crosswind, fuel tight', 99);
  } else if (shot === 'hangar') {
    resetGame(); fastForward(400);
    if (s.mode === 'fly') finishSortie('complete');
    s.frozen = true;
  } else if (shot === 'debrief') {
    resetGame();
    var guard = 0;
    while (s.mode !== 'debrief' && guard++ < 8) {
      if (s.mode === 'fly') fastForward(400);
      else if (s.mode === 'hangar') startSortie(s.sortieIndex, SP.Hangar.REFITS[s.sortieIndex % 3]);
      else if (s.mode === 'crashed') { s.mode = 'fly'; s.flight.y = 120; s.flight.damage = 0.4; }
      else break;
    }
    s.frozen = true;
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!s.frozen) {
      s.t += dt;
      if (s.messageT > 0) s.messageT -= dt;
      var click = SP.Input.takeClick();
      if (SP.Input.wasPressed('m')) { s.muted = SP.Audio.toggleMute(); }
      if (s.mode === 'title') {
        if (SP.Input.wasPressed('enter') || SP.Screens.hit(click, SP.Screens.START_BTN)) resetGame();
      } else if (s.mode === 'fly') {
        if (SP.Input.wasPressed('p') || SP.Input.wasPressed('escape')) { s.mode = 'paused'; SP.Audio.engine(0, false); }
        else if (SP.Input.wasPressed('r')) startSortie(s.sortieIndex, s.refitChoice);
        else {
          if (SP.Input.wasPressed(' ')) {
            if (SP.Missions.dropParcel(s.mission, s.flight)) say('Parcel away!', 1.6);
            else if (s.mission.pad) say('No parcel ready.', 1.4);
          }
          stepFly(dt, SP.Input.axes());
        }
      } else if (s.mode === 'paused') {
        if (SP.Input.wasPressed('p') || SP.Input.wasPressed('escape')) s.mode = 'fly';
        else if (SP.Input.wasPressed('r')) startSortie(s.sortieIndex, s.refitChoice);
      } else if (s.mode === 'hangar') {
        var pick = -1, i;
        for (i = 0; i < 3; i++) {
          if (SP.Input.wasPressed(String(i + 1)) || SP.Screens.hit(click, SP.Screens.REFIT_BTNS[i])) pick = i;
        }
        if (pick >= 0) startSortie(s.sortieIndex, SP.Hangar.REFITS[pick]);
      } else if (s.mode === 'debrief') {
        if (SP.Input.wasPressed('enter') || SP.Screens.hit(click, SP.Screens.DEBRIEF_BTN)) resetGame();
      } else if (s.mode === 'crashed') {
        if (SP.Input.wasPressed('r') || SP.Input.wasPressed('enter')) startSortie(s.sortieIndex, s.refitChoice);
      }
      SP.Input.clearPressed();
    }
    SP.Render.draw(ctx, s);
    if (s.mode === 'title') SP.Screens.title(ctx, s);
    else if (s.mode === 'hangar') SP.Screens.hangar(ctx, s);
    else if (s.mode === 'debrief') SP.Screens.debrief(ctx, s);
    else if (s.mode === 'paused') SP.Screens.paused(ctx);
    else if (s.mode === 'crashed') {
      ctx.fillStyle = 'rgba(10,20,28,0.55)'; ctx.fillRect(0, 0, 1280, 720);
      ctx.textAlign = 'center'; ctx.fillStyle = '#f7ead2';
      ctx.font = 'bold 54px Verdana'; ctx.fillText('DOWN IN THE SEA', 640, 320);
      ctx.font = '21px Verdana'; ctx.fillText(s.crashReason, 640, 368);
      ctx.fillText('Press R to fly this sortie again. The mail waits for no one.', 640, 408);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.SENJA_POST_STATE = s; // read by local playtest checks
})();
