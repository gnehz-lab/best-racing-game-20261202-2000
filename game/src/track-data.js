// The three circuits. Control points are in hundreds of world units; the track builder turns them
// into a smooth closed road. All three run counter-clockwise on screen, start line at the first point.
export const TRACK_DEFS = [
  {
    id: 'quay', name: 'LANTERN QUAY', theme: 'quay', blurb: 'Night harbour. Long wharf straight, a pier hairpin you must brake early for.',
    difficulty: 3, scale: 1.4, halfWidth: 118, kerb: 26, runoff: 64,
    pts: [[10, 27], [22, 27], [34, 27], [43, 27], [50, 24], [54, 17], [51, 9.5], [44.5, 5.5], [39, 6], [36, 10], [36, 15.5],
      [34.8, 20], [32.6, 21.6], [30.4, 20], [29.4, 15.5], [29.4, 10.5], [25, 5.5], [17, 4], [11, 6.5], [7.5, 12], [6.5, 19], [7, 24]],
  },
  {
    id: 'mesa', name: 'CINDER MESA', theme: 'mesa', blurb: 'Sunset desert. Fast sweepers, a flat-out kink, one brutal hairpin.',
    difficulty: 2, scale: 1.15, halfWidth: 132, kerb: 28, runoff: 76,
    pts: [[12, 44], [28, 44], [46, 44], [62, 43], [74, 40], [80, 33], [80, 24], [76, 16], [70.5, 14.5], [67, 19], [67, 27], [62, 32],
      [54, 31], [47, 25.5], [40, 27], [34, 22], [28, 15], [20, 12.5], [11, 14], [5.5, 21], [4.5, 30], [6, 38]],
  },
  {
    id: 'frost', name: 'HOARFROST RUN', theme: 'frost', blurb: 'Snowbound pines. Narrow, twisty, with a spiral hairpin that eats the unwary.',
    difficulty: 4, laps: 2, halfWidth: 104, kerb: 24, runoff: 56,
    pts: [[14, 27], [23, 28], [30, 28], [36, 25], [39, 19], [36, 12.5], [29, 10.5], [23, 14.5], [24.5, 20.5], [20, 21.5], [14.5, 16], [16, 8.5],
      [24, 4.5], [33, 3.5], [41, 4.5], [47, 9], [48, 15], [46, 21], [49, 26.5], [55, 29], [60, 25], [59, 17], [53, 12], [58, 5.5],
      [67, 4.5], [72, 11], [71, 21], [66, 30], [56, 35.5], [40, 36], [24, 35.5], [12, 36], [5.5, 33.5], [4.5, 29.5], [8, 27]],
  },
];
