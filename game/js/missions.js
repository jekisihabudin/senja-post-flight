// SENJA POST missions: three sorties on one corridor engine.
//
// Each sortie is a parameter set over the same flight model. Light,
// wind, fuel pressure, ring layout and the final task differ, so the
// same hands fly a calm dusk run, a storm gap with drifting rings,
// then a graded night water landing. Nothing here is scripted per
// sortie beyond those parameters; scoring always reads what the
// aircraft actually did.
//
// Scoring, plainly:
//   - Ring threaded: 200. Threaded through the middle: 250.
//   - Ring clipped: no points, 22% damage, the aircraft feels it.
//   - Parcel on the pier pad: up to 300, scaled by accuracy.
//   - Night landing: up to 400 from the landing grader.
//   - Fuel bonus up to 150, paid only for finishing the route or
//     landing on the lane. Ditching early keeps the mail dry but
//     earns no bonus, so there is nothing to gain by quitting wet.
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

  // Parcel ballistics. The parcel leaves with the aircraft's motion,
  // gravity pulls it down, air drag bleeds its forward speed, and
  // the crosswind drifts it sideways. All of it integrates with dt,
  // so a drop lands in the same place at 30, 60 or 144 frames a
  // second. The drop sight in the renderer runs this same maths
  // ahead of time, which is why the marker can be trusted.
  var PARCEL_GRAVITY = 58;    // m/s^2, a heavy mail sack, not a feather
  var PARCEL_DRAG = 0.18;     // forward speed decay per second
  var PAD_HEIGHT = 8;         // pier pad surface, metres

  function build(sortie) {
    var rings = [];
    for (var i = 0; i < sortie.rings; i++) {
      var span = sortie.length - 1100;
      var z = 520 + i * (span / Math.max(1, sortie.rings - 1));
      rings.push({
        z: z,
        x: Math.sin(i * 1.7 + sortie.length) * 95,
        y: 130 + Math.cos(i * 2.3) * 62,
        r: sortie.ringRadius,
        state: 'open',        // open | hit | clipped | missed
        phase: i * 1.31,      // drift phase for storm rings
        liveX: 0              // drifted x this frame, set in step
      });
      rings[i].liveX = rings[i].x;
    }
    return {
      sortie: sortie,
      rings: rings, ringsHit: 0, ringsMissed: 0, ringsPerfect: 0,
      pad: sortie.dropPad ? { z: sortie.length - 260, x: 30, r: 58 } : null,
      parcel: sortie.dropPad ? 'ready' : 'none',   // ready | falling | dropped | none
      parcelScore: 0,
      parcelX: 0, parcelY: 0, parcelZ: 0,
      parcelVx: 0, parcelVy: 0, parcelVz: 0,
      lane: sortie.landing ? { z: sortie.length - 620, x: 0, width: 74 } : null,
      score: 0, finished: false, outcome: ''
    };
  }

  // Where a ring actually is right now, drift included.
  function ringX(m, ring, t) {
    if (!m.sortie.movingRings) return ring.x;
    return ring.x + Math.sin(t * 0.9 + ring.phase) * m.sortie.movingRings;
  }

  // The next ring the player still has to fly, or null.
  function nextRing(m) {
    for (var i = 0; i < m.rings.length; i++) {
      if (m.rings[i].state === 'open') return m.rings[i];
    }
    return null;
  }

  // Advance the mission one step. Returns the events that happened:
  // 'ring', 'perfect', 'clip', 'miss', 'drop', 'end'. Main turns
  // those into sound and messages; scoring happens here.
  function step(m, f, t, dt, windKt) {
    var events = [];
    if (dt === undefined) dt = 1 / 60;
    if (windKt === undefined) windKt = 0;

    for (var i = 0; i < m.rings.length; i++) {
      var ring = m.rings[i];
      ring.liveX = ringX(m, ring, t);
      if (ring.state !== 'open' || f.z < ring.z) continue;
      var dx = f.x - ring.liveX, dy = f.y - ring.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= ring.r * 0.45) {
        ring.state = 'hit'; m.ringsHit++; m.ringsPerfect++;
        m.score += 250; events.push('perfect');
      } else if (dist <= ring.r) {
        ring.state = 'hit'; m.ringsHit++;
        m.score += 200; events.push('ring');
      } else if (dist <= ring.r + 22) {
        ring.state = 'clipped'; m.ringsMissed++;
        f.damage = Math.min(1, f.damage + 0.22);
        events.push('clip');
      } else {
        ring.state = 'missed'; m.ringsMissed++;
        events.push('miss');
      }
    }

    if (m.parcel === 'falling') {
      stepParcel(m, dt, windKt);
      if (m.parcelY <= PAD_HEIGHT) {
        m.parcelY = PAD_HEIGHT;
        m.parcelScore = parcelPoints(m);
        m.score += m.parcelScore;
        m.parcel = 'dropped';
        events.push('drop');
      }
    }

    if (!m.finished && f.z >= m.sortie.length) {
      m.finished = true;
      events.push('end');
    }
    return events;
  }

  // One integration step of the falling parcel, shared by the real
  // drop and by the prediction below so they can never disagree.
  function stepParcel(p, dt, windKt) {
    p.parcelVy -= PARCEL_GRAVITY * dt;
    p.parcelVz *= Math.exp(-PARCEL_DRAG * dt);
    // Sideways the parcel is pushed toward the wind's own drift.
    var windDrift = windKt * 0.55;
    p.parcelVx += (windDrift - p.parcelVx) * Math.min(1, dt * 1.4);
    p.parcelX += p.parcelVx * dt;
    p.parcelY += p.parcelVy * dt;
    p.parcelZ += p.parcelVz * dt;
  }

  // Accuracy points for where the parcel came down. Along-route
  // error counts for less than sideways error, because the pier is
  // long and narrow and the game should forgive the hard axis a bit.
  function parcelPoints(m) {
    var dx = m.parcelX - m.pad.x;
    var dz = (m.parcelZ - m.pad.z) * 0.35;
    var dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > m.pad.r) return 0;
    return Math.round(300 * (1 - dist / (m.pad.r * 1.6)));
  }

  function dropParcel(m, f) {
    if (m.parcel !== 'ready') return false;
    m.parcel = 'falling';
    m.parcelX = f.x; m.parcelY = f.y; m.parcelZ = f.z;
    m.parcelVx = f.vx * 0.6;
    m.parcelVy = Math.max(-6, Math.min(6, f.vy * 0.4));
    m.parcelVz = f.speed;
    return true;
  }

  // Where the parcel would land if dropped this instant. Runs the
  // same integrator on a scratch copy; the renderer draws the drop
  // sight there and the screenshot autopilot drops by it too.
  function predictParcel(m, f, windKt) {
    if (!m.pad) return null;
    var p = {
      parcelX: f.x, parcelY: f.y, parcelZ: f.z,
      parcelVx: f.vx * 0.6,
      parcelVy: Math.max(-6, Math.min(6, f.vy * 0.4)),
      parcelVz: f.speed
    };
    var dt = 1 / 60, guard = 0;
    while (p.parcelY > PAD_HEIGHT && guard++ < 600) stepParcel(p, dt, windKt || 0);
    return { x: p.parcelX, z: p.parcelZ };
  }

  function medal(score, max) {
    var p = max ? score / max : 0;
    return p >= 0.85 ? 'GOLD' : p >= 0.6 ? 'SILVER' : p >= 0.35 ? 'BRONZE' : 'FLOWN';
  }

  function maxScore(m) {
    return m.rings.length * 250 + (m.pad ? 300 : 0) + (m.lane ? 400 : 0) + 150;
  }

  return {
    SORTIES: SORTIES, build: build, step: step,
    dropParcel: dropParcel, predictParcel: predictParcel,
    nextRing: nextRing, medal: medal, maxScore: maxScore
  };
})();
