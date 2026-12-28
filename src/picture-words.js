// Words in a script that name something with a ready picture. words | English | picture in the library | what to search for as a photo, when that is not the English word.
// The first word is the Nepali label. Words with more than one common meaning (जून, हार, घन) are left out on purpose.
// A word with ! takes over from an older, looser meaning.
export const PICTURE_WORDS = `
सिंह singha lion lions|Lion|em.lion
चितुवा chituwa leopard leopards|Leopard|em.leopard
च्याङ्ग्रा mountain-goat|Mountain goat|em.goat
भेडो lamb|Sheep|em.ewe
गधा gadha donkey donkeys|Donkey|em.donkey
ऊँट उँट camel camels|Camel|em.camel
जिराफ giraffe giraffes|Giraffe|em.giraffe
जेब्रा zebra zebras|Zebra|em.zebra
मृग हरिण mriga deer|Deer|em.deer
स्याल syal fox foxes jackal|Fox|em.fox
ब्वाँसो bwaso wolf wolves|Wolf|em.wolf
गोरु साँढे ox bull bulls|Ox|em.ox
राजहाँस swan swans|Swan|em.swan
मयुर मयूर mayur peacock peacocks|Peacock|em.peacock
काग कौवा kaag crow crows|Crow|em.blackbird
सुगा suga parrot parrots|Parrot|em.parrot
भँगेरा bhangera sparrow sparrows|Sparrow|em.bird
चील chil eagle eagles|Eagle|em.eagle
लाटोकोसेरो उल्लु ullu owl owls|Owl|em.owl
चमेरो chamero bats|Bat|em.bat
गोही gohi crocodile crocodiles alligator|Crocodile|em.crocodile
कछुवा kachhuwa turtle turtles tortoise|Turtle|em.turtle
भ्यागुतो भ्यागुता bhyaguto frog frogs|Frog|em.frog
छेपारो chheparo lizard lizards|Lizard|em.lizard
गड्यौंला गड्यौला gadyaula earthworm earthworms worms|Worm|em.worm
जुका जुकाहरू|Worms|em.worm
शंखेकीरा snail snails|Snail|em.snail
मौरी माहुरी mauri bee bees honeybee|Bee|em.honeybee
माकुरो makuro spider spiders|Spider|em.spider
बिच्छी bichchhi scorpion scorpions|Scorpion|em.scorpion
उडुस udus bedbug bedbugs|Bedbug|em.beetle
झुसिलकीरा caterpillar|Caterpillar|em.bug
गँगटो gangato crab crabs|Crab|em.crab
ह्वेल whale whales|Whale|em.spouting-whale
डल्फिन dolphin dolphins|Dolphin|em.dolphin
सार्क shark sharks|Shark|em.shark
झिङ्गेमाछा prawn prawns shrimp|Prawn|em.shrimp
अक्टोपस octopus|Octopus|em.octopus
जेलीफिस jellyfish|Jellyfish|em.jellyfish
हिप्पो हिप्पोपोटामस hippo hippopotamus|Hippopotamus|em.hippopotamus
गोरिल्ला gorilla|Gorilla|em.gorilla
कङ्गारु kangaroo|Kangaroo|em.kangaroo
पान्डा panda|Panda|em.panda
पेन्गुइन penguin penguins|Penguin|em.penguin
डाइनोसर dinosaur dinosaurs|Dinosaur|em.sauropod
ड्रागन dragon|Dragon|em.dragon
लोखर्के squirrel|Squirrel|em.chipmunk
दुम्सी porcupine hedgehog|Porcupine|em.hedgehog
भाले bhale rooster|Rooster|em.rooster
चल्ला challa chicks|Chick|em.baby-chick
चराकोगुँड nest|Bird nest|em.empty-nest
प्वाँख feather feathers|Feather|em.feather
माकुराजालो cobweb|Spider web|em.spider-web
आरु aaru peach peaches|Peach|em.peach
चेरी cherry cherries|Cherries|em.cherries
तरुल सखरखण्ड yam|Sweet potato|em.roasted-sweet-potato
भेडेखुर्सानी capsicum|Bell pepper|em.bell-pepper
केराउ मटरकोसा peas|Peas|em.pea-pod
सिमी राजमा beans rajma|Beans|em.beans
सलाद salad|Salad|em.green-salad
पपकर्न popcorn|Popcorn|em.popcorn
मःमः म:म: मम मोमो momo momos dumpling dumplings|Momo|em.dumpling
चाउमिन spaghetti pasta|Spaghetti|em.spaghetti
स्यान्डविच sandwich|Sandwich|em.sandwich
डोनट donut doughnut|Doughnut|em.doughnut
चकलेटबार chocolates|Chocolate|em.chocolate-bar
ललिपप lollipop|Lollipop|em.lollipop
मिठाई mithai candy sweets|Sweets|em.candy
वाइन wine|Wine|em.wine-glass
चपस्टिक chopsticks|Chopsticks|em.chopsticks
हेलिकप्टर हेलिकोप्टर helicopter helicopters|Helicopter|em.helicopter
रकेट rocket rockets|Rocket|em.rocket
पानीजहाज ship ships|Ship|em.ship
दमकल damkal firetruck|Fire engine|em.fire-engine
डोजर जेसीबी एक्साभेटर dozer excavator jcb bulldozer|Excavator|md.excavator
टिपर tipper|Tipper truck|md.dump-truck
केबलकार मनकामना cablecar ropeway|Cable car|em.aerial-tramway
मेट्रो metro subway|Metro train|em.metro
प्यारासुट parachute|Parachute|em.parachute
प्याराग्लाइडिङ paragliding|Paragliding|md.paragliding
पाङ्ग्रा pangra wheel wheels|Wheel|em.wheel
टाई necktie|Tie|em.necktie
मुकुट mukut crown|Crown|em.crown
गाउन gown dress|Dress|em.dress
लिपस्टिक lipstick|Lipstick|em.lipstick
नेलपोलिस|Nail polish|em.nail-polish
पर्स purse|Purse|em.purse
सुटकेस suitcase luggage baggage|Suitcase|em.luggage
लुडो ludo dice|Dice|em.game-die
तास taas|Playing cards|it.cards
चेस बुद्धिचाल chess|Chess|em.chess-pawn
ब्याडमिन्टन badminton|Badminton|em.badminton
बास्केटबल basketball|Basketball|em.basketball
टेनिस tennis|Tennis|em.tennis
टेबलटेनिस pingpong|Table tennis|em.ping-pong
कराते तेक्वान्दो karate taekwondo|Karate|em.martial-arts-uniform
बक्सिङ boxing|Boxing|em.boxing-glove
बेसबल baseball|Baseball|em.baseball
हकी hockey|Hockey|em.field-hockey
स्केटबोर्ड skateboard|Skateboard|em.skateboard
पौडी swimming swim|Swimming|it.swimming
डम्बेल dumbbell dumbbells|Dumbbell|it.dumbbell
पियानो हार्मोनियम piano harmonium|Piano|em.musical-keyboard
ट्रम्पेट trumpet|Trumpet|em.trumpet
ट्रफी trophy|Trophy|em.trophy
पदक मेडल medal medals|Medal|em.sports-medal
ज्वालामुखी jwalamukhi volcano volcanoes|Volcano|em.volcano
इन्द्रेणी indreni rainbow|Rainbow|em.rainbow
चट्याङ chatyang lightning thunder|Lightning|em.cloud-with-lightning
हुरी huri tornado|Storm|em.tornado
बादल badal cloud clouds|Cloud|em.cloud
कुहिरो हुस्सु kuhiro fog foggy|Fog|em.fog
चन्द्रमा chandrama moon|Moon|em.full-moon
पृथ्वी prithvi earth|Earth|em.globe-showing-asia-australia
ग्रह planet planets|Planet|em.ringed-planet
अन्तरिक्ष antariksha space galaxy|Space|em.milky-way
उपग्रह स्याटेलाइट satellite|Satellite|em.satellite
अन्तरिक्षयात्री astronaut astronauts|Astronaut|em.astronaut
मरुभूमि desert|Desert|em.desert
टापु island|Island|em.desert-island
सुनामी tsunami|Tsunami|em.water-wave
भूकम्प bhukampa earthquake earthquakes|Earthquake|em.derelict-house
!पहिरो pahiro !landslide !landslides|Landslide|md.landslide
हिमपात snowfall snowflake|Snow|em.snowflake
मस्जिद masjid mosque|Mosque|em.mosque
चर्च church|Church|em.church
गुलाफ gulaf rose roses|Rose|em.rose
सूर्यमुखी sunflower|Sunflower|em.sunflower
कमलको lotus|Lotus|em.lotus
सिउँडी cactus|Cactus|em.cactus
बिरुवा biruwa sapling seedling|Seedling|em.seedling
कैंची कैँची kainchi scissors|Scissors|em.scissors
चक्कु chakku knife knives|Knife|em.kitchen-knife
बन्चरो banchharo axe|Axe|em.axe
हथौडी hathaudi hammer|Hammer|em.hammer
करौती karauti|Saw|em.carpentry-saw
पेचकस screwdriver|Screwdriver|em.screwdriver
भर्याङ bharyang ladder|Ladder|em.ladder
तराजु taraju|Balance scale|em.balance-scale
चुम्बक chumbak magnet|Magnet|em.magnet
कम्पास compass|Compass|em.compass
दूरबिन दुरबिन telescope|Telescope|em.telescope
माइक्रोस्कोप microscope|Microscope|em.microscope
माइक माइक्रोफोन microphone|Microphone|em.microphone
सिसाकलम पेन्सिल pencil pencils|Pencil|em.pencil
कलम डटपेन kalam pen pens|Pen|em.pen
कापी kapi notebook notebooks|Notebook|em.notebook
इरेजर eraser|Eraser|it.eraser
ग्लोब globe|Globe|em.globe-showing-asia-australia
क्याल्कुलेटर calculator|Calculator|it.calculator
चिठी chithi envelope|Letter|em.envelope
पार्सल parcel|Parcel|em.package
उपहार गिफ्ट gift gifts|Gift|em.wrapped-gift
घण्टी ghanti bell bells|Bell|em.bell
ताला tala padlock|Lock|em.locked
साँचो sancho keys|Key|em.key
सिक्का coin coins|Coin|em.coin
आलार्म alarm|Alarm clock|em.alarm-clock
क्यालेन्डर पात्रो calendar|Calendar|em.calendar
हेडफोन headphones headphone earphone earphones|Headphones|em.headphone
प्रिन्टर printer|Printer|em.printer
किबोर्ड keyboard|Keyboard|em.keyboard
तरबार tarbar sword swords|Sword|em.crossed-swords
धनुष dhanush|Bow and arrow|md.bow-arrow
बम bomb bombs|Bomb|em.bomb
हतकडी hatkadi handcuffs handcuff|Handcuffs|md.handcuffs
न्यायाधीश judge|Judge|em.judge
पाइलट pilot pilots|Pilot|em.pilot
कलाकार artist|Artist|em.artist
वैज्ञानिक scientist scientists|Scientist|em.scientist
जासुस detective|Detective|em.detective
राजा king|King|em.person-with-crown
राजकुमारी princess|Princess|em.princess
भूत bhut ghost ghosts|Ghost|em.ghost
!रोबोट !robot !robots|Robot|em.robot
एलियन alien aliens|Alien|em.alien
भोट ballot|Voting|em.ballot-box-with-ballot
मुटु mutu|Heart|em.anatomical-heart
फोक्सो phokso lung lungs|Lungs|em.lungs
जिब्रो jibro tongue|Tongue|em.tongue
ओठ lips|Lips|em.mouth
एक्सरे xray|X-ray|em.x-ray
डीएनए dna|DNA|em.dna
चक्की ट्याब्लेट pill pills capsule|Pills|em.pill
ब्यान्डेज पट्टी bandage bandages|Bandage|em.adhesive-bandage
थर्मोमिटर थर्मामिटर thermometer|Thermometer|em.thermometer
स्टेथोस्कोप stethoscope|Stethoscope|em.stethoscope
बैसाखी crutch crutches|Crutches|em.crutch
ह्विलचियर wheelchair|Wheelchair|em.manual-wheelchair
सुरुङ surung tunnel tunnels|Tunnel|it.building-tunnel
झरना jharana waterfall|Waterfall|md.waterfall
पोल्ट्री barn|Barn|md.barn
डिसवासर dishwasher|Dishwasher|md.dishwasher
सोलारप्यानल|Solar panel|md.solar-panel-large
हावाचक्की windmill|Wind turbine|md.wind-turbine
बङ्गुर बंगुर|Pig|em.pig
क्रेन|Crane|it.crane
किला कीला|Nail|md.nail
खाम kham|Envelope|it.mail
बक्स बाकस|Box|it.box
बन्दुक पेस्तोल banduk gun guns pistol|Gun|md.pistol
सिपाही sipahi guards|Guard|em.guard
साइकलिस्ट cyclist|Cyclist|em.person-biking
जनावर पशु चौपाया janawar pashu animal animals|Animal|em.paw-prints|dog cat pet;farm animals
घरपालुवा pet pets|Pet|em.dog-face|dog cat pet;pet dog
दुर्घटना durghatana accident accidents|Accident|em.collision|ambulance;ambulance hospital
रिँगटा रिंगटा ringata dizzy dizziness|Dizziness|em.face-with-spiral-eyes|headache person;person back pain
वाकवाकी wakwaki nausea|Nausea|em.nauseated-face|stomach pain person;headache person
भेन्टिलेसन ventilation|Ventilation|md.window-open|open window room;window curtain room
डिटेक्टर detector detectors|Detector|md.smoke-detector|smoke detector
जोखिम खतरा jokhim khatara risk risks danger|Danger|em.warning|danger sign;warning sign
ताजाहावा freshair|Fresh air|em.leaf-fluttering-in-wind|wind trees;people jogging park
थाइराइड थाइरोइड thyroid|Thyroid|em.stethoscope|doctor talking patient;blood test tube
केयरगिभर caregiver caregivers carer|Caregiver|em.health-worker|elderly woman wheelchair;nurse helping patient;nurse patient hospital
मेडिकल medical|Medical check|em.stethoscope|doctor talking patient;nurse patient hospital
संस्था sanstha organization organisation|Organization|em.office-building|office building
भ्याकेन्सी vacancy vacancies|Job vacancy|em.briefcase|job interview;people working office
`;
