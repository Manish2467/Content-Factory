// How the words of a video look on the screen. Saved on each video; "own" is the way its style writes them.
export const CAPTION_LOOKS = {
  own: "The style's own", punch: 'Punch', karaoke: 'Karaoke', news: 'Newsroom', chip: 'Chip', glass: 'Glass',
  card: 'Card', sticker: 'Stickers', block: 'Blocks', bounce: 'Bounce', big: 'Big word', pile: 'Word pile',
};
export const captionLook = (x) => (x !== 'own' && Object.hasOwn(CAPTION_LOOKS, x ?? '') ? x : null);
/** A choice from outside: undefined when it is the style's own, and an error for a look that does not exist. */
export function readLook(x) {
  if (x === undefined || x === null || x === '' || x === 'own') return undefined;
  if (!captionLook(x)) throw new Error('Choose how the words look from the list');
  return x;
}
/** In this style the words are the picture, so they stay as they are. */
export const KEEPS_WORDS = ['line'];
