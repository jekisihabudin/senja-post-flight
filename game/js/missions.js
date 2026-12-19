// Three sorties on one corridor engine. Each is a parameter set:
// light, wind, fuel pressure, ring layout and the final task differ,
// so the same hands fly a calm dusk run, a storm gap, then a graded
// night water landing.
var SP = window.SP || {};
SP.Missions = (function () {
  'use strict';
  var SORTIES = [
    {
      name: 'Sortie 1: Dusk Route', short: 'DUSK ROUTE',
      brief: 'Thread 5 gold rings, then drop the mail parcel on the pier pad.',
      length: 3400, rings: 5, ringRadius: 46, movingRings: 0,
      windKt: 3, gustKt: 2, rain: 0, darkness: 0.15, fuelScale: 1,
      dropPad: true, landing: false, sky: ['#ffd9a0', '#f28c5a', '#7e4a63'], sea: '#1d5f63'
    },
    {
      name: 'Sortie 2: Storm Gap', short: 'STORM GAP',
      brief: 'Crosswind and rain. Rings drift. Fuel is tight: glide the gusts.',
      length: 3600, rings: 6, ringRadius: 40, movingRings: 26,
      windKt: -14, gustKt: 9, rain: 1, darkness: 0.45, fuelScale: 0.62,
      dropPad: true, landing: false, sky: ['#8fa3b8', '#5d6d84', '#333f52'], sea: '#173f4a'
    },
    {
      name: 'Sortie 3: Night Landing', short: 'NIGHT LANDING',
      brief: 'Follow the buoy lights and put her on the water lane. Graded.',
      length: 3000, rings: 3, ringRadius: 44, movingRings: 0,
      windKt: 6, gustKt: 4, rain: 0, darkness: 0.9, fuelScale: 0.8,
      dropPad: false, landing: true, sky: ['#2c3a5e', '#1c2745', '#0d1428'], sea: '#0e2c38'
    }
  ];

  function build(sortie) {
    var rings = [], i;
    for (i = 0; i < sortie.rings; i++) {
      var z = 520 + i * ((sortie.length - 1100) / Math.max(1, sortie.rings - 1 || 1));
      rings.push({
        z: z, x: Math.sin(i * 1.7 + sortie.length) * 95,
        y: 130 + Math.cos(i * 2.3) * 62, r: sortie.ringRadius,
        state: 'open', phase: i * 1.31
      });
    }
    return {
      sortie: sortie, rings: rings, ringsHit: 0, ringsMissed: 0,
      pad: sortie.dropPad ? { z: sortie.length - 260, x: 30, r: 58 } : null,
      parcel: sortie.dropPad ? 'ready' : 'none', parcelScore: 0,
      lane: sortie.landing ? { z: sortie.length - 620, x: 0, width: 74 } : null,
      score: 0, finished: false, outcome: ''
    };
  }

  // Returns events that happened this step: ring, miss, clip, drop, end.
  function step(m, f, t) {
    var events = [], i, ring;
    for (i = 0; i < m.rings.length; i++) {
      ring = m.rings[i];
      if (ring.state !== 'open') continue;
      var rx = ring.x + (m.sortie.movingRings ? Math.sin(t * 0.9 + ring.phase) * m.sortie.movingRings : 0);
      ring.liveX = rx;
      if (f.z >= ring.z) {
        var dx = f.x - rx, dy = f.y - ring.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= ring.r) { ring.state = 'hit'; m.ringsHit++; m.score += 200; events.push('ring'); }
        else if (dist <= ring.r + 22) {
          ring.state = 'clipped'; m.ringsMissed++; f.damage = Math.min(1, f.damage + 0.22);
          events.push('clip');
        } else { ring.state = 'missed'; m.ringsMissed++; events.push('miss'); }
      }
    }
    if (m.parcel === 'falling') {
      m.parcelZ += f.speed * 0.016; m.parcelY -= 9;
      if (m.parcelY <= 8) {
        var pd = Math.sqrt(Math.pow(m.parcelX - m.pad.x, 2) + Math.pow((m.parcelZ - m.pad.z) * 0.35, 2));
        m.parcelScore = pd <= m.pad.r ? Math.round(300 * (1 - pd / (m.pad.r * 1.6))) : 0;
        m.score += m.parcelScore; m.parcel = 'dropped'; events.push('drop');
      }
    }
    if (!m.finished && f.z >= m.sortie.length) { m.finished = true; events.push('end'); }
    return events;
  }

  function dropParcel(m, f) {
    if (m.parcel !== 'ready') return false;
    m.parcel = 'falling'; m.parcelX = f.x; m.parcelY = f.y; m.parcelZ = f.z;
    return true;
  }
  function medal(score, maxScore) {
    var p = maxScore ? score / maxScore : 0;
    return p >= 0.85 ? 'GOLD' : p >= 0.6 ? 'SILVER' : p >= 0.35 ? 'BRONZE' : 'FLOWN';
  }
  function maxScore(m) {
    return m.rings.length * 200 + (m.pad ? 300 : 0) + (m.lane ? 400 : 0) + 150;
  }
  return { SORTIES: SORTIES, build: build, step: step, dropParcel: dropParcel, medal: medal, maxScore: maxScore };
})();
