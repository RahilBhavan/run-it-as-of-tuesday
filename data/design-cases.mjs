// Original fictional examples. Row columns are scenario ID, display name,
// published label (null means late), revised label, historical model %, revised model %.
export const cases = [
  {
    id: 'orchard', name: 'Orchard district',
    description: 'A simulated driving evaluator scores whether a human intervention was needed in each clip.',
    rows: [
      ['SC-01', 'Unprotected left turn', true, true, 80, 90],
      ['SC-02', 'Cyclist in blind spot', true, true, 29, 81],
      ['SC-03', 'Vehicle in adjacent lane', false, false, 82, 70],
      ['SC-04', 'Green light crossing', false, false, 14, 34],
      ['SC-05', 'Pedestrian behind van', false, true, 67, 61],
      ['SC-06', 'Parked delivery truck', false, false, 22, 20],
      ['SC-07', 'Empty merge lane', false, false, 23, 35],
      ['SC-08', 'Clear school crossing', false, false, 12, 22],
      ['SC-09', 'Roadworks flagger', null, true, 40, 61],
      ['SC-10', 'Bus at curb', null, false, 72, 38],
    ],
  },
  {
    id: 'harbor', name: 'Harbor district',
    description: 'The revised model catches one high-risk clip and flags a previously clean clip.',
    rows: [
      ['HB-01', 'Truck crossing', true, true, 38, 88],
      ['HB-02', 'Port exit', false, false, 22, 58],
      ['HB-03', 'Reversing truck', true, true, 52, 52],
      ['HB-04', 'Open security gate', false, false, 8, 4],
      ['HB-05', 'Cyclist outside I-beam', null, true, 70, 70],
    ],
  },
  {
    id: 'ridge', name: 'Ridge junction',
    description: 'Two evidence corrections move opposite ways and the admission stage is empty.',
    rows: [
      ['RG-01', 'Rider near shoulder', false, true, 72, 60],
      ['RG-02', 'Empty crosswalk', true, false, 32, 10],
      ['RG-03', 'Wide lane', false, false, 14, 16],
      ['RG-04', 'Obstructed lane', true, true, 58, 59],
    ],
  },
  {
    id: 'mall', name: 'Market loop',
    description: 'An aggregate metric change reweights stable per-record classifications.',
    rows: [
      ['ML-01', 'Cart in path', true, true, 78, 78],
      ['ML-02', 'Open exit', false, false, 67, 67],
      ['ML-03', 'Clear aisle', false, false, 62, 62],
      ['ML-04', 'Clear loading bay', false, false, 25, 25],
      ['ML-05', 'Clear dock', false, false, 24, 24],
    ],
  },
  {
    id: 'depot', name: 'Depot approach',
    description: 'The threshold moves from 50% to 60% while pinned probabilities stay fixed.',
    threshold: 60,
    rows: [
      ['DP-01', 'Worker at curb', true, true, 55, 55],
      ['DP-02', 'Worker in lane', true, true, 60, 60],
      ['DP-03', 'Stationary bus', false, false, 52, 52],
      ['DP-04', 'Empty sidewalk', false, false, 34, 34],
      ['DP-05', 'Barrier beyond lane', false, false, 5, 5],
    ],
  },
  {
    id: 'avenue', name: 'Central avenue',
    description: 'Late arrivals change class proportions and the older model misses both new clips.',
    rows: [
      ['AV-01', 'Car in crosswalk', true, true, 64, 64],
      ['AV-02', 'Clear boulevard', false, false, 26, 26],
      ['AV-03', 'Clear shoulder', false, false, 39, 39],
      ['AV-04', 'Runner in crosswalk', null, true, 22, 84],
      ['AV-05', 'Crossing guard', null, true, 19, 33],
    ],
  },
  {
    id: 'station', name: 'Station roundabout',
    description: 'The newer model changes rankings but preserves every threshold decision.',
    rows: [
      ['ST-01', 'Cyclist in loop', true, true, 68, 93],
      ['ST-02', 'Left exit clear', false, false, 49, 14],
      ['ST-03', 'Bus exiting safely', false, false, 11, 22],
      ['ST-04', 'Van blocks entry', true, true, 52, 84],
    ],
  },
];
