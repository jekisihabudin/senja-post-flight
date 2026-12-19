// SENJA POST renderer: chase view over a dusk archipelago.
//
// One canvas, no images. The world is projected from the corridor
// coordinates the flight model flies in: things ahead shrink toward
// the horizon, things to the side slide out of frame. Palette is
// fixed across the game: dusk orange sky, deep teal sea, wood and
// brass cockpit, and one gold accent reserved for the things the
// player is aiming at, rings, the mail pad, lane lights, drop sight.
//
// Draw order is painter's order: sky, sun, clouds, sea, islands far
// to near, pad and lane, rings, parcel, the aircraft big in frame,
// weather and darkness over everything, cockpit frame, then HUD.
var SP = window.SP || {};
SP.Render = (function () {
  'use strict';
  var W = 1280, H = 720;

  // Corridor point (x, y, z) to screen point, from the aircraft.
  function project(f, x, y, z) {
    var dz = Math.max(1, z - f.z);
    var scale = 980 / (dz + 130);
    var horizon = 318 + f.pitch * 46;
    return {
      x: 640 + (x - f.x) * scale * 1.45,
      y: horizon - (y - f.y) * scale * 1.45,
      scale: scale, dz: dz, horizon: horizon
    };
  }

  function draw(ctx, s) {
    var f = s.flight, m = s.mission, sortie = m.sortie;
    var horizon = 318 + f.pitch * 46;

    drawSky(ctx, s, horizon);
    drawSea(ctx, s, horizon);

    // Islands far to near so nearer ones overlap correctly.
    var islands = SP.Terrain.islandsNear(f.z, 2600)
      .sort(function (a, b) { return b.z - a.z; });
    for (var i = 0; i < islands.length; i++) drawIsland(ctx, s, islands[i]);

    if (m.pad) drawPad(ctx, s);
    if (m.lane) drawLane(ctx, s);
    drawDropSight(ctx, s);
    drawRings(ctx, s);
    if (m.parcel === 'falling') drawParcel(ctx, s);
    drawWake(ctx, s);
    drawPlane(ctx, s);

    if (s.weather.rain > 0) drawRain(ctx, s);
    if (sortie.darkness > 0.3) {
      ctx.fillStyle = 'rgba(6,10,24,' + (sortie.darkness * 0.22) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    drawCockpitFrame(ctx);
    if (s.mode === 'fly' || s.mode === 'paused') SP.Hud.draw(ctx, s);
  }

  function drawSky(ctx, s, horizon) {
    var sortie = s.mission.sortie, f = s.flight;
    var sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
    sky.addColorStop(0, sortie.sky[2]);
    sky.addColorStop(0.55, sortie.sky[1]);
    sky.addColorStop(1, sortie.sky[0]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon + 60);

    if (sortie.darkness > 0.5) drawStars(ctx, s.t);

    // Sun by day, moon by night, low ahead and drifting against the
    // aircraft's sideways motion so the world feels wide.
    var sunX = 640 - f.x * 0.35;
    var sunY = horizon - 92 + sortie.darkness * 46;
    if (sortie.darkness <= 0.5) {
      ctx.fillStyle = 'rgba(255,190,110,0.35)';
      ctx.beginPath(); ctx.arc(sunX, sunY, 78, 0, 7); ctx.fill();
    }
    ctx.fillStyle = sortie.darkness > 0.5 ? '#e8ecf5' : '#ffe3a3';
    ctx.beginPath();
    ctx.arc(sunX, sunY, sortie.darkness > 0.5 ? 30 : 44, 0, 7);
    ctx.fill();
    if (sortie.darkness > 0.5) {           // moon shadow bite
      ctx.fillStyle = sortie.sky[1];
      ctx.beginPath(); ctx.arc(sunX + 13, sunY - 7, 26, 0, 7); ctx.fill();
    }

    drawClouds(ctx, s, horizon);
    if (sortie.darkness < 0.6 && s.weather.rain === 0) drawBirds(ctx, s);
    s._sunX = sunX;   // sea glitter path lines up under the sun
  }

  function drawStars(ctx, t) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (var i = 0; i < 90; i++) {
      var x = SP.Terrain.hash(i * 3) * W;
      var y = SP.Terrain.hash(i * 7) * 260;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t + i));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawClouds(ctx, s, horizon) {
    var dark = s.mission.sortie.darkness > 0.5;
    ctx.fillStyle = dark ? 'rgba(40,52,84,0.55)' : 'rgba(255,214,178,0.42)';
    for (var i = 0; i < 9; i++) {
      var drift = 6 + i * 2;
      var raw = SP.Terrain.hash(i * 17) * 1600 - s.t * drift - s.flight.z * 0.05;
      var x = ((raw % 1600) + 1600) % 1600 - 160;
      var y = 52 + SP.Terrain.hash(i * 23) * Math.max(40, horizon - 150);
      var w = 130 + SP.Terrain.hash(i * 29) * 190;
      blob(ctx, x, y, w, 26 + w * 0.09);
    }
  }

  // Three soft ellipses make one cloud, or one puff of volcano smoke.
  function blob(ctx, x, y, w, h) {
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h / 2, 0, 0, 7);
    ctx.ellipse(x - w * 0.28, y + h * 0.18, w / 3, h / 2.4, 0, 0, 7);
    ctx.ellipse(x + w * 0.3, y + h * 0.15, w / 3.2, h / 2.6, 0, 0, 7);
    ctx.fill();
  }

  // Distant birds heading home across the dusk, two small flocks.
  function drawBirds(ctx, s) {
    ctx.strokeStyle = 'rgba(38,34,52,0.75)';
    ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (var flock = 0; flock < 2; flock++) {
      var baseX = ((s.t * (14 + flock * 6) + flock * 620) % 1500) - 110;
      var baseY = 120 + flock * 64 + Math.sin(s.t * 0.7 + flock) * 8;
      for (var i = 0; i < 5; i++) {
        var x = baseX + (i % 3) * 34 - Math.floor(i / 3) * 18;
        var y = baseY + Math.abs(i - 2) * 9;
        var flap = Math.sin(s.t * 7 + i * 1.3) * 5;
        ctx.beginPath();
        ctx.moveTo(x - 10, y + flap);
        ctx.quadraticCurveTo(x, y - 4, x, y);
        ctx.quadraticCurveTo(x, y - 4, x + 10, y + flap);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
  }

  function drawSea(ctx, s, horizon) {
    var sortie = s.mission.sortie;
    var sea = ctx.createLinearGradient(0, horizon, 0, H);
    sea.addColorStop(0, sortie.sea);
    sea.addColorStop(1, '#0a2e36');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, W, H - horizon);

    // Sun glitter path on the water.
    if (sortie.darkness <= 0.6) {
      ctx.fillStyle = 'rgba(255,196,110,0.30)';
      for (var i = 0; i < 26; i++) {
        var y = horizon + 8 + i * ((H - horizon) / 26);
        var w = 26 + i * 9 + Math.sin(s.t * 3 + i * 1.7) * 16;
        ctx.fillRect(s._sunX - w / 2 + Math.sin(i * 2.3 + s.t) * 9, y, w, 3);
      }
    }

    // Wave lines scrolling toward the viewer sell the speed.
    ctx.strokeStyle = 'rgba(190,235,228,0.28)';
    ctx.lineWidth = 2;
    for (var j = 0; j < 15; j++) {
      var frac = ((j / 15) + ((s.flight.z * 0.0016) % (1 / 15))) % 1;
      var wy = horizon + Math.pow(frac, 1.7) * (H - horizon);
      ctx.beginPath();
      for (var x = 0; x <= W; x += 64) {
        var yy = wy + Math.sin(x * 0.02 + s.t * 2 + j) * 2.5 * frac;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  function drawIsland(ctx, s, isl) {
    var f = s.flight;
    var base = project(f, isl.x, 0, isl.z);
    if (base.dz < 30 || base.x < -700 || base.x > W + 700) return;
    var w = isl.width * base.scale * 1.45;
    var h = isl.height * base.scale * 1.45;
    if (w < 6) return;
    var dark = s.mission.sortie.darkness;

    ctx.fillStyle = dark > 0.5 ? '#17382f' : '#2e6b4f';
    ctx.beginPath();
    ctx.moveTo(base.x - w / 2, base.y);
    ctx.quadraticCurveTo(base.x - w * 0.22, base.y - h, base.x, base.y - h * 1.12);
    ctx.quadraticCurveTo(base.x + w * 0.3, base.y - h * 0.82, base.x + w / 2, base.y);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = dark > 0.5 ? '#c9a86a' : '#e8cf9a';   // sand rim
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, w / 2, Math.max(2, h * 0.09), 0, 0, 7);
    ctx.fill();

    var u = Math.max(0.35, base.scale * 1.45);   // detail unit
    if (isl.kind === 0) drawLighthouse(ctx, base.x, base.y - h * 0.95, u, s.t);
    else if (isl.kind === 1 || isl.kind === 4) drawStiltVillage(ctx, base.x, base.y, w, u, dark);
    else if (isl.kind === 3) {
      ctx.fillStyle = 'rgba(240,240,240,0.5)';
      blob(ctx, base.x + 14 * u, base.y - h * 1.25, 60 * u, 20 * u);
    } else drawPalms(ctx, base.x, base.y - h * 0.35, w, u);

    if (w > 150 && base.dz < 1500 && base.y < 648) {
      ctx.fillStyle = 'rgba(247,234,210,0.92)';
      ctx.font = 'bold ' + Math.round(13 * u + 6) + 'px Verdana';
      ctx.textAlign = 'center';
      // Keep the name on screen even when the island is half out
      // of frame; a clipped name looks like a bug, not a place.
      var nameX = Math.max(105, Math.min(W - 105, base.x));
      ctx.fillText(isl.name, nameX, base.y + 24 * u);
    }
  }

  function drawLighthouse(ctx, x, y, u, t) {
    ctx.fillStyle = '#f3ede0';
    ctx.fillRect(x - 7 * u, y - 52 * u, 14 * u, 52 * u);
    ctx.fillStyle = '#c6452c';
    ctx.fillRect(x - 7 * u, y - 42 * u, 14 * u, 9 * u);
    ctx.fillRect(x - 7 * u, y - 24 * u, 14 * u, 9 * u);
    ctx.fillStyle = '#263238';
    ctx.fillRect(x - 9 * u, y - 62 * u, 18 * u, 11 * u);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x, y - 56 * u, 5 * u, 0, 7); ctx.fill();
    var sweep = Math.sin(t * 0.9) * 0.7;
    ctx.fillStyle = 'rgba(255,209,102,0.20)';
    ctx.beginPath();
    ctx.moveTo(x, y - 56 * u);
    ctx.lineTo(x + Math.sin(sweep) * 190 * u, y - 20 * u);
    ctx.lineTo(x + Math.sin(sweep + 0.22) * 190 * u, y + 26 * u);
    ctx.closePath(); ctx.fill();
  }

  function drawStiltVillage(ctx, x, y, w, u, dark) {
    for (var i = -2; i <= 2; i++) {
      var hx = x + i * w * 0.16, hw = 30 * u, hh = 20 * u;
      ctx.strokeStyle = '#5a4230';
      ctx.lineWidth = Math.max(1, 2.4 * u);
      ctx.beginPath();
      ctx.moveTo(hx - hw / 3, y); ctx.lineTo(hx - hw / 3, y - hh);
      ctx.moveTo(hx + hw / 3, y); ctx.lineTo(hx + hw / 3, y - hh);
      ctx.stroke();
      ctx.fillStyle = '#8a6844';
      ctx.fillRect(hx - hw / 2, y - hh - 14 * u, hw, 15 * u);
      ctx.fillStyle = '#6e3b2a';
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.62, y - hh - 13 * u);
      ctx.lineTo(hx, y - hh - 27 * u);
      ctx.lineTo(hx + hw * 0.62, y - hh - 13 * u);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark > 0.3 ? '#ffd166' : '#ffe9b8';   // lit window
      ctx.fillRect(hx - 3.5 * u, y - hh - 10 * u, 7 * u, 7 * u);
    }
  }

  function drawPalms(ctx, x, y, w, u) {
    ctx.strokeStyle = '#1e4d36';
    ctx.lineWidth = Math.max(1.4, 3 * u);
    ctx.lineCap = 'round';
    for (var i = -2; i <= 2; i++) {
      var px = x + i * w * 0.17, ph = (34 + (i + 2) * 6) * u;
      var topX = px + 13 * u, topY = y + 18 * u - ph;
      ctx.beginPath();
      ctx.moveTo(px, y + 18 * u);
      ctx.quadraticCurveTo(px + 7 * u, y + 18 * u - ph * 0.6, topX, topY);
      ctx.stroke();
      for (var j = 0; j < 5; j++) {
        var a = -0.4 - j * 0.55;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(
          topX + Math.cos(a) * 22 * u, topY - 8 * u + Math.sin(a) * 12 * u,
          topX + Math.cos(a) * 34 * u, topY + 6 * u + Math.sin(a) * 18 * u);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
  }

  function drawRings(ctx, s) {
    var f = s.flight, m = s.mission;
    var next = SP.Missions.nextRing(m);
    var rings = m.rings.slice().sort(function (a, b) { return b.z - a.z; });
    rings.forEach(function (ring) {
      if (ring.state !== 'open' || ring.z < f.z - 5) return;
      var p = project(f, ring.liveX, ring.y, ring.z);
      if (p.dz < 12 || p.dz > 2400) return;
      var r = ring.r * p.scale * 1.45;
      var isNext = ring === next;

      if (isNext) {   // dashed guide from the aircraft to the ring
        ctx.strokeStyle = 'rgba(255,209,102,0.55)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 12]);
        ctx.beginPath();
        ctx.moveTo(640, 452); ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
        // Soft glow so the target ring reads at thumbnail size.
        ctx.fillStyle = 'rgba(255,209,102,' + (0.10 + 0.05 * Math.sin(s.t * 4)) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.18, 0, 7); ctx.fill();
      }

      ctx.strokeStyle = isNext ? '#ffd166' : 'rgba(255,190,90,0.75)';
      ctx.lineWidth = Math.max(3, r * 0.09);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(1.5, r * 0.03);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.88, 0, 7); ctx.stroke();

      // The perfect zone: thread the middle for the bonus.
      if (r > 20) {
        ctx.strokeStyle = 'rgba(255,243,196,0.65)';
        ctx.lineWidth = Math.max(1.2, r * 0.025);
        ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.45, 0, 7); ctx.stroke();
        ctx.setLineDash([]);
      }

      for (var i = 0; i < 8; i++) {   // rim lights, turning
        var a = i * Math.PI / 4 + s.t * (isNext ? 1.4 : 0.4);
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r,
          Math.max(2, r * 0.045), 0, 7);
        ctx.fill();
      }

      if (isNext && r > 26) {
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
        // Above the ring normally; below it when the top would hide
        // behind the HUD plates or the message banner.
        var labelY = p.y - r - 14;
        if (labelY < 218) labelY = p.y + r + 26;
        ctx.fillText('RING ' + Math.round(p.dz) + ' m', p.x, labelY);
      }
    });
  }

  function drawPad(ctx, s) {
    var m = s.mission;
    var p = project(s.flight, m.pad.x, 4, m.pad.z);
    if (p.dz < 20 || p.dz > 2400) return;
    var w = m.pad.r * 2 * p.scale * 1.45;
    ctx.fillStyle = '#7a5a38';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w / 2, w * 0.16, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.36, w * 0.11, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.16, w * 0.05, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold ' + Math.max(11, Math.round(w * 0.09)) + 'px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText('MAIL PAD', p.x, p.y - w * 0.2);
  }

  // Where the parcel would land if dropped now, from the same
  // integrator that flies the real drop. Gold while it would miss,
  // green once the sight sits on the pad: press Space then.
  function drawDropSight(ctx, s) {
    var m = s.mission, f = s.flight;
    if (!m.pad || m.parcel !== 'ready') return;
    if (m.pad.z - f.z > 1700 || m.pad.z - f.z < -200) return;
    var land = SP.Missions.predictParcel(m, f, s.weather.windKt);
    if (!land) return;
    var p = project(f, land.x, 8, land.z);
    if (p.dz < 15 || p.dz > 2400) return;
    var dx = land.x - m.pad.x, dz = (land.z - m.pad.z) * 0.35;
    var onPad = Math.sqrt(dx * dx + dz * dz) <= m.pad.r;
    var r = Math.max(9, 26 * p.scale * 1.45);
    ctx.strokeStyle = onPad ? '#3dff7a' : 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.36, 0, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.6, p.y); ctx.lineTo(p.x + r * 0.6, p.y);
    ctx.moveTo(p.x, p.y - r * 0.36); ctx.lineTo(p.x, p.y + r * 0.36);
    ctx.stroke();
  }

  function drawLane(ctx, s) {
    var m = s.mission, f = s.flight;
    for (var i = 0; i < 9; i++) {
      var z = m.lane.z + i * 78;
      [-1, 1].forEach(function (side) {
        var p = project(f, m.lane.x + side * m.lane.width / 2, 3, z);
        if (p.dz < 15 || p.dz > 2400) return;
        var r = Math.max(2.5, 7 * p.scale * 1.45);
        ctx.fillStyle = 'rgba(255,209,102,0.25)';
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 7); ctx.fill();
        ctx.fillStyle = i % 2 ? '#ffd166' : '#7ef0d4';
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      });
    }
    var label = project(f, m.lane.x, 26, m.lane.z);
    if (label.dz > 20 && label.dz < 2400) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 19px Verdana'; ctx.textAlign = 'center';
      ctx.fillText('WATER LANE ' + Math.round(label.dz) + ' m', label.x, label.y - 30);
    }
  }

  // The falling parcel under its little parachute.
  function drawParcel(ctx, s) {
    var m = s.mission;
    var p = project(s.flight, m.parcelX, m.parcelY, m.parcelZ);
    var u = Math.max(0.4, p.scale * 1.45);
    ctx.fillStyle = '#e0653a';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 16 * u, 20 * u, 9 * u, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247,234,210,0.85)';
    ctx.lineWidth = Math.max(1, 1.4 * u);
    ctx.beginPath();
    ctx.moveTo(p.x - 19 * u, p.y - 16 * u); ctx.lineTo(p.x - 6 * u, p.y - 4 * u);
    ctx.moveTo(p.x + 19 * u, p.y - 16 * u); ctx.lineTo(p.x + 6 * u, p.y - 4 * u);
    ctx.stroke();
    ctx.fillStyle = '#c98f4e';
    ctx.fillRect(p.x - 9 * u, p.y - 7 * u, 18 * u, 14 * u);
    ctx.strokeStyle = '#7a5226';
    ctx.strokeRect(p.x - 9 * u, p.y - 7 * u, 18 * u, 14 * u);
  }

  // Spray and wake when the floats skim close to the water: the
  // clearest height cue on the night landing.
  function drawWake(ctx, s) {
    var f = s.flight;
    if (f.y > 58) return;
    var p = project(f, f.x, 0, f.z + 46);
    var strength = 1 - f.y / 58;
    ctx.strokeStyle = 'rgba(220,245,240,' + (0.16 + strength * 0.4) + ')';
    ctx.lineWidth = 2.5;
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + i * 9, 60 + i * 46 + Math.sin(s.t * 5 + i) * 6,
        9 + i * 5, 0, 0, 7);
      ctx.stroke();
    }
  }

  function drawPlane(ctx, s) {
    var f = s.flight;
    // Buffet shake: stall and damage are visible, not just numbers.
    var shakeX = Math.sin(s.t * 47) * f.buffet * 4;
    var shakeY = Math.cos(s.t * 53) * f.buffet * 3;
    var cx = 640 + f.roll * 54 + shakeX;
    var cy = 478 - f.pitch * 34 + Math.sin(s.t * 1.45) * 3 + shakeY;

    if (f.damage > 0.35) drawSmoke(ctx, s, cx, cy);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(f.roll * 0.42);

    ctx.fillStyle = '#b84a2e';           // wing underside in shadow
    wing(ctx, -1); wing(ctx, 1);
    ctx.fillStyle = '#e0653a';           // lit wing top
    ctx.beginPath();
    ctx.moveTo(-252, -38); ctx.lineTo(252, -38);
    ctx.lineTo(228, -58); ctx.lineTo(-228, -58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7ead2';
    ctx.fillRect(-252, -44, 504, 6);

    var body = ctx.createLinearGradient(-46, 0, 46, 0);
    body.addColorStop(0, '#c8552f');
    body.addColorStop(0.5, '#f0834f');
    body.addColorStop(1, '#b84a2e');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 6, 47, 86, 0, 0, 7); ctx.fill();

    ctx.fillStyle = '#17323e';           // canopy glass
    ctx.beginPath(); ctx.ellipse(0, -46, 31, 34, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(126,240,212,0.85)';
    ctx.beginPath(); ctx.ellipse(-9, -40, 7, 10, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';           // instrument glow
    [-16, 0, 16].forEach(function (dx) {
      ctx.beginPath(); ctx.arc(dx, -24, 3.4, 0, 7); ctx.fill();
    });

    ctx.fillStyle = '#e0653a';           // tail fin and stabilisers
    ctx.beginPath();
    ctx.moveTo(0, 58); ctx.lineTo(-13, 116); ctx.lineTo(13, 116);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-96, 96); ctx.lineTo(96, 96);
    ctx.lineTo(80, 80); ctx.lineTo(-80, 80);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7ead2';
    ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('POST', 0, 18);

    ctx.fillStyle = '#c98f4e';           // mail sacks strapped on
    ctx.beginPath(); ctx.ellipse(-30, 34, 17, 22, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(30, 34, 17, 22, -0.3, 0, 7); ctx.fill();

    ctx.strokeStyle = '#5a4230';         // floats and struts
    ctx.lineWidth = 6;
    [-72, 72].forEach(function (dx) {
      ctx.beginPath();
      ctx.moveTo(dx * 0.45, 44); ctx.lineTo(dx, 96);
      ctx.stroke();
      ctx.fillStyle = '#8a4a2c';
      ctx.beginPath(); ctx.ellipse(dx, 112, 17, 44, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f7ead2';
      ctx.fillRect(dx - 17, 96, 34, 6);
    });

    navLight(ctx, -252, -46, '#ff4d4d'); // red left, green right,
    navLight(ctx, 252, -46, '#3dff7a');  // white tail, always lit
    navLight(ctx, 0, 116, '#ffffff');

    ctx.strokeStyle = 'rgba(255,255,255,0.20)';   // prop wash
    ctx.lineWidth = 3;
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 128 + i * 15,
        34 + i * 17 + Math.sin(f.propAngle + i) * 4, 7 + i * 3, 0, 0, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Damage smoke trailing from the engine, thicker as damage grows.
  function drawSmoke(ctx, s, cx, cy) {
    var f = s.flight;
    for (var i = 0; i < 7; i++) {
      var age = ((s.t * 1.6 + i / 7) % 1);
      var x = cx + Math.sin(i * 2.4 + s.t * 3) * 8 - f.roll * 30 * age;
      var y = cy - 30 + age * 120;
      var r = 7 + age * 30 * f.damage;
      ctx.fillStyle = 'rgba(52,48,48,' + (0.34 * (1 - age) * f.damage + 0.05) + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  }

  function wing(ctx, side) {
    ctx.beginPath();
    ctx.moveTo(side * 30, -30); ctx.lineTo(side * 258, -34);
    ctx.lineTo(side * 252, -16); ctx.lineTo(side * 34, -8);
    ctx.closePath(); ctx.fill();
  }

  function navLight(ctx, x, y, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawRain(ctx, s) {
    ctx.strokeStyle = 'rgba(200,225,245,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < 130; i++) {
      var x = (SP.Terrain.hash(i * 31) * 1400 + s.t * 260) % 1400 - 60;
      var y = (SP.Terrain.hash(i * 37) * 760 + s.t * 780) % 760 - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26);
    }
    ctx.stroke();
  }

  // Wood and brass lower frame: identity, kept clear of the plates.
  function drawCockpitFrame(ctx) {
    var grad = ctx.createLinearGradient(0, 640, 0, 720);
    grad.addColorStop(0, 'rgba(90,58,32,0)');
    grad.addColorStop(1, 'rgba(74,46,24,0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 640, W, 80);
    ctx.fillStyle = 'rgba(217,164,65,0.9)';
    ctx.fillRect(0, 640, W, 3);
    [-1, 1].forEach(function (side) {
      var x = side < 0 ? 0 : W;
      ctx.fillStyle = 'rgba(74,46,24,0.55)';
      ctx.beginPath();
      ctx.moveTo(x, 470);
      ctx.lineTo(x - side * 64, 720);
      ctx.lineTo(x, 720);
      ctx.closePath(); ctx.fill();
    });
  }

  return { draw: draw, project: project };
})();
