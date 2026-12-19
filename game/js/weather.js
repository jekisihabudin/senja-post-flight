// Weather per sortie: crosswind that gusts, rain in the storm gap and
// darkness on the night landing. Wind is a real force in the flight
// model, not a decoration, and the HUD arrow shows its live value.
var SP = window.SP || {};
SP.Weather = (function () {
  'use strict';
  function create(sortie) {
    return {
      baseWindKt: sortie.windKt, gustKt: sortie.gustKt,
      rain: sortie.rain, darkness: sortie.darkness, t: 0, windKt: sortie.windKt
    };
  }
  function step(w, dt) {
    w.t += dt;
    var gust = Math.sin(w.t * 0.7) * 0.6 + Math.sin(w.t * 1.9 + 1.3) * 0.4;
    w.windKt = Math.round((w.baseWindKt + gust * w.gustKt) * 10) / 10;
    return w.windKt;
  }
  function label(w) {
    if (w.rain > 0.5) return 'STORM GAP';
    if (w.darkness > 0.6) return 'NIGHT';
    return 'DUSK CALM';
  }
  return { create: create, step: step, label: label };
})();
