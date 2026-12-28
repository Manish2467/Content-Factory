// Six looks. Consecutive reels never share one.
export const LOOKS = [
  { name: 'Ink & marigold', bg: ['#10162F', '#1C2756'], accent: '#FFB81C', second: '#5CC8FF', ink: '#FFFFFF', card: '#26336B', on: '#10162F' },
  { name: 'Rhododendron', bg: ['#3A0B22', '#7A1538'], accent: '#FFD9A0', second: '#FF7A93', ink: '#FFF7F2', card: '#8F2148', on: '#3A0B22' },
  { name: 'Terai green', bg: ['#06281F', '#0C4A37'], accent: '#C8F560', second: '#5FE0B7', ink: '#F4FFF8', card: '#125E47', on: '#06281F' },
  { name: 'Paper', bg: ['#F6EFE0', '#EADFC6'], accent: '#D8412F', second: '#1F5FA8', ink: '#1D1A16', card: '#FFFBF1', on: '#FFFFFF' },
  { name: 'Himal morning', bg: ['#DCEBFA', '#B4D2F2'], accent: '#0B3B8C', second: '#E4572E', ink: '#0C1B33', card: '#F7FBFF', on: '#FFFFFF' },
  { name: 'Brick lane', bg: ['#2A1510', '#6B2E1C'], accent: '#7FE3E0', second: '#FFB27A', ink: '#FFF5EC', card: '#843C27', on: '#2A1510' },
];
// What a style of the whole video changes: the colours behind graphs and words. The accent colour stays the one of the business.
const SKINS = {
  zach: { bg: ['#2C74D4', '#7DB8F2'], ink: '#FFFFFF', card: '#1F5CB0', second: '#FFD24A' }, sims: { bg: ['#0D5B73', '#2AA6B4'], ink: '#FFFFFF', card: '#0F7186', second: '#BDF26B' },
  minecraft: { bg: ['#33241A', '#6A4A30'], ink: '#FFFFFF', card: '#56402C', second: '#8FD16A' }, roblox: { bg: ['#1668D2', '#47A6F6'], ink: '#FFFFFF', card: '#0F55B4', second: '#FFD84A' },
  lowpoly: { bg: ['#3C3A60', '#B9806F'], ink: '#FFFFFF', card: '#5A5080', second: '#FFC79A' }, ps2: { bg: ['#141B33', '#4C5B72'], ink: '#FFFFFF', card: '#2A3550', second: '#C9B07A' },
  stick: { bg: ['#FBF6EA', '#F3EAD6'], ink: '#1C1B22', card: '#FFFFFF', second: '#2F6FB5' }, board: { bg: ['#FFFFFF', '#F4F5F7'], ink: '#262A36', card: '#F1F3F7', second: '#1F5FC4' },
  vox: { bg: ['#EFE6D2', '#DFD2B6'], ink: '#26231F', card: '#FBF6EA', second: '#CF4534' }, kurzgesagt: { bg: ['#17144A', '#5A2378'], ink: '#FFFFFF', card: '#332A78', second: '#1CC4A4' },
  papercut: { bg: ['#EFE3CB', '#DCCBA6'], ink: '#33281C', card: '#FBF6EA', second: '#C8553D' }, chalk: { bg: ['#22382F', '#1B2D26'], ink: '#F4F1E6', card: '#33503F', second: '#FFE27A' },
  crayon: { bg: ['#FFFDF6', '#FBF1DC'], ink: '#3A3742', card: '#F3ECDD', second: '#3278CF' }, redpaper: { bg: ['#C9231F', '#97151A'], ink: '#FFF4DC', card: '#A51C1B', second: '#FFD873' },
  shadow: { bg: ['#3A1407', '#1A0905'], ink: '#FFE7BE', card: '#4A2110', second: '#F3B25A' }, pixel: { bg: ['#1D2650', '#101426'], ink: '#FFFFFF', card: '#2C3870', second: '#FFE066' }, clay: { bg: ['#B9724F', '#7A4A34'], ink: '#FFF1DE', card: '#9A5E42', second: '#FFD35A' },
  line: { bg: ['#121116', '#1B1A21'], ink: '#F7F4EC', card: '#26242D', second: '#F7F4EC' },
};
/** The colours of one video. */
export const lookOf = (t) => ({ ...LOOKS[t.look % LOOKS.length], ...t.brand, ...SKINS[t.skin] });
export const FONT = 'Mukta, "Kohinoor Devanagari", sans-serif';
