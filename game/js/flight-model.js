// SENJA POST flight model: a corridor route flown in chase view.
// x = lateral offset from route centre (metres), y = altitude (metres),
// z = distance along the route (metres). Throttle drives speed, pitch
// trades speed for altitude, roll moves the aircraft sideways. Fuel,
// damage and stall all feed back into how the aircraft answers.
var SP = window.SP || {};
SP.Flight = (function () {
  'use strict';
  var LIMITS = { x: 190, yMin: 6, yMax: 420, stallSpeed: 34, maxSpeed: 118 };

  function create(refit) {
    return {
      x: 0, y: 150, z: 0, vx: 0, vy: 0,
      speed: 62, throttle: 0.55, pitch: 0, roll: 0,
      fuel: refit.fuel, fuelMax: refit.fuel,
      damage: 0, headingBase: 132, propAngle: 0,
      engineOn: true, splashed: false
    };
  }

  // input: {pitch:-1..1, roll:-1..1, throttleDelta:-1..1}
  function step(f, input, dt, windKt, refit) {
    if (f.splashed) return;
    f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);
    if (f.fuel <= 0) { f.throttle = 0; f.engineOn = false; }
    else {
      // Full throttle burns roughly three times idle cruise.
      f.fuel = Math.max(0, f.fuel - dt * (0.55 + f.throttle * f.throttle * 2.1) * refit.burn);
    }
    var damageDrag = 1 - f.damage * 0.35;
    var targetSpeed = (26 + f.throttle * 92 * refit.power) * damageDrag;
    if (!f.engineOn) targetSpeed = 30; // glide
    f.pitch = approach(f.pitch, input.pitch, dt * 2.6);
    f.roll = approach(f.roll, input.roll * (1 - f.damage * 0.45), dt * 3.2);
    // Climbing bleeds speed, descending buys it back.
    targetSpeed -= f.pitch * 16;
    f.speed = approach(f.speed, targetSpeed, dt * 14);
    var lift = f.speed < LIMITS.stallSpeed ? -26 : 0; // stall sink
    f.vy = f.pitch * (f.speed * 0.42) + lift + (f.engineOn ? 0 : -7);
    f.y += f.vy * dt;
    // Crosswind pushes the corridor position; roll fights it.
    f.vx = f.roll * 46 * refit.agility + windKt * 0.55;
    f.x = clamp(f.x + f.vx * dt, -LIMITS.x, LIMITS.x);
    if (f.y > LIMITS.yMax) { f.y = LIMITS.yMax; f.vy = Math.min(f.vy, 0); }
    f.z += f.speed * dt;
    f.propAngle += dt * (6 + f.throttle * 46);
    if (f.y <= LIMITS.yMin) f.y = LIMITS.yMin;
  }

  function heading(f) {
    var h = f.headingBase + f.roll * 14;
    return ((Math.round(h) % 360) + 360) % 360;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function approach(v, target, maxDelta) {
    if (v < target) return Math.min(target, v + maxDelta);
    return Math.max(target, v - maxDelta);
  }
  return { create: create, step: step, heading: heading, clamp: clamp, LIMITS: LIMITS };
})();
