// Night water-landing grade, computed from the touchdown the player
// actually flew: vertical speed, lateral offset from the buoy lane
// centre, forward speed and where along the lane the floats touched.
var SP = window.SP || {};
SP.LandingGrader = (function () {
  'use strict';
  function grade(touch) {
    var sink = Math.abs(touch.vy); // metres per second down
    var offset = Math.abs(touch.x - touch.laneX);
    var points = 400;
    points -= Math.max(0, sink - 3) * 42;
    points -= Math.max(0, offset - 12) * 3.4;
    points -= Math.max(0, touch.speed - 58) * 3.2;
    points -= Math.max(0, touch.speed < 36 ? (36 - touch.speed) * 4 : 0);
    points = Math.max(0, Math.round(points));
    var letter = points >= 340 ? 'S' : points >= 270 ? 'A' : points >= 190 ? 'B' : points >= 100 ? 'C' : 'D';
    var note = letter === 'S' ? 'Greased it. The pier crew applauds.' :
      letter === 'A' ? 'Smooth arrival, mail dry.' :
      letter === 'B' ? 'Firm splash, parcel safe.' :
      letter === 'C' ? 'Hard arrival. Check the floats.' : 'Rough. The mail is damp.';
    return { points: points, letter: letter, note: note, sink: sink, offset: offset };
  }
  return { grade: grade };
})();
