// Other names for things that already have a picture, so any of them finds it. One per line: name in the library: words
const NAMES = `
corn: maize makai popcorn
lentils: lentils beans dal daal pulses peas kidney beans
greens: spinach cabbage lettuce leafy vegetables saag cauliflower broccoli
vegetables: veggies sabji cauliflower capsicum
fruits: fruit basket
yogurt: curd dahi lassi
butter: ghee nauni
bread: loaf toast
roti: chapati flatbread naan phulka flour
rice: bhat cooked rice
sugar: jaggery sakkhar chaku
noodles: chowmein pasta spaghetti ramen thukpa
burger: french fries fast food chips
sweets: mithai laddu dessert jeri
juice: cold drink soft drink soda cola lassi
almond: nuts dry fruits cashew
alcohol: wine beer whisky raksi drink bottle
chicken: hen rooster cock poultry chick
bird: sparrow pigeon crow dove
nose: smell nostril
hair: hairstyle wig
hand: palm fingers
foot: leg legs feet toes
germ: bacteria germs microbe virus infection
smoking: cigarette ashtray tobacco
flower: lotus sunflower rose marigold rhododendron
river: lake stream waterfall
fire: flames burning
wind: windy breeze
moon: night stars
sunshine: sunny sunlight sun
shoes: high heels sneakers footwear shoe
bag: handbag shoulder bag school bag
lamp: light bulb tube light led bulb electricity bijuli
diya: diyo oil lamp tihar deepawali lamp
drum: drums percussion
umbrella: rain umbrella
soap: hand wash
buddha: stupa buddha monastery boudha swayambhu prayer flags monk
temple: mandir pagoda shrine
government: parliament singha durbar ballot
otp: password pin code
lock: padlock security
hills: hut village house
farm: field soil farmer planting
it.bulb: light bulb tube light
it.clock: wall clock
it.alarm: alarm clock
it.photo: photo frame picture frame
it.paint: paint roller
it.device-sd-card: memory card sd card
it.usb: pen drive flash drive
it.database: hard disk storage
it.device-gamepad: game controller joystick
it.device-watch: smart watch wrist watch
it.device-sim: sim card
it.backpack: school bag
it.paperclip: paper clip
it.chalkboard: chalk blackboard
it.test-pipe: test tube
it.lens-convex: magnifying glass
it.search: magnifying glass
it.scale-outline: weighing scale
it.scale: justice scales balance
it.emergency-bed: hospital bed stretcher
it.cards: playing cards
it.jump-rope: skipping rope
it.air-balloon: hot air balloon
it.gas-station: petrol pump fuel
it.track: railway track rail line
it.road-sign: warning sign
it.traffic-lights: traffic signal
it.qrcode: qr code
it.label: price tag
it.tag: price tag
it.trash: recycle bin garbage bin
it.pig-money: piggy bank saving
it.bell: doorbell
it.school-bell: bell doorbell ghanti
it.firetruck: fire engine
it.ping-pong: table tennis
it.ladder: scaffolding
it.cane: walking stick
it.fish-hook: fishing rod fishing
it.confetti: firecracker party popper firework
it.christmas-ball: decoration
it.cash-banknote: note money
it.credit-card: atm card
it.lifebuoy: life jacket
it.pumpkin-scary: pumpkin lantern
it.chess: chess board
it.crane: construction crane
it.fountain: water fountain
it.world: earth globe
it.wood: plywood log timber
it.device-landline-phone: telephone
it.coffee: coffee maker
it.tools-kitchen: cutlery spoon fork
it.tool: wrench spanner
it.microphone: mic
it.device-speaker: loudspeaker sound box
it.razor-electric: trimmer shaver
it.package: carton parcel packet
it.shopping-bag: plastic bag carry bag
it.building-store: shop store
it.chef-hat: apron cook
it.deaf: hearing aid
it.eyeglass: spectacles contact lens
it.car-garage: garage
it.plunger: toilet plunger sewage drain
it.grill: barbecue bbq
it.rubber-stamp: stamp seal
md.induction: induction stove induction cooker
md.iron-board: ironing board
md.fishbowl: fish tank aquarium
md.fan: exhaust fan
md.barn: cowshed goth
md.radiator: room heater
md.fire-truck: fire station
em.fire-engine: fire station
md.police-station: thana chowki
md.wizard-hat: witch wizard magician
em.window: glass pane window glass
em.nose: smell
em.mouth: lips lip
em.flexed-biceps: skin arm
it.whisk: egg beater hand blender
em.canned-food: tin can
em.soccer-ball: football
em.identification-card: id card citizenship license
em.purse: wallet
em.ox: yak bull
em.bison: yak
toaster: waffle maker sandwich maker
chimney: chimney hood
wateringcan: garden hose
handpump: pressure washer
farm: mud
`;
export const ALSO = {};
for (const row of NAMES.trim().split('\n')) { const i = row.indexOf(':'); ALSO[row.slice(0, i)] = row.slice(i + 1).trim(); }
/** Icons the filter in library.js would leave out, with the name to show. */
export const KEEP = { eraser: 'Eraser', highlight: 'Highlighter' };
