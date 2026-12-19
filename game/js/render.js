// Chase-view renderer: dusk-to-night sky, sun path on the sea,
// layered islands with lighthouse / stilt houses / palms, gold target
// rings ahead, pier pad, buoy landing lane and the mail seaplane big
// in frame with lit nav lights. Palette: dusk orange, deep teal sea,
// wood-and-brass cockpit, one gold accent for rings and lane lights.
var SP = window.SP || {};
SP.Render = (function () {
  'use strict';
  var W = 1280, H = 720;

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
    // Sky.
    var sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
    sky.addColorStop(0, sortie.sky[2]); sky.addColorStop(0.55, sortie.sky[1]);
    sky.addColorStop(1, sortie.sky[0]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 60);
    if (sortie.darkness > 0.5) drawStars(ctx, s.t);
    // Sun or moon low ahead.
    var sunX = 640 - f.x * 0.35, sunY = horizon - 92 + sortie.darkness * 46;
    ctx.fillStyle = sortie.darkness > 0.5 ? '#e8ecf5' : '#ffe3a3';
    ctx.beginPath(); ctx.arc(sunX, sunY, sortie.darkness > 0.5 ? 30 : 44, 0, 7); ctx.fill();
    if (sortie.darkness <= 0.5) {
      ctx.fillStyle = 'rgba(255,190,110,0.35)';
      ctx.beginPath(); ctx.arc(sunX, sunY, 78, 0, 7); ctx.fill();
    }
    drawClouds(ctx, s, horizon);
    // Sea.
    var sea = ctx.createLinearGradient(0, horizon, 0, H);
    sea.addColorStop(0, sortie.sea); sea.addColorStop(1, '#0a2e36');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, W, H - horizon);
    drawSunPath(ctx, s, horizon, sunX);
    drawWaveLines(ctx, s, horizon);
    // Far to near so nearer islands overlap correctly.
    var islands = SP.Terrain.islandsNear(f.z, 2600).sort(function (a, b) { return b.z - a.z; });
    islands.forEach(function (isl) { drawIsland(ctx, s, isl); });
    if (m.pad) drawPad(ctx, s);
    if (m.lane) drawLane(ctx, s);
    drawRings(ctx, s);
    if (m.parcel === 'falling') {
      var pp = project(f, m.parcelX, m.parcelY, m.parcelZ);
      ctx.fillStyle = '#c98f4e'; ctx.fillRect(pp.x - 9, pp.y - 7, 18, 14);
      ctx.strokeStyle = '#7a5226'; ctx.strokeRect(pp.x - 9, pp.y - 7, 18, 14);
    }
    drawPlane(ctx, s);
    if (s.weather.rain > 0) drawRain(ctx, s);
    if (sortie.darkness > 0.3) {
      ctx.fillStyle = 'rgba(6,10,24,' + (sortie.darkness * 0.22) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    drawCockpitFrame(ctx, s);
    if (s.mode === 'fly' || s.mode === 'paused') SP.Hud.draw(ctx, s);
  }

  function drawStars(ctx, t) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (var i = 0; i < 90; i++) {
      var x = SP.Terrain.hash(i * 3) * W, y = SP.Terrain.hash(i * 7) * 260;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t + i));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  function drawClouds(ctx, s, horizon) {
    ctx.fillStyle = s.mission.sortie.darkness > 0.5 ? 'rgba(40,52,84,0.55)' : 'rgba(255,214,178,0.42)';
    for (var i = 0; i < 9; i++) {
      var speed = 6 + i * 2;
      var x = ((SP.Terrain.hash(i * 17) * 1600 - s.t * speed - s.flight.z * 0.05) % 1600 + 1600) % 1600 - 160;
      var y = 52 + SP.Terrain.hash(i * 23) * (horizon - 150);
      var w = 130 + SP.Terrain.hash(i * 29) * 190;
      blob(ctx, x, y, w, 26 + w * 0.09);
    }
  }
  function blob(ctx, x, y, w, h) {
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h / 2, 0, 0, 7);
    ctx.ellipse(x - w * 0.28, y + h * 0.18, w / 3, h / 2.4, 0, 0, 7);
    ctx.ellipse(x + w * 0.3, y + h * 0.15, w / 3.2, h / 2.6, 0, 0, 7);
    ctx.fill();
  }
  function drawSunPath(ctx, s, horizon, sunX) {
    if (s.mission.sortie.darkness > 0.6) return;
    ctx.fillStyle = 'rgba(255,196,110,0.30)';
    for (var i = 0; i < 26; i++) {
      var y = horizon + 8 + i * ((H - horizon) / 26);
      var w = 26 + i * 9 + Math.sin(s.t * 3 + i * 1.7) * 16;
      ctx.fillRect(sunX - w / 2 + Math.sin(i * 2.3 + s.t) * 9, y, w, 3);
    }
  }
  function drawWaveLines(ctx, s, horizon) {
    ctx.strokeStyle = 'rgba(190,235,228,0.28)'; ctx.lineWidth = 2;
    for (var i = 0; i < 15; i++) {
      var frac = ((i / 15) + ((s.flight.z * 0.0016) % (1 / 15))) % 1;
      var y = horizon + Math.pow(frac, 1.7) * (H - horizon);
      ctx.beginPath();
      for (var x = 0; x <= W; x += 64) {
        var yy = y + Math.sin(x * 0.02 + s.t * 2 + i) * 2.5 * frac;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  function drawIsland(ctx, s, isl) {
    var f = s.flight;
    var base = project(f, isl.x, 0, isl.z);
    if (base.dz < 30 || base.x < -700 || base.x > W + 700) return;
    var w = isl.width * base.scale * 1.45, h = isl.height * base.scale * 1.45;
    if (w < 6) return;
    var dark = s.mission.sortie.darkness;
    ctx.fillStyle = dark > 0.5 ? '#17382f' : '#2e6b4f';
    ctx.beginPath();
    ctx.moveTo(base.x - w / 2, base.y);
    ctx.quadraticCurveTo(base.x - w * 0.22, base.y - h, base.x, base.y - h * 1.12);
    ctx.quadraticCurveTo(base.x + w * 0.3, base.y - h * 0.82, base.x + w / 2, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark > 0.5 ? '#c9a86a' : '#e8cf9a'; // sand rim
    ctx.beginPath(); ctx.ellipse(base.x, base.y, w / 2, Math.max(2, h * 0.09), 0, 0, 7); ctx.fill();
    var u = Math.max(0.35, base.scale * 1.45);
    if (isl.kind === 0) drawLighthouse(ctx, base.x, base.y - h * 0.95, u, s.t);
    else if (isl.kind === 1 || isl.kind === 4) drawStiltVillage(ctx, base.x, base.y, w, u, dark);
    else if (isl.kind === 3) { // volcano shoulder smoke
      ctx.fillStyle = 'rgba(240,240,240,0.5)';
      blob(ctx, base.x + 14 * u, base.y - h * 1.25, 60 * u, 20 * u);
    } else drawPalms(ctx, base.x, base.y - h * 0.35, w, u);
    if (w > 150 && base.dz < 1500) {
      ctx.fillStyle = 'rgba(247,234,210,0.92)'; ctx.font = 'bold ' + Math.round(13 * u + 6) + 'px Verdana';
      ctx.textAlign = 'center'; ctx.fillText(isl.name, base.x, base.y + 24 * u);
    }
  }
  function drawLighthouse(ctx, x, y, u, t) {
    ctx.fillStyle = '#f3ede0'; ctx.fillRect(x - 7 * u, y - 52 * u, 14 * u, 52 * u);
    ctx.fillStyle = '#c6452c';
    ctx.fillRect(x - 7 * u, y - 42 * u, 14 * u, 9 * u);
    ctx.fillRect(x - 7 * u, y - 24 * u, 14 * u, 9 * u);
    ctx.fillStyle = '#263238'; ctx.fillRect(x - 9 * u, y - 62 * u, 18 * u, 11 * u);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y - 56 * u, 5 * u, 0, 7); ctx.fill();
    var sweep = Math.sin(t * 0.9) * 0.7;
    ctx.fillStyle = 'rgba(255,209,102,0.20)';
    ctx.beginPath(); ctx.moveTo(x, y - 56 * u);
    ctx.lineTo(x + Math.sin(sweep) * 190 * u, y - 20 * u);
    ctx.lineTo(x + Math.sin(sweep + 0.22) * 190 * u, y + 26 * u);
    ctx.closePath(); ctx.fill();
  }
  function drawStiltVillage(ctx, x, y, w, u, dark) {
    for (var i = -2; i <= 2; i++) {
      var hx = x + i * w * 0.16, hw = 30 * u, hh = 20 * u;
      ctx.strokeStyle = '#5a4230'; ctx.lineWidth = Math.max(1, 2.4 * u);
      ctx.beginPath(); ctx.moveTo(hx - hw / 3, y); ctx.lineTo(hx - hw / 3, y - hh);
      ctx.moveTo(hx + hw / 3, y); ctx.lineTo(hx + hw / 3, y - hh); ctx.stroke();
      ctx.fillStyle = '#8a6844'; ctx.fillRect(hx - hw / 2, y - hh - 14 * u, hw, 15 * u);
      ctx.fillStyle = '#6e3b2a'; ctx.beginPath();
      ctx.moveTo(hx - hw * 0.62, y - hh - 13 * u); ctx.lineTo(hx, y - hh - 27 * u);
      ctx.lineTo(hx + hw * 0.62, y - hh - 13 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark > 0.3 ? '#ffd166' : '#ffe9b8';
      ctx.fillRect(hx - 3.5 * u, y - hh - 10 * u, 7 * u, 7 * u);
    }
  }
  function drawPalms(ctx, x, y, w, u) {
    ctx.strokeStyle = '#1e4d36'; ctx.lineWidth = Math.max(1.4, 3 * u);
    for (var i = -2; i <= 2; i++) {
      var px = x + i * w * 0.17, ph = (34 + (i + 2) * 6) * u;
      ctx.beginPath(); ctx.moveTo(px, y + 18 * u);
      ctx.quadraticCurveTo(px + 7 * u, y + 18 * u - ph * 0.6, px + 13 * u, y + 18 * u - ph); ctx.stroke();
      for (var j = 0; j < 5; j++) {
        var a = -0.4 - j * 0.55;
        ctx.beginPath(); ctx.moveTo(px + 13 * u, y + 18 * u - ph);
        ctx.quadraticCurveTo(px + 13 * u + Math.cos(a) * 22 * u, y + 10 * u - ph + Math.sin(a) * 12 * u,
          px + 13 * u + Math.cos(a) * 34 * u, y + 24 * u - ph + Math.sin(a) * 18 * u);
        ctx.stroke();
      }
    }
  }

  function drawRings(ctx, s) {
    var f = s.flight, m = s.mission;
    var rings = m.rings.slice().sort(function (a, b) { return b.z - a.z; });
    rings.forEach(function (ring) {
      if (ring.state === 'hit' || ring.state === 'missed' || ring.state === 'clipped') return;
      if (ring.z < f.z - 5) return;
      var rx = ring.liveX !== undefined ? ring.liveX : ring.x;
      var p = project(f, rx, ring.y, ring.z);
      if (p.dz < 12 || p.dz > 2400) return;
      var r = ring.r * p.scale * 1.45;
      var next = isNextRing(m, ring);
      // Guide line from the aircraft toward the next ring.
      if (next) {
        ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 12]); ctx.beginPath();
        ctx.moveTo(640, 452); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.strokeStyle = next ? '#ffd166' : 'rgba(255,190,90,0.75)';
      ctx.lineWidth = Math.max(3, r * 0.09);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1.5, r * 0.03);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.88, 0, 7); ctx.stroke();
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4 + s.t * (next ? 1.4 : 0.4);
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.max(2, r * 0.045), 0, 7); ctx.fill();
      }
      if (next && r > 26) {
        ctx.fillStyle = '#ffd166'; ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
        ctx.fillText('RING ' + Math.round(p.dz) + ' m', p.x, p.y - r - 14);
      }
    });
  }
  function isNextRing(m, ring) {
    for (var i = 0; i < m.rings.length; i++) if (m.rings[i].state === 'open') return m.rings[i] === ring;
    return false;
  }
  function drawPad(ctx, s) {
    var m = s.mission, p = project(s.flight, m.pad.x, 4, m.pad.z);
    if (p.dz < 20 || p.dz > 2400) return;
    var w = m.pad.r * 2 * p.scale * 1.45;
    ctx.fillStyle = '#7a5a38'; ctx.beginPath();
    ctx.ellipse(p.x, p.y, w / 2, w * 0.16, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.36, w * 0.11, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold ' + Math.max(11, Math.round(w * 0.09)) + 'px Verdana';
    ctx.textAlign = 'center'; ctx.fillText('MAIL PAD', p.x, p.y - w * 0.2);
  }
  function drawLane(ctx, s) {
    var m = s.mission, f = s.flight;
    for (var i = 0; i < 9; i++) {
      var z = m.lane.z + i * 78;
      [-1, 1].forEach(function (side) {
        var p = project(f, m.lane.x + side * m.lane.width / 2, 3, z);
        if (p.dz < 15 || p.dz > 2400) return;
        var r = Math.max(2.5, 7 * p.scale * 1.45);
        ctx.fillStyle = i % 2 ? '#ffd166' : '#7ef0d4';
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,209,102,0.25)';
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 7); ctx.fill();
      });
    }
    var label = project(f, m.lane.x, 26, m.lane.z);
    if (label.dz > 20 && label.dz < 2400) {
      ctx.fillStyle = '#ffd166'; ctx.font = 'bold 19px Verdana'; ctx.textAlign = 'center';
      ctx.fillText('WATER LANE ' + Math.round(label.dz) + ' m', label.x, label.y - 30);
    }
  }

  function drawPlane(ctx, s) {
    var f = s.flight;
    var cx = 640 + f.roll * 54, cy = 478 - f.pitch * 34 + Math.sin(s.t * 1.45) * 3;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(f.roll * 0.42);
    // Wing shadow side then lit top.
    ctx.fillStyle = '#b84a2e';
    wing(ctx, -1); wing(ctx, 1);
    ctx.fillStyle = '#e0653a';
    ctx.beginPath(); ctx.moveTo(-252, -38); ctx.lineTo(252, -38); ctx.lineTo(228, -58); ctx.lineTo(-228, -58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7ead2'; ctx.fillRect(-252, -44, 504, 6);
    // Fuselage, seen from behind and slightly above.
    var body = ctx.createLinearGradient(-46, 0, 46, 0);
    body.addColorStop(0, '#c8552f'); body.addColorStop(0.5, '#f0834f'); body.addColorStop(1, '#b84a2e');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 6, 47, 86, 0, 0, 7); ctx.fill();
    // Canopy glass with instrument glow.
    ctx.fillStyle = '#17323e'; ctx.beginPath(); ctx.ellipse(0, -46, 31, 34, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(126,240,212,0.85)';
    ctx.beginPath(); ctx.ellipse(-9, -40, 7, 10, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';
    [-16, 0, 16].forEach(function (dx) { ctx.beginPath(); ctx.arc(dx, -24, 3.4, 0, 7); ctx.fill(); });
    // Tail fin and stabilisers.
    ctx.fillStyle = '#e0653a';
    ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(-13, 116); ctx.lineTo(13, 116); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-96, 96); ctx.lineTo(96, 96); ctx.lineTo(80, 80); ctx.lineTo(-80, 80);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7ead2'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('POST', 0, 18);
    // Mail sacks strapped on.
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath(); ctx.ellipse(-30, 34, 17, 22, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(30, 34, 17, 22, -0.3, 0, 7); ctx.fill();
    // Floats and struts.
    ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 6;
    [-72, 72].forEach(function (dx) {
      ctx.beginPath(); ctx.moveTo(dx * 0.45, 44); ctx.lineTo(dx, 96); ctx.stroke();
      ctx.fillStyle = '#8a4a2c';
      ctx.beginPath(); ctx.ellipse(dx, 112, 17, 44, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f7ead2'; ctx.fillRect(dx - 17, 96, 34, 6);
    });
    // Nav lights: red left, green right, white tail. Lit always.
    navLight(ctx, -252, -46, '#ff4d4d'); navLight(ctx, 252, -46, '#3dff7a');
    navLight(ctx, 0, 116, '#ffffff');
    // Prop wash shimmer behind the tail.
    ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 3;
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 128 + i * 15, 34 + i * 17 + Math.sin(f.propAngle + i) * 4, 7 + i * 3, 0, 0, 7);
      ctx.stroke();
    }
    ctx.restore();
  }
  function wing(ctx, side) {
    ctx.beginPath();
    ctx.moveTo(side * 30, -30); ctx.lineTo(side * 258, -34);
    ctx.lineTo(side * 252, -16); ctx.lineTo(side * 34, -8);
    ctx.closePath(); ctx.fill();
  }
  function navLight(ctx, x, y, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  function drawRain(ctx, s) {
    ctx.strokeStyle = 'rgba(200,225,245,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < 130; i++) {
      var x = (SP.Terrain.hash(i * 31) * 1400 + s.t * 260) % 1400 - 60;
      var y = (SP.Terrain.hash(i * 37) * 760 + s.t * 780) % 760 - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26);
    }
    ctx.stroke();
  }
  function drawCockpitFrame(ctx, s) {
    // Wood and brass lower frame: identity, kept clear of the HUD plates.
    var grad = ctx.createLinearGradient(0, 640, 0, 720);
    grad.addColorStop(0, 'rgba(90,58,32,0)'); grad.addColorStop(1, 'rgba(74,46,24,0.88)');
    ctx.fillStyle = grad; ctx.fillRect(0, 640, W, 80);
    ctx.fillStyle = 'rgba(217,164,65,0.9)'; ctx.fillRect(0, 640, W, 3);
    [-1, 1].forEach(function (side) {
      var x = side < 0 ? 0 : W;
      ctx.fillStyle = 'rgba(74,46,24,0.55)';
      ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x + side * -64, 720); ctx.lineTo(x, 720);
      ctx.closePath(); ctx.fill();
    });
  }
  return { draw: draw, project: project };
})();
