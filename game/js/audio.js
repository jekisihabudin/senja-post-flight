// SENJA POST sound: synthesised only, no audio files.
//
// The engine hum follows the throttle, a two-note chime marks a
// clean ring, a low square thud marks a clip, and a soft triangle
// tone stands in for the splash. Browsers only allow audio after a
// user gesture, so the context is created on the first key press or
// click. Browsers also suspend the context when the tab loses
// focus, so every entry point asks it to resume; without that the
// game goes silent after one alt-tab and never comes back. M mutes.
var SP = window.SP || {};
SP.Audio = (function () {
  'use strict';
  var ctx = null, engineOsc = null, engineGain = null, muted = false;

  function resume() {
    if (ctx && ctx.state === 'suspended' && ctx.resume) {
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () { /* stays silent, game goes on */ });
    }
  }

  function ensure() {
    if (ctx) { resume(); return; }
    if (typeof window.AudioContext === 'undefined') return;
    try {
      ctx = new window.AudioContext();
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 70;
      engineGain.gain.value = 0;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      resume();
    } catch (e) { ctx = null; }
  }

  function engine(throttle, on) {
    if (!ctx) return;
    resume();
    engineOsc.frequency.value = 55 + throttle * 95;
    engineGain.gain.value = muted || !on ? 0 : 0.018 + throttle * 0.03;
  }

  function tone(freq, dur, type, vol) {
    if (!ctx || muted) return;
    resume();
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }

  return {
    ensure: ensure, engine: engine,
    ring: function () {
      tone(880, 0.35);
      setTimeout(function () { tone(1318, 0.4); }, 90);
    },
    perfect: function () {
      tone(880, 0.3);
      setTimeout(function () { tone(1175, 0.3); }, 80);
      setTimeout(function () { tone(1568, 0.45); }, 160);
    },
    clip: function () { tone(110, 0.3, 'square', 0.1); },
    drop: function () { tone(520, 0.25, 'triangle'); },
    splash: function () { tone(180, 0.6, 'triangle', 0.12); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; }
  };
})();
