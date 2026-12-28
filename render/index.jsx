import '@fontsource/mukta/600.css';
import '@fontsource/mukta/800.css';
import React from 'react';
import { Composition, continueRender, delayRender, registerRoot } from 'remotion';
import BOLD from './fonts/Poppins-Bold.ttf';
import BLACK from './fonts/Poppins-Black.ttf';
import { Reel } from './Reel.jsx';
import { Cover } from './Cover.jsx';

const wait = delayRender('fonts');
for (const [weight, file] of [['700', BOLD], ['900', BLACK]]) document.fonts.add(new FontFace('Poppins', `url(${file})`, { weight }));
Promise.all([...[700, 900].flatMap((w) => ['नेपाली', 'Tech'].map((t) => document.fonts.load(`${w} 40px Poppins`, t))), ...[600, 800].flatMap((w) => ['नेपाली', 'Tech'].map((t) => document.fonts.load(`${w} 40px Mukta`, t)))]).then(() => continueRender(wait));

const size = { width: 1080, height: 1920, fps: 30 };
const Root = () => (
  <>
    <Composition id="Reel" component={Reel} {...size} durationInFrames={300} defaultProps={{ timeline: null }}
      calculateMetadata={({ props }) => ({ durationInFrames: props.timeline?.frames ?? 300 })} />
    <Composition id="Cover" component={Cover} {...size} durationInFrames={100} defaultProps={{ timeline: null }} />
  </>
);
registerRoot(Root);
