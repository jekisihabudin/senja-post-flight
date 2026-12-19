// Keyboard and mouse input. W/S or arrows pitch, A/D or arrows roll,
// Q/E throttle (never Ctrl, which would close the tab with W), Space
// drops the parcel, P/Esc pauses, R restarts, M mutes, 1/2/3 pick a
// hangar refit, Enter confirms. Mouse clicks menu and hangar buttons.
var SP = window.SP || {};
SP.Input = (function () {
  'use strict';
  var keys = {}, pressed = {}, click = null;
  function init(canvas) {
    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) e.preventDefault();
      if (!keys[k]) pressed[k] = true;
      keys[k] = true;
      SP.Audio.ensure();
    });
    window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', function () { keys = {}; });
    canvas.addEventListener('click', function (e) {
      SP.Audio.ensure();
      var rect = canvas.getBoundingClientRect();
      click = {
        x: (e.clientX - rect.left) * (canvas.width / rect.width),
        y: (e.clientY - rect.top) * (canvas.height / rect.height)
      };
    });
  }
  function axes() {
    return {
      pitch: (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0),
      roll: (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0),
      throttleDelta: (keys['e'] ? 1 : 0) - (keys['q'] ? 1 : 0)
    };
  }
  function wasPressed(k) { var v = !!pressed[k]; delete pressed[k]; return v; }
  function takeClick() { var c = click; click = null; return c; }
  function clearPressed() { pressed = {}; }
  return { init: init, axes: axes, wasPressed: wasPressed, takeClick: takeClick, clearPressed: clearPressed };
})();
