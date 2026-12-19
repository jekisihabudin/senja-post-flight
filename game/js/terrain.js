// Recognisable archipelago terrain, drawn in layered pseudo-3D bands.
// Islands are deterministic from their route position so every run of a
// sortie flies over the same named places: lighthouse rock, stilt
// village, palm atoll, volcano shoulder and the mail pier.
var SP = window.SP || {};
SP.Terrain = (function () {
  'use strict';
  var NAMES = ['Lighthouse Rock', 'Stilt Village', 'Palm Atoll', 'Volcano Shoulder',
    'Mail Pier', 'Turtle Bay', 'Coconut Point', 'Old Fort Isle'];
  function hash(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

  // Islands whose centre sits within view of route distance z.
  function islandsNear(z, viewDistance) {
    var out = [], spacing = 520;
    var first = Math.floor((z - 200) / spacing), last = Math.ceil((z + viewDistance) / spacing);
    for (var i = first; i <= last; i++) {
      var side = hash(i * 3 + 1) < 0.5 ? -1 : 1;
      out.push({
        index: i, z: i * spacing + hash(i) * 180,
        x: side * (270 + hash(i * 7) * 300),
        width: 170 + hash(i * 11) * 230,
        height: 38 + hash(i * 13) * 82,
        kind: Math.abs(i) % NAMES.length,
        name: NAMES[Math.abs(i) % NAMES.length]
      });
    }
    return out;
  }
  return { islandsNear: islandsNear, hash: hash, NAMES: NAMES };
})();
