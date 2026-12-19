// SENJA POST flight model.
//
// The route is a corridor flown in chase view, described in three
// numbers: x is the lateral offset from the route centre line in
// metres, y is altitude in metres, z is distance flown along the
// route in metres. That keeps the whole game readable on one screen
// while still letting pitch, roll, throttle, wind, fuel, damage and
// stall all push on each other like they should.
//
// Feel notes, in the order a player notices them:
//   - Throttle (Q/E) sets a target speed; the aircraft spools toward
//     it instead of snapping, and full throttle burns roughly twice
//     the fuel of cruise, so the storm sortie rewards gliding.
//   - Pitch trades speed for altitude both ways: climb and the speed
//     bleeds off, push the nose down and it comes back.
//   - Roll slides the aircraft sideways with a little inertia, and
//     the crosswind is a real sideways force the roll has to fight.
//   - Below stall speed the wing stops holding the aircraft up: it
//     sinks, the airframe buffets, and the HUD calls it out.
//   - Ring clips bend things. Damage drags top speed down and makes
//     the roll answer sluggishly, so a bent aircraft feels bent.
//   - Empty tanks mean a glide: engine out, nose heavy, one forced
//     water landing ahead and no fuel bonus for ditching early.
var SP = window.SP || {};
SP.Flight = (function () {
  'use strict';

  var LIMITS = { x: 190, yMin: 6, yMax: 420, stallSpeed: 34, maxSpeed: 118 };

  // A fresh aircraft at the start of a sortie. The refit chosen in
  // the hangar arrives already scaled for this sortie's fuel rules.
  function create(refit) {
    return {
      x: 0, y: 150, z: 0,          // corridor position, metres
      vx: 0, vy: 0,                 // lateral / vertical speed, m/s
      speed: 62,                    // forward speed, m/s
      throttle: 0.55,               // 0..1
      pitch: 0, roll: 0,            // smoothed control positions, -1..1
      fuel: refit.fuel, fuelMax: refit.fuel,
      damage: 0,                    // 0..1, from ring clips
      headingBase: 132,             // route heading, degrees
      propAngle: 0,                 // propeller / shimmer animation
      engineOn: true, splashed: false,
      stalled: false,               // true while below stall speed
      buffet: 0                     // 0..1 airframe shake for render
    };
  }

  // input: {pitch:-1..1, roll:-1..1, throttleDelta:-1..1}
  // windKt is the live crosswind from the weather module; positive
  // wind pushes the aircraft toward positive x.
  function step(f, input, dt, windKt, refit) {
    if (f.splashed || dt <= 0) return;

    // Throttle lever moves at a fixed rate, then fuel decides whether
    // the engine is allowed to use it at all.
    f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);
    if (f.fuel <= 0) {
      f.fuel = 0;
      f.throttle = 0;
      f.engineOn = false;
    } else {
      f.engineOn = true;
      // Burn grows with the square of throttle: cruise is cheap,
      // firewalling it through the storm gap is not.
      var burnRate = (0.55 + f.throttle * f.throttle * 2.1) * refit.burn;
      f.fuel = Math.max(0, f.fuel - dt * burnRate);
    }

    // Controls ease toward the player's hands. Damage dulls the roll
    // first, which is the part of flying you feel in your wrists.
    f.pitch = approach(f.pitch, clamp(input.pitch, -1, 1), dt * 2.6);
    var rollAuthority = 1 - f.damage * 0.45;
    f.roll = approach(f.roll, clamp(input.roll, -1, 1) * rollAuthority, dt * 3.2);

    // Speed chases a target set by throttle, refit power and damage
    // drag. Pitch moves the target: climbing costs speed, descending
    // buys it back. With no engine the target is a glide speed.
    var damageDrag = 1 - f.damage * 0.35;
    var targetSpeed = f.engineOn
      ? (26 + f.throttle * 92 * refit.power) * damageDrag
      : 30;
    targetSpeed -= f.pitch * 16;
    f.speed = clamp(approach(f.speed, targetSpeed, dt * 14), 12, LIMITS.maxSpeed);

    // Vertical: pitch times speed is the climb, a stalled wing adds
    // sink, and a dead engine always settles. Storm air adds a small
    // deterministic bump so the gusts are felt, not just seen; it is
    // keyed to distance flown, so replays and presets stay stable.
    f.stalled = f.speed < LIMITS.stallSpeed;
    var stallSink = f.stalled ? -26 : 0;
    var gustBump = Math.abs(windKt) > 10 ? Math.sin(f.z * 0.045) * 2.4 : 0;
    f.vy = f.pitch * (f.speed * 0.42) + stallSink + (f.engineOn ? 0 : -7) + gustBump;
    f.y += f.vy * dt;
    if (f.y > LIMITS.yMax) { f.y = LIMITS.yMax; f.vy = Math.min(f.vy, 0); }
    if (f.y < LIMITS.yMin) f.y = LIMITS.yMin;

    // Lateral: roll slides the aircraft, wind shoves it. vx is eased
    // toward that sum so direction changes carry a little weight
    // instead of teleporting sideways the frame a key is tapped.
    var targetVx = f.roll * 46 * refit.agility + windKt * 0.55;
    f.vx = approach(f.vx, targetVx, dt * 90);
    f.x = clamp(f.x + f.vx * dt, -LIMITS.x, LIMITS.x);

    f.z += f.speed * dt;
    f.propAngle += dt * (6 + f.throttle * 46);

    // Buffet is pure presentation: stall shakes hardest, damage adds
    // a rattle, strong wind trembles. Render reads it, physics does
    // not, so it can never change a score.
    f.buffet = clamp(
      (f.stalled ? 0.75 : 0) + f.damage * 0.35 +
      (Math.abs(windKt) > 12 ? 0.18 : 0), 0, 1);
  }

  // Heading shown on the HUD: route heading swung by the bank.
  function heading(f) {
    var h = Math.round(f.headingBase + f.roll * 14) % 360;
    return h < 0 ? h + 360 : h;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // Move v toward target by at most maxDelta. The one easing rule
  // the whole model shares, so every control feels related.
  function approach(v, target, maxDelta) {
    if (v < target) return Math.min(target, v + maxDelta);
    return Math.max(target, v - maxDelta);
  }

  return { create: create, step: step, heading: heading, clamp: clamp, LIMITS: LIMITS };
})();
