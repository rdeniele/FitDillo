// Only public publisher pages. No queries derived from user data.
const publishers: Record<string, string> = {
  'www.puregym.com': 'PureGym',
  'darebee.com': 'DAREBEE',
  'www.hingehealth.com': 'Hinge Health',
  'www.strengthlog.com': 'StrengthLog',
  'www.concept2.com': 'Concept2',
};
const pages: Record<string, string> = {
  ab_wheel_rollout: 'https://www.puregym.com/exercises/abs/ab-wheel-rollouts/',
  assisted_pull_up: 'https://www.puregym.com/exercises/back/pull-up/assisted-pull-ups/',
  band_pull_apart: 'https://www.hingehealth.com/resources/articles/band-pull-aparts/',
  barbell_back_squat:
    'https://www.puregym.com/exercises/legs/quad-exercises/squats/barbell-back-squat/',
  barbell_bench_press: 'https://www.puregym.com/exercises/chest/bench-press/barbell-bench-press/',
  barbell_curl:
    'https://www.puregym.com/exercises/arms-and-shoulders/bicep-curl/barbell-bicep-curls/',
  barbell_row: 'https://www.puregym.com/exercises/back/rows/barbell-bent-over-row/',
  bird_dog: 'https://darebee.com/exercises/bird-dog.html',
  bodyweight_good_morning: 'https://www.hingehealth.com/resources/articles/hip-hinge/',
  bodyweight_squat:
    'https://www.puregym.com/exercises/legs/quad-exercises/squats/bodyweight-squat/',
  bulgarian_split_squat:
    'https://www.puregym.com/exercises/legs/quad-exercises/squats/bulgarian-split-squat/',
  burpee: 'https://darebee.com/exercises/burpees.html',
  cable_crossover: 'https://www.puregym.com/exercises/chest/chest-fly/cable-flyes/',
  cable_curl: 'https://www.puregym.com/exercises/arms-and-shoulders/bicep-curl/cable-bicep-curls/',
  calf_raise: 'https://darebee.com/exercises/calf-raises.html',
  cat_cow: 'https://www.hingehealth.com/resources/articles/cat-cow/',
  childs_pose: 'https://www.hingehealth.com/resources/articles/childs-pose/',
  chin_up: 'https://www.strengthlog.com/chin-up/',
  close_grip_push_up: 'https://darebee.com/exercises/close-grip-push-ups.html',
  crunch: 'https://darebee.com/exercises/crunches.html',
  dead_bug: 'https://darebee.com/exercises/dead-bug.html',
  dead_hang: 'https://www.strengthlog.com/bar-hang/',
  deadlift:
    'https://www.puregym.com/exercises/legs/hamstring-exercises/deadlifts/conventional-deadlift/',
  dip: 'https://www.puregym.com/exercises/chest/dips/',
  downward_dog: 'https://www.hingehealth.com/resources/articles/downward-dog/',
  dumbbell_bench_press: 'https://www.puregym.com/exercises/chest/bench-press/dumbbell-bench-press/',
  dumbbell_curl:
    'https://www.puregym.com/exercises/arms-and-shoulders/bicep-curl/dumbbell-bicep-curls/',
  dumbbell_fly: 'https://www.puregym.com/exercises/chest/chest-fly/dumbbell-chest-fly/',
  dumbbell_front_raise:
    'https://www.puregym.com/exercises/arms-and-shoulders/front-raises/dumbbell-front-raise/',
  dumbbell_romanian_deadlift: 'https://www.strengthlog.com/dumbbell-romanian-deadlift/',
  dumbbell_row: 'https://www.puregym.com/exercises/back/rows/single-arm-dumbbell-row/',
  dumbbell_shoulder_press:
    'https://www.puregym.com/exercises/arms-and-shoulders/shoulder-press/dumbbell-shoulder-press/',
  dumbbell_shrug: 'https://www.strengthlog.com/dumbbell-shrug/',
  face_pull: 'https://www.puregym.com/exercises/arms-and-shoulders/rear-delt-exercises/face-pulls/',
  forearm_plank: 'https://darebee.com/exercises/elbow-plank-hold.html',
  front_squat: 'https://www.puregym.com/exercises/legs/quad-exercises/squats/front-squat/',
  glute_bridge: 'https://www.puregym.com/exercises/glutes/glute-bridge/glute-bridges/',
  goblet_squat: 'https://www.puregym.com/exercises/legs/quad-exercises/squats/goblet-squat/',
  hammer_curl: 'https://www.puregym.com/exercises/arms-and-shoulders/bicep-curl/hammer-curls/',
  hanging_knee_raise: 'https://www.puregym.com/exercises/abs/hanging-knee-raises/',
  high_plank: 'https://darebee.com/exercises/plank-hold.html',
  hip_flexor_stretch: 'https://www.hingehealth.com/resources/articles/kneeling-hip-flexor-stretch/',
  hip_thrust: 'https://www.puregym.com/exercises/glutes/hip-thrusts/barbell-hip-thrust/',
  hollow_hold: 'https://www.hingehealth.com/resources/articles/hollow-body-hold/',
  incline_barbell_bench_press:
    'https://www.puregym.com/exercises/chest/bench-press/barbell-incline-bench-press/',
  incline_dumbbell_press:
    'https://www.puregym.com/exercises/chest/bench-press/incline-dumbbell-press/',
  incline_push_up: 'https://www.puregym.com/exercises/chest/press-up/incline-push-ups/',
  inverted_row: 'https://www.puregym.com/exercises/back/rows/inverted-row/',
  jumping_jack: 'https://darebee.com/exercises/jumping-jacks.html',
  kettlebell_swing: 'https://www.puregym.com/exercises/plyometrics/kettlebells/two-hand-kb-swing/',
  knee_push_up: 'https://darebee.com/exercises/knee-push-ups.html',
  lat_pulldown: 'https://www.puregym.com/exercises/back/lat-exercises/lat-pulldown/',
  lateral_raise: 'https://www.strengthlog.com/dumbbell-lateral-raise/',
  leg_curl:
    'https://www.puregym.com/exercises/legs/hamstring-exercises/hamstring-curls/lying-leg-curl/',
  leg_extension: 'https://www.puregym.com/exercises/legs/quad-exercises/leg-extensions/',
  leg_press:
    'https://www.puregym.com/exercises/legs/quad-exercises/leg-presses/45-degree-leg-press/',
  lying_leg_raise: 'https://darebee.com/exercises/leg-raises.html',
  mountain_climber: 'https://darebee.com/exercises/climbers.html',
  overhead_press:
    'https://www.puregym.com/exercises/arms-and-shoulders/shoulder-press/military-press/',
  overhead_triceps_extension:
    'https://www.puregym.com/exercises/arms-and-shoulders/tricep-extension/overhead-tricep-extension/',
  pike_push_up: 'https://www.puregym.com/exercises/chest/press-up/pike-push-ups/',
  pull_up: 'https://www.puregym.com/exercises/back/pull-up/pull-ups/',
  push_up: 'https://darebee.com/exercises/push-ups.html',
  rear_delt_fly:
    'https://www.puregym.com/exercises/arms-and-shoulders/rear-delt-exercises/rear-delt-flyes/',
  reverse_lunge: 'https://darebee.com/exercises/reverse-lunges.html',
  ring_row: 'https://www.strengthlog.com/ring-row/',
  romanian_deadlift:
    'https://www.puregym.com/exercises/legs/hamstring-exercises/deadlifts/romanian-deadlift/',
  rowing_machine: 'https://www.concept2.com/training/rowing-technique',
  russian_twist: 'https://www.puregym.com/exercises/abs/russian-twists/',
  seated_cable_row: 'https://www.puregym.com/exercises/back/rows/seated-cable-row/',
  side_plank: 'https://darebee.com/exercises/side-elbow-plank-hold.html',
  skull_crusher:
    'https://www.puregym.com/exercises/arms-and-shoulders/tricep-extension/skull-crushers/',
  standing_leg_curl: 'https://www.hingehealth.com/resources/articles/hamstring-curl/',
  standing_march: 'https://darebee.com/exercises/march-steps.html',
  step_up: 'https://www.puregym.com/exercises/glutes/step-ups/step-up/',
  triceps_pushdown:
    'https://www.puregym.com/exercises/arms-and-shoulders/tricep-extension/tricep-pushdowns/',
  walking_lunge: 'https://www.puregym.com/exercises/legs/quad-exercises/lunges/walking-lunges/',
  wall_push_up: 'https://www.hingehealth.com/resources/articles/wall-push-ups/',
  wall_sit: 'https://www.puregym.com/exercises/legs/quad-exercises/wall-sits/wall-sit/',
};
export function formGuide(id: string) {
  if (!Object.prototype.hasOwnProperty.call(pages, id)) return;
  const url = pages[id];
  if (!url) return;
  const publisher = publishers[new URL(url).hostname];
  if (!publisher) return;
  return { url, publisher, kind: publisher === 'StrengthLog' ? 'animation' : 'video' };
}
