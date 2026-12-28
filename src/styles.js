// How a video looks, from its first line to its last. Saved on each reel.
export const STYLES = {
  photos: 'Real photos', animation: 'Full animation', '3d': '3D cartoon', mix: 'Both, taking turns',
  zach: 'Zach 3D', minecraft: 'Minecraft', roblox: 'Roblox', lowpoly: 'Low-poly 3D', sims: 'Sims', ps2: 'PS2 game',
  combine: 'Mix of all styles',
  stick: 'Stick figure', vox: 'Vox paper', kurzgesagt: 'Kurzgesagt', board: 'Whiteboard explainer', line: 'White lines',
  papercut: 'Paper theatre', chalk: 'Chalkboard', crayon: 'Crayon', redpaper: 'Red cut paper', shadow: 'Shadow puppets', pixel: 'Pixel game', clay: 'Clay',
};
/** The same list in groups, for choosing. */
export const STYLE_GROUPS = [
  { name: 'Real pictures', styles: ['photos', 'mix'] },
  { name: '3D', styles: ['zach', '3d', 'minecraft', 'roblox', 'lowpoly', 'sims', 'ps2'] },
  { name: 'All together', styles: ['combine'] },
  { name: 'Drawn', styles: ['animation', 'stick', 'board', 'vox', 'kurzgesagt', 'line'] },
  { name: 'Handmade', styles: ['papercut', 'chalk', 'crayon', 'redpaper', 'shadow', 'pixel', 'clay'] },
];
/** Many videos at once take turns with these. */
export const TURNS = ['photos', 'animation', '3d', 'mix'];
/** Every picture is drawn on this computer, flat or in 3D. All of them use the same scenes, so changing between them is instant. */
export const isDrawn = (s) => Object.hasOwn(STYLES, s ?? '') && s !== 'photos' && s !== 'mix';
export const isThree = (s) => STYLE_GROUPS[1].styles.includes(s) || s === 'combine';
/** The look the pictures are drawn in, or null for the usual ones. */
export const skinOf = (s) => (isDrawn(s) && s !== 'animation' && s !== '3d' ? s : null);
export const styleOf = (s) => (Object.hasOwn(STYLES, s ?? '') ? s : 'photos');
