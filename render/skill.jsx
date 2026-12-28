// Plays one animation skill frame by frame. The scene is a page of its own; this moves it to the right moment and waits until it is drawn.
import React from 'react';
import { AbsoluteFill, Composition, cancelRender, continueRender, delayRender, registerRoot, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

const Skill = () => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), ref = React.useRef(null);
  const [ready, setReady] = React.useState(false), [start] = React.useState(() => delayRender('scene', { timeoutInMilliseconds: 80_000 }));
  const look = React.useCallback(() => {
    const w = ref.current?.contentWindow;
    if (w?.cfError) return cancelRender(new Error(`The scene stopped: ${w.cfError}`));
    if (w?.cfReady?.()) { setReady(true); return continueRender(start); }
    return setTimeout(look, 30);
  }, [start]);
  React.useLayoutEffect(() => {
    if (!ready) return undefined;
    const wait = delayRender(`frame ${frame}`), w = ref.current.contentWindow;
    try { w.cfSeek(frame / fps); } catch (e) { cancelRender(e); }
    w.requestAnimationFrame(() => w.requestAnimationFrame(() => continueRender(wait)));
    return () => continueRender(wait);
  }, [frame, fps, ready]);
  return <AbsoluteFill><iframe ref={ref} title="scene" src={staticFile('scene/index.html')} onLoad={look} style={{ width: 1080, height: 1920, border: 0 }} /></AbsoluteFill>;
};
registerRoot(() => <Composition id="Skill" component={Skill} width={1080} height={1920} fps={30} durationInFrames={120} calculateMetadata={({ props }) => ({ durationInFrames: props.frames ?? 120 })} />);
