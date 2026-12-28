// Finds the arms, legs, head and face controls of any 3D character by their names. Every program names them differently
// (mixamorig:LeftArm, Bip01 L UpperArm, upperarm_l, J_Bip_L_UpperArm, upper_arm.L), so the words in the name are read.

const words = (name) => String(name ?? '')
  .replace(/mixamorig\d*/i, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/(\d)([A-Za-z])/g, '$1 $2')
  .split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w.toLowerCase());
const SKIP = /twist|roll|\bik\b|pole|target|\bend\b|nub|helper|ctrl|control|socket|weapon|prop|breast|\bhair\b|cloth|skirt|\bdummy\b|footsteps/;

/** { side: 'L' | 'R' | '', key } for one bone name, or null when it is not one the poses use. */
export function boneOf(name) {
  const list = words(name), side = list.some((w) => w === 'l' || w === 'left') ? 'L' : list.some((w) => w === 'r' || w === 'right') ? 'R' : '';
  const rest = list.filter((w) => !['l', 'r', 'left', 'right', 'c', 'j', 'bip', 'def', 'org', 'cc', 'base', 'bone', 'jnt', 'joint', 'b'].includes(w)), t = rest.join(' '), solid = rest.filter((w) => !/^\d+$/.test(w)).join('');
  if (SKIP.test(t)) return null;
  const finger = /^(?:hand)?(thumb|index|middle|mid|ring|pinky|pinkie|little)(?:finger|proximal|intermediate|distal|metacarpal)?$/.exec(solid);
  if (finger && side) { const f = { mid: 'middle', pinkie: 'pinky', little: 'pinky' }[finger[1]] ?? finger[1]; return { side, key: 'finger', finger: f }; }
  if (/^fingers?$/.test(solid) && side) { const n = /fingers? (\d)/.exec(t)?.[1] ?? '0', f = ['thumb', 'index', 'middle', 'ring', 'pinky'][Number(n[0])]; return f ? { side, key: 'finger', finger: f } : null; } // Bip01 L Finger21
  if (side) {
    if (/^(?:shoulder|clavicle|collar|collarbone)$/.test(solid)) return { side, key: 'clavicle' };
    if (/^(?:upperarm|uparm|arm|armupper)$/.test(solid)) return { side, key: 'arm' };
    if (/^(?:forearm|lowerarm|loarm|elbow|armlower)$/.test(solid)) return { side, key: 'fore' };
    if (/^(?:hand|wrist)$/.test(solid)) return { side, key: 'hand' };
    if (/^(?:thigh|upleg|upperleg|legupper|hip)$/.test(solid)) return { side, key: 'thigh' };
    if (/^(?:calf|shin|lowerleg|leglower|leg|knee)$/.test(solid)) return { side, key: 'shin' };
    if (/^(?:foot|ankle)$/.test(solid)) return { side, key: 'foot' };
    if (/^(?:eye|eyeball)$/.test(solid)) return { side, key: 'eye' };
    return null;
  }
  if (/^(?:hips?|pelvis)$/.test(solid)) return { side, key: 'hips' };
  if (/^(?:spine|chest|upperchest|torso|waist|abdomen|stomach|spineupper|spinelower)$/.test(solid)) return { side, key: 'spine' };
  if (/^(?:neck|necktwist)$/.test(solid)) return { side, key: 'neck' };
  if (/^head$/.test(solid)) return { side, key: 'head' };
  if (/^(?:m?jaw|jawroot|lowerjaw)$/.test(solid)) return { side, key: 'jaw' };
  return null;
}

const NEEDED = [['hips', 'hips'], ['head', 'head'], ['armL', 'left upper arm'], ['armR', 'right upper arm'], ['foreL', 'left forearm'], ['foreR', 'right forearm'], ['handL', 'left hand'], ['handR', 'right hand'], ['thighL', 'left thigh'], ['thighR', 'right thigh'], ['shinL', 'left lower leg'], ['shinR', 'right lower leg'], ['footL', 'left foot'], ['footR', 'right foot']];
/** names: every bone, parents before children. @returns {{ bones, missing }} bones: key -> index, spine and fingers as lists */
export function findBones(names) {
  const b = { spine: [], fingers: { L: {}, R: {} } };
  names.forEach((name, i) => {
    const hit = boneOf(name); if (!hit) return; const { side, key, finger } = hit;
    if (key === 'spine') b.spine.push(i); else if (key === 'finger') (b.fingers[side][finger] ??= []).push(i); else b[key + side] ??= i;
  });
  return { bones: b, missing: NEEDED.filter(([k]) => b[k] === undefined).map(([, say]) => say) };
}

// Face shapes: ARKit, Oculus, Character Creator, VRM and Microsoft Rocketbox names.
const L = '(?:left|l)', R = '(?:right|r)', SHAPES = {
  open: ['jawopen', 'mouthopen', 'vopen', 'visemeaa', 'fclmtha', 'mouthaa', '^aa?$'], round: ['mouthfunnel', 'mouthpucker', 'visemeou?', 'fclmtho', 'vtighto', '^oh?$'],
  smileL: [`mouthsmile${L}`], smileR: [`mouthsmile${R}`], smile: ['mouthsmile', 'fclmth(?:fun|joy)', '^(?:happy|smile|joy)$'], frownL: [`mouthfrown${L}`], frownR: [`mouthfrown${R}`], frown: ['mouthfrown', 'fclmthsorrow', '^(?:sad|frown|sorrow)$'],
  lidL: [`eyeblink${L}`, `blink${L}`, `fcleyeclose${L}`], lidR: [`eyeblink${R}`, `blink${R}`, `fcleyeclose${R}`], lid: ['eyesclosed', 'eyeblink', 'fcleyeclose', '^blink$'], wideL: [`eyewide${L}`], wideR: [`eyewide${R}`], underL: [`eyesquint${L}`], underR: [`eyesquint${R}`],
  innerL: ['browinnerup', `browinnerup${L}`, `browraiseinner${L}`], innerR: [`browinnerup${R}`, `browraiseinner${R}`], outerL: [`browouterup${L}`, `browraiseouter${L}`], outerR: [`browouterup${R}`, `browraiseouter${R}`], downL: [`browdown${L}`, `browdrop${L}`], downR: [`browdown${R}`, `browdrop${R}`],
};
/** names: the face shapes of one mesh. @returns shape -> its name in the file. Both sides win over one for both. */
export function findShapes(names) {
  const flat = names.map((n) => [n, String(n).toLowerCase().replace(/[^a-z]/g, '')]), out = {};
  for (const [k, list] of Object.entries(SHAPES)) for (const p of list) { const r = new RegExp(p.startsWith('^') ? p : `${p}$`), hit = flat.find(([, f]) => r.test(f)); if (hit) { out[k] = hit[0]; break; } }
  for (const k of ['smile', 'frown', 'lid']) if (out[`${k}L`] && out[`${k}R`]) delete out[k];
  return out;
}

/** Which picture file belongs to a material that lost its own. kind: 'color' or 'normal'. */
export function pictureFor(material, files, kind = 'color') {
  const KIND = { color: /colou?r|diffuse|albedo|base|_d\b|_bc\b/i, normal: /normal|_n\b|nrm/i }, not = /normal|spec|rough|metal|gloss|ambient|occlusion|height|wrinkle|_ao\b/i, base = (f) => f.replace(/^.*[\\/]/, '').replace(/\.\w+$/, '');
  const mine = words(material).filter((w) => w.length > 1 || /\d/.test(w)), pool = files.filter((f) => (kind === 'normal' ? KIND.normal.test(base(f)) && !/wrinkle/i.test(f) : !not.test(base(f))));
  const best = pool.map((f) => { const w = words(base(f)); return [mine.filter((x) => w.includes(x)).length * 2 + (KIND[kind].test(base(f)) ? 1 : 0), f]; }).sort((a, b) => b[0] - a[0] || a[1].length - b[1].length)[0];
  return best && best[0] >= 2 ? best[1] : pool.length === 1 && files.length <= 3 ? pool[0] : null;
}
