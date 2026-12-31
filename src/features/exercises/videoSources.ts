import { formGuide } from './formGuides';
import { videoLink } from './types';

// IDs from the matching publisher embeds in formGuides. Keep the publisher URL
// alongside each player so the full technique notes remain easy to reach.
const youtube: Record<string, string> = {
  ab_wheel_rollout: 'SBO5aFR09D4',
  assisted_pull_up: 'wFj808u2HWU',
  barbell_back_squat: 'rrJIyZGlK8c',
  barbell_bench_press: 'CjHIKDQ4RQo',
  barbell_curl: 'N5x5M1x1Gd0',
  barbell_row: 'FsK19s8eGFs',
  bird_dog: 'iGa9FINcjO4',
  bodyweight_squat: 'l83R5PblSMA',
  bulgarian_split_squat: 'TEXl2b3__S4',
  burpee: 'EPiqImuolI4',
  cable_crossover: 'QcTcWpkn_bw',
  cable_curl: 'GNlopToAZyg',
  calf_raise: '0sYtV54WZpc',
  close_grip_push_up: 'vdRZaCXFf24',
  crunch: '6-MOsldCZk8',
  dead_bug: 'HLNcfyUrKe0',
  deadlift: 'GxsLrTzyGUU',
  dip: '2HYAeF6o7Bc',
  dumbbell_bench_press: 'AduT4Eq-iP0',
  dumbbell_curl: 'MtXdEcW3Eog',
  dumbbell_fly: 'Nhvz9EzdJ4U',
  dumbbell_front_raise: 'zkP0MsTcIVU',
  dumbbell_row: 'ZRSGpBUVcNw',
  dumbbell_shoulder_press: 'aI2hGzsAMXs',
  face_pull: '0Po47vvj9g4',
  forearm_plank: 'Ak1G3tYH9oA',
  front_squat: 'Q1Ypb8ZNzI4',
  glute_bridge: 'tqp5XQPpTxY',
  goblet_squat: 'zBV3ceGyAxw',
  hammer_curl: 'B4RznoFvTl4',
  hanging_knee_raise: 'O7iDA3ory-w',
  high_plank: 'OF-VZYngRzM',
  hip_thrust: 'aweBS7K71l8',
  incline_barbell_bench_press: '2jFFCy8JBU8',
  incline_dumbbell_press: 'oZVCBM9f8Eo',
  incline_push_up: 'yAbg3_pJKvw',
  inverted_row: '0AsxBmXeOIo',
  jumping_jack: 'jmbNjqtdo1Y',
  kettlebell_swing: '1FjAoO5McVI',
  knee_push_up: 'HyAOppvEBwM',
  lat_pulldown: 'JGeRYIZdojU',
  leg_curl: 'SbSNUXPRkc8',
  leg_extension: '4ZDm5EbiFI8',
  leg_press: 'q4W4_VJbKW0',
  lying_leg_raise: 'ArhAnaoKRac',
  mountain_climber: 'TXVKbYk9xRo',
  overhead_press: 'Y0Bxr57uPbk',
  overhead_triceps_extension: '9wxRhONFsRA',
  pike_push_up: '9NLyrC2joJs',
  pull_up: 'PHdHnZcbsB8',
  push_up: 'n6NbTwfitRA',
  rear_delt_fly: 'nlkF7_2O_Lw',
  reverse_lunge: 'Lq3diknCNOo',
  romanian_deadlift: 'zU-f6DMCdAI',
  rowing_machine: '4zWu1yuJ0_g',
  russian_twist: '99T1EfpMwPA',
  seated_cable_row: 'Nx0TzjgsI-0',
  side_plank: 'CZm94xl96Uc',
  skull_crusher: 'sDxcKjCqXAo',
  standing_march: '4DLD4RDdI4M',
  step_up: 'DxUNi119Qzs',
  triceps_pushdown: 'LXkCrxn3caQ',
  walking_lunge: 'mAgbXQdd4LM',
  wall_sit: '6Li55TURhVg',
};

export type VideoSource =
  | { type: 'youtube'; id: string }
  | { type: 'file'; uri: string }
  | { type: 'publisher'; uri: string };

export function exerciseVideo(exerciseId: string): VideoSource | undefined {
  const guide = formGuide(exerciseId);
  if (!guide) return;
  const id = youtube[exerciseId];
  return id ? { type: 'youtube', id } : { type: 'publisher', uri: guide.url };
}

// No user-provided HTML or arbitrary web pages inside the app. Unsupported
// links retain the external open action.
export function customVideo(input?: string): VideoSource | undefined {
  if (!input || !videoLink.safeParse(input).success) return;
  const url = new URL(input);
  const host = url.hostname.replace(/^(?:www\.|m\.)/, '');
  const path = url.pathname.split('/');
  const id =
    host === 'youtu.be'
      ? path[1]
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? url.pathname === '/watch'
          ? url.searchParams.get('v')
          : path[1] === 'embed' || path[1] === 'shorts'
            ? path[2]
            : undefined
        : undefined;
  if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return { type: 'youtube', id };
  if (/\.(?:mp4|m4v|m3u8)$/i.test(url.pathname)) return { type: 'file', uri: input };
}

// WKWebView and Android require an application identity for YouTube's
// embedded player. Never supply a user's name, profile, or workout to it.
export const appOrigin = 'https://com.acqron.nourishbase';
export function youtubeDocument(id: string) {
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) throw Error('Invalid video');
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body,#player{margin:0;width:100%;height:100%;border:0;background:#000}</style></head>
<body><div id="player"></div>
<script>
function notify(value){window.ReactNativeWebView.postMessage(value);}
function onYouTubeIframeAPIReady(){
  new YT.Player('player',{
    host:'https://www.youtube-nocookie.com',videoId:'${id}',width:'100%',height:'100%',
    playerVars:{autoplay:0,controls:1,fs:1,playsinline:1,origin:'${appOrigin}'},
    events:{onReady:function(){notify('ready')},onError:function(){notify('error')}}
  });
}
</script><script src="https://www.youtube.com/iframe_api" onerror="notify('error')"></script>
</body></html>`;
}
