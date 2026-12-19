// Synthesised sound only, no audio files: engine hum follows throttle,
// a chime for a clean ring, a thud for a clip, a splash for touchdown.
// Starts on the first user gesture; M mutes.
var SP = window.SP || {};
SP.Audio = (function () {
  'use strict';
  var ctx = null, engineOsc = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx || typeof window.AudioContext === 'undefined') return;
    try {
      ctx = new window.AudioContext();
      engineOsc = ctx.createOscillator(); engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 70;
      engineGain.gain.value = 0;
      var filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start();
    } catch (e) { ctx = null; }
  }
  function engine(throttle, on) {
    if (!ctx) return;
    engineOsc.frequency.value = 55 + throttle * 95;
    engineGain.gain.value = muted || !on ? 0 : 0.018 + throttle * 0.03;
  }
  function tone(freq, dur, type, vol) {
    if (!ctx || muted) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    ensure: ensure, engine: engine,
    ring: function () { tone(880, 0.35); setTimeout(function () { tone(1318, 0.4); }, 90); },
    clip: function () { tone(110, 0.3, 'square', 0.1); },
    drop: function () { tone(520, 0.25, 'triangle'); },
    splash: function () { tone(180, 0.6, 'triangle', 0.12); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; }
  };
})();
