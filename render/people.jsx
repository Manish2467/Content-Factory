// Cartoon people drawn in code. Feet are at 0,0; a grown-up is about 650 units tall.
import React from 'react';

import { pose, reach } from './pose.js';
import { FLAT_SKINS, Skin2 } from './skins2d.jsx';

const { sin, abs, atan2, PI } = Math;
export const pick = (list, n) => list[((n % list.length) + list.length) % list.length];
const SKIN = ['#C98B62', '#E0A97F', '#A96F49', '#F0C3A0', '#B97C55'];
const HAIR = ['#1D1A24', '#2B1D1A', '#3A2620', '#14131A'];

const Item = ({ kind, t }) => {
  switch (kind) {
    case 'phone': return <g><rect x={-20} y={-52} width={40} height={74} rx={8} fill="#1b2233" /><rect x={-15} y={-45} width={30} height={58} rx={3} fill="#7fd4ff" /></g>;
    case 'pen': return <path d="M0 6 L26 -40" stroke="#F5B82E" strokeWidth={9} strokeLinecap="round" />;
    case 'wrench': return <g transform="rotate(20)"><rect x={-8} y={-86} width={16} height={96} rx={7} fill="#C6D0DE" /><path d="M-24 -110 a26 26 0 1 0 48 0 l-14 14 h-20z" fill="#C6D0DE" /></g>;
    case 'hammer': return <g transform="rotate(24)"><rect x={-7} y={-96} width={14} height={110} rx={6} fill="#A86B3C" /><rect x={-36} y={-116} width={72} height={34} rx={8} fill="#55617A" /></g>;
    case 'hoe': return <g transform="rotate(16)"><rect x={-6} y={-150} width={12} height={420} rx={6} fill="#A86B3C" /><path d="M-4 262 h62 l-10 26 h-52z" fill="#7C8798" /></g>;
    case 'case': return <g><path d="M-20 0 v-14 h40 v14" fill="none" stroke="#2b2b3a" strokeWidth={9} /><rect x={-58} y={4} width={116} height={186} rx={16} fill="#E4572E" /><path d="M-30 14 v166 M0 14 v166 M30 14 v166" stroke="#B93E1B" strokeWidth={6} /><circle cx={-36} cy={198} r={12} fill="#222" /><circle cx={36} cy={198} r={12} fill="#222" /></g>;
    case 'umbrella': return <g><path d="M0 14 V-190" stroke="#3b3b4a" strokeWidth={9} /><path d="M-170 -180 A170 150 0 0 1 170 -180 Q142 -206 113 -180 Q85 -206 57 -180 Q28 -206 0 -180 Q-28 -206 -57 -180 Q-85 -206 -113 -180 Q-142 -206 -170 -180z" fill="#E4572E" /></g>;
    case 'scroll': return <g transform="rotate(-24)"><rect x={-52} y={-16} width={104} height={32} rx={14} fill="#FFF7E2" /><rect x={-9} y={-18} width={18} height={36} fill="#E4572E" /></g>;
    case 'mic': return <g><rect x={-7} y={-26} width={14} height={62} rx={6} fill="#333c52" /><circle cx={0} cy={-38} r={19} fill="#77829a" /></g>;
    case 'cup': return <g><rect x={-20} y={-34} width={40} height={44} rx={7} fill="#fff" /><path d="M20 -24 q20 4 0 22" fill="none" stroke="#fff" strokeWidth={7} /><path d={`M-6 -44 q${sin(t * 3) * 10} -16 0 -34`} stroke="#fff" strokeWidth={6} fill="none" opacity={0.7} strokeLinecap="round" /></g>;
    case 'notes': return <g>{[-26, -9, 9, 26].map((a, i) => <g key={i} transform={`rotate(${a + sin(t * 4) * 3})`}><rect x={-27} y={-112} width={54} height={108} rx={6} fill={i % 2 ? '#5DB075' : '#7CC98F'} /><circle cx={0} cy={-60} r={15} fill="#E6F6E9" /></g>)}</g>;
    case 'bat': return <g transform="rotate(200)"><rect x={-7} y={-40} width={14} height={60} fill="#444" /><rect x={-20} y={14} width={40} height={170} rx={12} fill="#E5B773" /></g>;
    case 'ladle': return <g><rect x={-5} y={-20} width={10} height={90} rx={5} fill="#7C8798" /></g>;
    case 'flag': return <g><rect x={-5} y={-190} width={10} height={210} rx={4} fill="#EDEFF5" /><path d={`M5 -188 q40 ${sin(t * 5) * 14 - 8} 110 0 v70 q-60 ${sin(t * 5 + 1) * 14} -110 0z`} fill="#E4572E" /></g>;
    case 'steth': return <g><circle cx={8} cy={0} r={20} fill="#C6D0DE" /><circle cx={8} cy={0} r={11} fill="#77829a" /></g>;
    default: return null;
  }
};
// Held in both hands, in front of the chest.
const Both = ({ kind, t }) => {
  switch (kind) {
    case 'book': return <g><path d="M0 -54 Q-46 -78 -96 -60 V34 Q-46 18 0 42 Q46 18 96 34 V-60 Q46 -78 0 -54z" fill="#E4572E" /><path d="M0 -48 Q-44 -68 -86 -54 V24 Q-44 10 0 32 Q44 10 86 24 V-54 Q44 -68 0 -48z" fill="#FFF7E2" /><path d="M0 -48 V32" stroke="#d9c79f" strokeWidth={4} /><path d="M-70 -32 q30 -8 54 4 M-70 -10 q30 -8 54 4 M16 -28 q26 -12 54 -4 M16 -6 q26 -12 54 -4" stroke="#b9ab8a" strokeWidth={5} fill="none" /></g>;
    case 'board': return <g><rect x={-66} y={-84} width={132} height={150} rx={10} fill="#A86B3C" /><rect x={-54} y={-66} width={108} height={122} fill="#fff" /><rect x={-22} y={-94} width={44} height={22} rx={6} fill="#7C8798" /><path d="M-40 -40 h80 M-40 -14 h80 M-40 12 h50" stroke="#A9B4C6" strokeWidth={8} /></g>;
    case 'paper': return <g><rect x={-96} y={-66} width={192} height={132} rx={8} fill="#FFF7E2" stroke="#E5B82E" strokeWidth={8} /><path d="M-58 -30 h116 M-40 -4 h80" stroke="#B9A56C" strokeWidth={8} /><circle cx={52} cy={36} r={18} fill="#E4572E" /></g>;
    case 'baby': return <g transform={`rotate(${sin(t * 2) * 4})`}><ellipse cx={0} cy={10} rx={92} ry={46} fill="#8FD0E8" /><circle cx={-62} cy={-12} r={36} fill="#E0A97F" /><path d="M-96 -20 a36 36 0 0 1 64 -14 q-30 -6 -64 14" fill="#2B1D1A" /><path d="M-74 -8 q6 6 12 0 M-54 -8 q6 6 12 0" stroke="#3a2620" strokeWidth={4} fill="none" /></g>;
    case 'box': return <g><rect x={-84} y={-70} width={168} height={136} rx={8} fill="#D79B5B" /><path d="M-84 -26 h168" stroke="#B67B3D" strokeWidth={6} /><rect x={-16} y={-70} width={32} height={136} fill="#EBC08D" /></g>;
    case 'camera': return <g><rect x={-66} y={-52} width={132} height={88} rx={14} fill="#28304a" /><circle cx={0} cy={-6} r={32} fill="#5b6787" /><circle cx={0} cy={-6} r={18} fill="#9fdcff" /><rect x={-50} y={-68} width={40} height={20} rx={5} fill="#28304a" /><circle cx={48} cy={-36} r={7} fill="#E4572E" /></g>;
    case 'plate': return <g><ellipse cx={0} cy={10} rx={104} ry={26} fill="#fff" /><path d="M-50 4 q50 -70 100 0z" fill="#FFF3D6" /><circle cx={-62} cy={2} r={15} fill="#5DB075" /><circle cx={62} cy={2} r={15} fill="#F5B82E" /></g>;
    case 'pass': return <g><rect x={-56} y={-76} width={112} height={146} rx={12} fill="#1F6F4A" /><circle cx={0} cy={-16} r={28} fill="none" stroke="#F5D06B" strokeWidth={7} /><path d="M-26 36 h52" stroke="#F5D06B" strokeWidth={8} /></g>;
    case 'guitar': return <g transform="rotate(-20)"><rect x={-190} y={-14} width={170} height={20} rx={6} fill="#6B4226" /><rect x={-216} y={-22} width={34} height={36} rx={6} fill="#3a2417" /><circle cx={6} cy={0} r={50} fill="#D9853B" /><circle cx={74} cy={0} r={66} fill="#D9853B" /><circle cx={42} cy={-2} r={20} fill="#3a2417" /></g>;
    default: return null;
  }
};

const Hat = ({ kind }) => {
  switch (kind) {
    case 'hard': return <g><path d="M-66 -26 A66 62 0 0 1 66 -26z" fill="#F5B82E" /><rect x={-80} y={-32} width={160} height={16} rx={8} fill="#E09E12" /><rect x={-11} y={-92} width={22} height={62} rx={8} fill="#FFD36B" /></g>;
    case 'chef': return <g><path d="M-56 -30 V-70 Q-104 -78 -84 -122 Q-62 -160 -24 -138 Q0 -172 34 -140 Q82 -152 86 -108 Q88 -76 56 -70 V-30z" fill="#fff" /><path d="M-56 -46 h112" stroke="#D8DFEA" strokeWidth={8} /></g>;
    case 'grad': return <g><path d="M-52 -34 V-62 h104 V-34 Q0 -18 -52 -34z" fill="#1C2340" /><path d="M0 -104 L112 -68 L0 -34 L-112 -68z" fill="#28315A" /><path d="M84 -74 V-22" stroke="#F5B82E" strokeWidth={6} /><circle cx={84} cy={-18} r={9} fill="#F5B82E" /></g>;
    case 'topi': return <g><path d="M-58 -30 L-48 -92 Q8 -118 58 -82 L58 -30 Q0 -48 -58 -30z" fill="#C8374B" /><path d="M-52 -58 l18 -18 18 18 18 -18 18 18 18 -18 18 16" fill="none" stroke="#F6E3B0" strokeWidth={7} /><path d="M-55 -40 l18 -10 18 10 18 -10 18 10 18 -10 18 8" fill="none" stroke="#2C8C6B" strokeWidth={6} /></g>;
    case 'nurse': return <g><path d="M-46 -48 L-54 -88 Q0 -108 54 -88 L46 -48 Q0 -62 -46 -48z" fill="#fff" /><path d="M0 -90 v26 M-13 -77 h26" stroke="#E4572E" strokeWidth={9} /></g>;
    case 'straw': return <g><ellipse cx={0} cy={-34} rx={122} ry={22} fill="#E8C578" /><path d="M-58 -38 Q-50 -104 0 -106 Q50 -104 58 -38z" fill="#F2D592" /><path d="M-57 -48 Q0 -34 57 -48" stroke="#C2563A" strokeWidth={13} fill="none" /></g>;
    case 'cap': return <g><path d="M-62 -26 A62 62 0 0 1 62 -26z" fill="#2E5AAC" /><path d="M10 -30 h86 q6 16 -14 16 H10z" fill="#23468A" /></g>;
    case 'hood': return null;
    default: return null;
  }
};

/** The same person as a stick figure: a round head, lines for the body, and what tells you who it is (hat, hair, tie, bag). */
const Stick = ({ x = 540, y = 1240, s = 1, flip = false, who = {}, act = 'idle', item, both, t, phase = 0, mood = 'smile', talk = false, seat = false, dir = 0, look }) => {
  const T = t + phase, a = pose(act, T, { clock: t, dir, breathe: sin(T * 2.2) * 3 }), { ink, back } = look, { hair = HAIR[0], style = 'short', top, skirt, coat, tie, vest, hat, steth, glasses, beard, pack, scarf, apron } = who;
  const hauls = act === 'haul' || (Array.isArray(act) && act[0][0] === 'haul'), way = abs(a.dir) > 0.5 ? (a.dir > 0 ? 1 : -1) : 0, neck = -496, hip = -288;
  const line = { 'data-keep': 1, fill: 'none', stroke: ink, strokeWidth: look.toon ? 21 : 15, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const arm = (q) => <path d={`M${look.toon ? (q === a.L ? -36 : 36) : 0} ${neck + 26} L${q.mid[0]} ${q.mid[1]} L${q.end[0]} ${q.end[1]}`} {...line} />;
  const leg = (side) => { const foot = side < 0 ? a.fl : a.fr, { mid, end } = reach(0, hip, foot[0], foot[1] - 8 - a.y, 142, 142, side < 0 ? (way ? -way : 1) : (way ? -way : -1)); return <path d={`M0 ${hip} L${mid[0]} ${mid[1]} L${end[0]} ${end[1]} h${(way || side) * 24}`} {...line} />; };
  const blink = (T * 0.31 + phase * 0.37) % 1 > 0.965 ? 0.12 : 1, open = talk ? abs(sin(T * 11) * sin(T * 4.3)) : 0, fx = a.dir * 20, fem = ['long', 'bun', 'pony'].includes(style), robe = coat ?? vest ?? apron;
  return <g data-who="1" transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    {hauls ? <g transform="translate(-124 -212)"><path d="M-20 6 V-58 H20 V6" fill="none" stroke="#2b2b3a" strokeWidth={9} /><Item kind="case" t={T} /></g> : null}
    <g transform={`translate(0 ${a.y})`}>
      {pack ? <rect x={-72} y={-470} width={86} height={150} rx={28} fill={pack} /> : null}
      {!seat ? <>{leg(-1)}{leg(1)}</> : null}
      {robe ? <path d={`M-30 ${neck + 14} H30 L${coat ? 62 : 46} ${coat ? -190 : hip} H${coat ? -62 : -46}z`} fill={robe} /> : null}
      {skirt ? <path d={`M-16 ${hip - 60} L${-88 + sin(T * 3) * 6} -130 H${88 + sin(T * 3) * 6} L16 ${hip - 60}z`} fill={skirt} /> : null}
      <path d={`M0 ${neck - 10} V${hip}`} {...line} />
      {look.toon && !robe && !skirt ? <g data-keep="1" strokeLinejoin="round"><path d={`M-30 ${neck + 10} Q0 ${neck - 2} 30 ${neck + 10} Q50 ${neck + 60} 46 ${hip - 6} Q0 ${hip + 18} -46 ${hip - 6} Q-50 ${neck + 60} -30 ${neck + 10}z`} fill={top ?? '#f2b233'} stroke={ink} strokeWidth={11} /><path d={`M16 ${neck + 10} Q50 ${neck + 40} 42 ${hip - 10} Q22 ${hip + 2} 8 ${hip + 4} Q30 ${neck + 90} 16 ${neck + 10}z`} fill="#1c1030" opacity={0.2} /><path d={`M-45 ${hip - 34} Q0 ${hip - 14} 45 ${hip - 34}`} fill="none" stroke="#7a4a24" strokeWidth={14} /><rect x={-11} y={hip - 36} width={22} height={20} rx={4} fill="#ffd257" /></g> : !robe && !skirt && top ? <path d={`M-26 ${neck + 16} H26 L34 ${hip - 26} H-34z`} fill={top} /> : null}
      {tie ? <path d={`M-9 ${neck + 14} h18 l-4 16 l12 78 l-17 22 l-17 -22 l12 -78z`} fill={tie} /> : null}
      {steth ? <path data-keep="1" d={`M-22 ${neck + 14} Q-26 -404 0 -400 Q26 -404 22 ${neck + 14} M0 -400 v24`} fill="none" stroke={ink} strokeWidth={6} /> : null}
      {scarf ? <path d={`M-40 ${neck} Q0 ${neck + 26} 40 ${neck} L34 ${neck + 26} L20 -380 L0 -384 L4 ${neck + 32} L-36 ${neck + 26}z`} fill={scarf} /> : null}
      {arm(a.L)}
      <g transform={`rotate(${a.tilt} 0 -520)`}><g transform="translate(0 -578)">
        {style === 'long' && !hat ? <path d="M-74 -10 Q-96 80 -70 104 H70 Q96 80 74 -10z" fill={hair} /> : null}{style === 'bun' ? <circle cy={-86} r={30} fill={hair} /> : null}{style === 'pony' ? <path d={`M${-54 * (dir || 1)} -40 q${-66 * (dir || 1)} ${20 + sin(T * 5) * 12} ${-44 * (dir || 1)} 110 q${30 * (dir || 1)} -24 ${50 * (dir || 1)} -70z`} fill={hair} /> : null}
        <circle data-keep="1" r={72} cy={-2} fill={look.paper ? '#fffefb' : back} stroke={ink} strokeWidth={look.toon ? 14 : 12} />{look.toon ? <path data-keep="1" d="M22 -64 A66 66 0 0 1 -34 55 A84 84 0 0 0 22 -64z" fill="#5a4a78" opacity={0.2} /> : null}
        {!hat || ['nurse'].includes(hat) ? (fem ? <path d="M-70 -6 Q-72 -80 0 -80 Q72 -80 70 -6 Q56 -44 22 -50 Q-30 -46 -70 -6z" fill={hair} /> : style === 'grey' ? null : <path d="M-66 -28 Q-52 -84 6 -82 Q58 -80 67 -30 L44 -48 L26 -34 L4 -52 L-18 -36 L-38 -52z" fill={hair} />) : null}
        {beard ? <path d="M-60 14 Q-44 72 0 72 Q44 72 60 14 Q0 44 -60 14z" fill={hair} /> : null}
        <g data-keep="1" transform={`translate(${fx} 0)`} fill={ink} stroke="none">
          {look.toon ? [-25, 25].map((q) => <g key={q}><ellipse cx={q} cy={-4} rx={20} ry={22 * blink} fill="#fff" stroke={ink} strokeWidth={6} /><ellipse cx={q + 3 + sin(T * 0.9) * 4} cy={-3} rx={8} ry={10 * blink} /></g>) : <><ellipse cx={-23} cy={-4} rx={8} ry={12 * blink} /><ellipse cx={23} cy={-4} rx={8} ry={12 * blink} /></>}
          {hat === 'hood' || mood === 'sad' ? <path d={hat === 'hood' ? 'M-38 -30 L-12 -20 M38 -30 L12 -20' : 'M-38 -22 L-14 -31 M38 -22 L14 -31'} fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" /> : null}
          {glasses ? <g fill="none" stroke={ink} strokeWidth={5} transform={look.toon ? 'scale(1.18)' : undefined}><circle cx={-23} cy={-4} r={20} /><circle cx={23} cy={-4} r={20} /></g> : null}
          {open > 0.12 ? <ellipse cx={0} cy={33} rx={15} ry={4 + open * 14} /> : <path d={mood === 'sad' ? 'M-18 42 q18 -18 36 0' : 'M-22 26 q22 24 44 0'} fill="none" stroke={ink} strokeWidth={8} strokeLinecap="round" />}
        </g>
        {hat && hat !== 'hood' ? <g transform="translate(0 -8) scale(1.12)"><Hat kind={hat} /></g> : null}{hat === 'hood' ? <path d="M-78 -8 Q-80 -92 0 -92 Q80 -92 78 -8 Q40 -34 0 -34 Q-40 -34 -78 -8z" fill="#3A3556" /> : null}
      </g></g>
      {both ? <g transform={`translate(${(a.L.end[0] + a.R.end[0]) / 2} ${(a.L.end[1] + a.R.end[1]) / 2 - 8})`}><Both kind={both} t={T} /></g> : null}
      {arm(a.R)}{item ? <g transform={`translate(${a.R.end[0]} ${a.R.end[1]}) rotate(${a.turn})`}><Item kind={item} t={T} /></g> : null}
    </g>
  </g>;
};
/** One person in the look of this video. */
export const Person = (props) => { const look = FLAT_SKINS[React.useContext(Skin2)]; return look?.stick ? <Stick {...props} look={look} /> : <Full {...props} />; };

/** who: { skin, hair, style, top, bottom, ... } act: a name from ACTS in pose.js, or a timed list of them */
const Full = ({ x = 540, y = 1240, s = 1, flip = false, who = {}, act = 'idle', item, both, t, phase = 0, mood = 'smile', talk = false, seat = false, dir = 0 }) => {
  const T = t + phase, breathe = sin(T * 2.2) * 3, a = pose(act, T, { clock: t, dir, breathe });
  const hauls = act === 'haul' || (Array.isArray(act) && act[0][0] === 'haul');
  const { skin = SKIN[0], hair = HAIR[0], style = 'short', top = '#2E5AAC', bottom = '#2A3350', shoe = '#1C2032', sleeve = true, skirt, coat, tie, apron, vest, hat, steth, glasses, beard, pack, scarf, stripe, patch } = who;
  const armColor = coat ?? top;
  const knee = abs(a.dir) > 0.5 ? (a.dir > 0 ? 1 : -1) : 0;
  const leg = (side) => { const foot = side < 0 ? a.fl : a.fr; return reach(side * 34, -288, foot[0], foot[1] - 14 - a.y, 138, 138, side < 0 ? (knee ? -knee : 1) : (knee ? -knee : -1)); };
  const Arm = ({ side }) => {
    const { from, mid, end } = side < 0 ? a.L : a.R, line = `M${from[0]} ${from[1] + 4} L${mid[0]} ${mid[1]} L${end[0]} ${end[1]}`;
    const turn = atan2(end[1] - mid[1], end[0] - mid[0]) * 180 / PI;
    return <g>
      <path d={line} fill="none" stroke={shade} strokeWidth={49} strokeLinecap="round" strokeLinejoin="round" />
      <path d={line} fill="none" stroke={sleeve ? armColor : skin} strokeWidth={42} strokeLinecap="round" strokeLinejoin="round" />
      {!sleeve ? <path d={`M${from[0]} ${from[1] + 4} L${from[0] + (mid[0] - from[0]) * 0.62} ${from[1] + 4 + (mid[1] - from[1]) * 0.62}`} stroke={armColor} strokeWidth={48} strokeLinecap="round" /> : null}
      <g transform={`translate(${end[0]} ${end[1]}) rotate(${turn}) scale(1 ${side})`} fill={skin}><ellipse cx={7} cy={0} rx={26} ry={21} /><ellipse cx={5} cy={-19} rx={13} ry={8} transform="rotate(-28 5 -19)" /></g>
      {side > 0 && item ? <g transform={`translate(${end[0]} ${end[1]}) rotate(${a.turn})`}><Item kind={item} t={T} /></g> : null}
    </g>; };
  const Leg = ({ side }) => { const { mid, end } = leg(side);
    return <g><path d={`M${side * 34} -300 L${mid[0]} ${mid[1]} L${end[0]} ${end[1]}`} fill="none" stroke={skirt ? skin : bottom} strokeWidth={skirt ? 36 : 54} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${end[0] - 26} ${end[1] + 18} q0 -30 30 -28 q${knee < 0 ? 0 : 30} 6 ${knee < 0 ? 4 : 32} 28z`} transform={knee < 0 || (!knee && side < 0) ? `translate(${2 * end[0]} 0) scale(-1 1)` : undefined} fill={shoe} /></g>; };
  const blink = (T * 0.31 + phase * 0.37) % 1 > 0.965 ? 0.1 : 1, open = talk ? abs(sin(T * 11) * sin(T * 4.3)) : 0, fx = a.dir * 14, far = abs(a.dir) > 0.5 && !both ? (a.dir > 0 ? 1 : -1) : 0;
  const shade = 'rgba(20,20,50,.13)';
  return (
    <g data-who="1" transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      {!seat ? <ellipse cx={0} cy={8} rx={112} ry={17} fill="rgba(10,14,40,.22)" /> : null}
      {hauls ? <g transform="translate(-124 -212)"><path d="M-20 6 V-58 H20 V6" fill="none" stroke="#2b2b3a" strokeWidth={9} /><Item kind="case" t={T} /></g> : null}
      <g transform={`translate(0 ${a.y})`}>
        {pack ? <rect x={-92} y={-490} width={184} height={200} rx={44} fill={pack} /> : null}
        {!seat ? <><Leg side={-1} /><Leg side={1} /></> : null}
        {style === 'long' ? <g transform={`rotate(${a.tilt} 0 -520)`}><path d="M-70 -590 Q-88 -470 -74 -436 Q0 -410 74 -436 Q88 -470 70 -590z" fill={hair} /></g> : null}
        <rect x={-23} y={-536} width={46} height={64} rx={18} fill={skin} /><path d="M-23 -506 q23 20 46 0 v14 q-23 16 -46 0z" fill={shade} />
        {far ? <Arm side={far} /> : null}
        {/* body */}
        {skirt ? <path d={`M-66 -330 L${-108 + sin(T * 3) * 6} -120 Q0 -98 ${108 + sin(T * 3) * 6} -120 L66 -330z`} fill={skirt} /> : null}
        <path d={`M-88 ${-476 + breathe} Q-60 -500 0 -498 Q60 -500 88 ${-476 + breathe} L70 -284 Q0 -266 -70 -284z`} fill={top} />
        {stripe ? <path d={`M-81 -430 L81 -430 M-77 -386 L77 -386 M-73 -342 L73 -342`} stroke={stripe} strokeWidth={15} /> : null}
        {vest ? <><path d="M-88 -476 Q-60 -500 -30 -498 L-10 -278 Q-50 -274 -72 -284z" fill={vest} /><path d="M88 -476 Q60 -500 30 -498 L10 -278 Q50 -274 72 -284z" fill={vest} /><path d="M-79 -400 L-22 -400 M79 -400 L22 -400 M-75 -350 L-17 -350 M75 -350 L17 -350" stroke="#FFF6B8" strokeWidth={14} /></> : null}
        {coat ? <><path d="M-90 -476 Q-60 -500 -26 -499 L-8 -190 Q-60 -186 -90 -200z" fill={coat} /><path d="M90 -476 Q60 -500 26 -499 L8 -190 Q60 -186 90 -200z" fill={coat} /><path d="M-26 -499 L-10 -420 L-46 -452z M26 -499 L10 -420 L46 -452z" fill={shade} /><rect x={30} y={-390} width={40} height={8} rx={4} fill={shade} /></> : null}
        {tie ? <path d="M-10 -494 h20 l-5 18 l14 92 l-19 24 l-19 -24 l14 -92z" fill={tie} /> : null}
        {apron ? <path d="M-46 -452 h92 l14 58 l12 210 Q0 -168 -72 -184 l12 -210z" fill={apron} /> : null}
        {steth ? <><path d="M-34 -494 Q-40 -410 0 -404 Q40 -410 34 -494" fill="none" stroke="#28304a" strokeWidth={8} /><path d="M0 -404 v34" stroke="#28304a" strokeWidth={8} /><circle cx={0} cy={-362} r={13} fill="#C6D0DE" stroke="#28304a" strokeWidth={5} /></> : null}
        {scarf ? <path d="M-84 -478 Q0 -440 84 -478 L72 -440 Q30 -400 40 -300 L4 -300 Q8 -400 -78 -440z" fill={scarf} /> : null}
        {patch ? <path d="M44 -440 v26 M31 -427 h26" stroke={patch} strokeWidth={9} /> : null}
        {pack ? <path d="M-58 -494 Q-66 -420 -54 -350 M58 -494 Q66 -420 54 -350" stroke={shade} strokeWidth={18} fill="none" /> : null}
        {/* head */}
        <g transform={`rotate(${a.tilt} 0 -520)`}><g transform="translate(0 -578)">
          {style === 'pony' ? <path d={`M${-50 * (dir || 1)} -30 q${-64 * (dir || 1)} ${16 + sin(T * 5) * 12} ${-46 * (dir || 1)} 104 q${30 * (dir || 1)} -20 ${52 * (dir || 1)} -70z`} fill={hair} /> : null}
          {style === 'bun' ? <circle cx={0} cy={-76} r={33} fill={hair} /> : null}
          {hat === 'hood' ? <path d="M-86 66 Q-102 -92 0 -98 Q102 -92 86 66 Q0 96 -86 66z" fill={top} /> : null}
          <circle cx={-60} cy={4} r={14} fill={skin} /><circle cx={60} cy={4} r={14} fill={skin} />
          <path d="M-60 -14 Q-60 -70 0 -70 Q60 -70 60 -14 V14 Q56 66 0 68 Q-56 66 -60 14z" fill={hat === 'hood' ? '#2a2740' : skin} />
          {hat !== 'hood' ? <>
            {beard ? <path d="M-60 6 Q-54 66 0 70 Q54 66 60 6 Q46 30 24 26 Q0 16 -24 26 Q-46 30 -60 6z" fill={hair} /> : null}
            {style === 'short' ? <path d="M-65 -6 Q-74 -84 -6 -86 Q74 -88 65 -6 Q58 -34 40 -42 Q-6 -30 -44 -46 Q-60 -30 -65 -6z" fill={hair} /> : null}
            {style === 'side' ? <path d="M-66 0 Q-78 -80 -10 -88 Q80 -92 66 0 Q62 -26 50 -40 Q10 -30 -20 -58 Q-34 -30 -58 -28z" fill={hair} /> : null}
            {['long', 'pony', 'bun'].includes(style) ? <path d="M-67 12 Q-82 -84 0 -88 Q82 -84 67 12 Q62 -28 36 -50 Q4 -28 -44 -34 Q-60 -22 -67 12z" fill={hair} /> : null}
            {style === 'grey' ? <path d="M-65 4 Q-74 -50 -46 -58 Q-54 -20 -58 6z M65 4 Q74 -50 46 -58 Q54 -20 58 6z" fill="#C9CDD6" /> : null}
          </> : null}
          <g transform={`translate(${fx} 0)`}>
            <ellipse cx={-24} cy={2} rx={7.5} ry={9.5 * blink} fill={hat === 'hood' ? '#FF6B5E' : '#1a1a2a'} /><ellipse cx={24} cy={2} rx={7.5} ry={9.5 * blink} fill={hat === 'hood' ? '#FF6B5E' : '#1a1a2a'} />
            {hat !== 'hood' ? <>
              <path d={mood === 'sad' ? 'M-36 -14 q12 -12 24 -8 M36 -14 q-12 -12 -24 -8' : 'M-36 -18 q12 -9 24 -2 M36 -18 q-12 -9 -24 -2'} stroke={hair} strokeWidth={6} fill="none" strokeLinecap="round" />
              <path d="M0 6 q7 13 -3 15" stroke={shade} strokeWidth={6} fill="none" strokeLinecap="round" />
              <circle cx={-38} cy={24} r={9} fill="#E4572E" opacity={0.18} /><circle cx={38} cy={24} r={9} fill="#E4572E" opacity={0.18} />
              {open > 0.12 ? <ellipse cx={0} cy={37} rx={14} ry={4 + open * 12} fill="#7A2431" /> : mood === 'sad' ? <path d="M-14 42 q14 -13 28 0" stroke="#7A2431" strokeWidth={6} fill="none" strokeLinecap="round" /> : <path d="M-18 32 q18 20 36 0z" fill="#fff" stroke="#7A2431" strokeWidth={5} strokeLinejoin="round" />}
              {glasses ? <g fill="none" stroke="#28304a" strokeWidth={5}><circle cx={-24} cy={2} r={18} /><circle cx={24} cy={2} r={18} /><path d="M-6 2 h12" /></g> : null}
            </> : null}
          </g>
          <Hat kind={hat} />
        </g></g>
        {far !== -1 ? <Arm side={-1} /> : null}
        {both ? <g transform={`translate(${(a.L.end[0] + a.R.end[0]) / 2} ${(a.L.end[1] + a.R.end[1]) / 2 - 8})`}><Both kind={both} t={T} /></g> : null}
        {both ? <circle cx={a.L.end[0]} cy={a.L.end[1]} r={21} fill={skin} /> : null}
        {far !== 1 ? <Arm side={1} /> : null}
      </g>
    </g>
  );
};

// Clothes by role. n changes who it is, so two nurses in one video are not the same person.
const woman = (n) => pick(['bun', 'pony', 'long'], n), man = (n) => pick(['short', 'side'], n);
const face = (n) => ({ skin: pick(SKIN, n * 2 + 1), hair: pick(HAIR, n) });
export const cast = (role, n = 0) => {
  const f = n % 2 === 0, base = { ...face(n), style: f ? woman(n >> 1) : man(n >> 1) };
  switch (role) {
    case 'nurse': return { ...base, top: '#3FB6A8', bottom: '#2F9A8D', shoe: '#fff', sleeve: false, steth: true, hat: f ? 'nurse' : undefined, patch: '#fff' };
    case 'doctor': return { ...base, top: '#7FB4E6', coat: '#F7FAFF', bottom: '#33415F', steth: true, glasses: n % 3 === 0 };
    case 'worker': return { ...base, top: '#3F6FB5', bottom: '#2B3F66', vest: '#F28C28', hat: 'hard', shoe: '#5A3B22' };
    case 'mechanic': return { ...base, style: man(n), top: '#E8ECF4', bottom: '#2D5B8E', apron: '#2D5B8E', sleeve: false, hat: 'cap', shoe: '#5A3B22' };
    case 'chef': return { ...base, top: '#fff', bottom: '#38415A', hat: 'chef', scarf: undefined, apron: '#E8EDF6', tie: '#E4572E' };
    case 'hotel': return { ...base, top: '#fff', coat: undefined, vest: undefined, tie: '#F5B82E', bottom: '#7B2338', apron: undefined, stripe: undefined, scarf: f ? '#7B2338' : undefined, ...(f ? {} : { top: '#7B2338' }) };
    case 'boss': return { ...base, top: '#fff', coat: '#2B3558', tie: f ? undefined : '#C8374B', bottom: '#2B3558' };
    case 'office': return { ...base, top: pick(['#5B8DEF', '#F28C6A', '#6BBF8A', '#A77BD8'], n), bottom: '#38415A' };
    case 'student': return { ...base, top: pick(['#F5B82E', '#E4572E', '#45A9D8', '#7BC47F'], n), bottom: '#3B4A78', pack: pick(['#E4572E', '#2E5AAC', '#2C8C6B'], n) };
    case 'graduate': return { ...base, top: '#28315A', coat: '#28315A', bottom: '#1C2340', hat: 'grad', scarf: '#F5B82E' };
    case 'teacher': return { ...base, top: '#C8374B', bottom: '#38415A', glasses: true, coat: f ? undefined : '#7D5A3C' };
    case 'farmer': return { ...base, top: pick(['#E98B4A', '#C8374B'], n), bottom: '#6B4A2E', hat: 'straw', scarf: '#F5E3B3', shoe: '#5A3B22', sleeve: false };
    case 'nepali': return f ? { ...base, style: 'long', top: '#C8374B', bottom: '#8E1F35', skirt: '#C8374B', scarf: '#2C8C6B', sleeve: false } : { ...base, top: '#EFE6CF', bottom: '#EFE6CF', vest: undefined, coat: '#2B3350', hat: 'topi' };
    case 'traveller': return { ...base, top: pick(['#2C8C6B', '#5B8DEF'], n), bottom: '#4A5478', pack: '#E4572E' };
    case 'patient': return { ...base, top: '#CFE4F4', bottom: '#B7D2E8', shoe: '#8FB1CC' };
    case 'thief': return { ...base, top: '#3A3556', bottom: '#23203A', hat: 'hood' };
    case 'elder': return { ...base, style: 'grey', hair: '#C9CDD6', top: '#8A6FB0', bottom: '#4A4468', glasses: true };
    case 'sport': return { ...base, top: pick(['#E4572E', '#2E5AAC'], n), bottom: '#fff', sleeve: false, stripe: undefined };
    default: return { ...base, top: pick(['#5B8DEF', '#F28C6A', '#2C8C6B', '#F5B82E'], n), bottom: '#38415A' };
  }
};
