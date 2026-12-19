// Hangar refits between sorties. One pick of three, each a real
// trade-off wired into the flight model: tank size, burn, power,
// agility. The choice is shown on the debrief flight recorder.
var SP = window.SP || {};
SP.Hangar = (function () {
  'use strict';
  var BASE = { fuel: 100, burn: 1, power: 1, agility: 1, name: 'Standard rig' };
  var REFITS = [
    { key: '1', name: 'Big Tank', desc: 'Fuel 150, burn +10%, agility -12%',
      fuel: 150, burn: 1.1, power: 0.97, agility: 0.88 },
    { key: '2', name: 'Light Wing', desc: 'Fuel 92, agility +30%, burn -12%',
      fuel: 92, burn: 0.88, power: 1, agility: 1.3 },
    { key: '3', name: 'Strong Engine', desc: 'Fuel 100, power +22%, burn +25%',
      fuel: 100, burn: 1.25, power: 1.22, agility: 1 }
  ];
  function apply(refit, fuelScale) {
    var r = refit || BASE;
    return { name: r.name, fuel: Math.round(r.fuel * fuelScale), burn: r.burn, power: r.power, agility: r.agility };
  }
  return { BASE: BASE, REFITS: REFITS, apply: apply };
})();
