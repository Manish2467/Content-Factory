// A small Nepali to English picture dictionary: things people name in a script, as they are written or said.
// words | Nepali label | English | weight | photo search | drawing in render/ (empty: a real picture is used)
// It works without internet. Words that are not here are looked up on Wikipedia, or explained once by the owner.
export const WORDS = `
अदुवा सुठो aduwa adhuwa ginger|अदुवा|Ginger|3|ginger root;fresh ginger|ginger
लसुन lasun garlic|लसुन|Garlic|3|garlic bulb;garlic cloves|garlic
बेसार हलेदो besar turmeric|बेसार|Turmeric|3|turmeric powder;turmeric root|turmeric
प्याज pyaj onion onions|प्याज|Onion|3|red onions|onion
गोलभेडा टमाटर golbheda tomato tomatoes|गोलभेडा|Tomato|3|fresh tomatoes|tomato
आलु aalu potato potatoes|आलु|Potato|3|potatoes|potato
खुर्सानी khursani chilli chili chillies|खुर्सानी|Chilli|3|red chilli peppers|chilli
कागती निबुवा kagati lemon lemons lime|कागती|Lemon|3|fresh lemons|lemon
सुन्तला suntala orange oranges|सुन्तला|Orange|3|orange fruit;mandarin oranges|orange
स्याउ syau apples|स्याउ|Apples|3|red apples fruit|apple
केरा kera banana bananas|केरा|Banana|3|bananas|banana
आँप aap mango mangoes|आँप|Mango|3|mango fruit|mango
अंगुर अङ्गुर grape grapes|अंगुर|Grapes|3|grapes fruit|grapes
मेवा papaya|मेवा|Papaya|3|papaya fruit|papaya
अनार pomegranate|अनार|Pomegranate|3|pomegranate fruit|pomegranate
तरबुजा खरबुजा watermelon|तरबुजा|Watermelon|3|watermelon slices|watermelon
फलफूल phalphul fruit fruits|फलफूल|Fruit|3|fresh fruit market;fruit basket|fruits
भुइँकटहर भुइँकटर pineapple|भुइँकटहर|Pineapple|3|pineapple fruit|em.pineapple
लिची litchi lychee|लिची|Lychee|3|lychee fruit|lychee
नास्पाती pear pears|नास्पाती|Pear|3|pears fruit|em.pear
अम्बा guava|अम्बा|Guava|3|guava fruit|guava
नरिवल coconut|नरिवल|Coconut|3|coconut|em.coconut
किवी kiwi|किवी|Kiwifruit|3|kiwi fruit|em.kiwi-fruit
स्ट्रबेरी strawberry strawberries|स्ट्रबेरी|Strawberry|3|strawberries|em.strawberry
एभोकाडो avocado|एभोकाडो|Avocado|3|avocado fruit|em.avocado
खजुर छोकडा|छोकडा|Date fruit|3|dates fruit|dates
किसमिस raisin raisins|किसमिस|Raisins|3|raisins|raisins
गाजर gajar carrot carrots|गाजर|Carrot|3|carrots|carrot
साग पालुङ्गो पालुंगो रायो spinach|साग|Spinach|3|spinach leaves;green leafy vegetables|greens
तरकारी सागसब्जी सब्जी tarkari vegetable vegetables|तरकारी|Vegetables|3|fresh vegetables market|vegetables
काउली cauliflower|काउली|Cauliflower|3|cauliflower|cauliflower
बन्दा बन्दाकोभी cabbage|बन्दाकोभी|Cabbage|3|cabbage|cabbage
काँक्रो cucumber cucumbers|काँक्रो|Cucumber|3|cucumbers|em.cucumber
मुला radish|मुला|Radish|3|white radish|radish
भन्टा eggplant brinjal|भन्टा|Eggplant|3|eggplant|em.eggplant
करेला करेलो|करेला|Bitter melon|3|bitter melon|bittermelon
फर्सी pumpkin|फर्सी|Pumpkin|3|pumpkin|pumpkinveg
लौका gourd|लौका|Bottle gourd|3|bottle gourd|bottlegourd
भिन्डी रामतोरिया okra|भिन्डी|Okra|3|okra|okra
चुकन्दर beetroot|चुकन्दर|Beetroot|3|beetroot|beetroot
ब्रोकाउली broccoli|ब्रोकाउली|Broccoli|3|broccoli|em.broccoli
मकै makai corn maize|मकै|Maize|3|corn cobs|corn
च्याउ chyau mushroom mushrooms|च्याउ|Mushroom|3|mushrooms|mushroom
धनियाँ coriander|धनियाँ|Coriander|3|coriander leaves|greens
पुदिना mint|पुदिना|Mint|3|mint leaves|greens
तुलसी tulsi basil|तुलसी|Holy basil|3|holy basil plant|plant
जडीबुटी herb herbs|जडीबुटी|Medicinal herbs|3|medicinal herbs;herbs|plant
जिरा cumin|जिरा|Cumin|3|cumin seeds|cumin
ज्वानो ajwain|ज्वानो|Ajwain|3|ajwain seeds|ajwain
मेथी fenugreek|मेथी|Fenugreek|3|fenugreek seeds|fenugreek
सुकुमेल cardamom|सुकुमेल|Cardamom|3|cardamom pods|cardamom
ल्वाङ clove cloves|ल्वाङ|Clove|3|cloves spice|clove
दालचिनी cinnamon|दालचिनी|Cinnamon|3|cinnamon sticks|cinnamon
मरिच|मरिच|Black pepper|3|black pepper|blackpepper
मसला spice spices|मसला|Spices|3|spices market|turmeric
तोरी सर्स्यु mustard|तोरी|Mustard plant|3|mustard field|mustard
तिल sesame|तिल|Sesame|3|sesame seeds|sesame
आलस flaxseed|आलस|Flax|3|flax seeds|flax
बदाम almond almonds|बदाम|Almonds|3|almonds|almond
ओखर okhar walnut walnuts|ओखर|Walnuts|3|walnuts|walnut
काजु cashew cashews|काजु|Cashew|3|cashew nuts|cashew
पेस्ता pistachio pistachios|पेस्ता|Pistachio|3|pistachio nuts|pistachio
मुङ्गफली मुंगफली peanut peanuts groundnut|मुङ्गफली|Peanuts|3|peanuts|peanut
nuts|बदाम|Nuts|3|mixed nuts|walnut
मह honey|मह|Honey|3|honey jar|honey
सुप soup|सुप|Soup|3|hot soup bowl|soup
जाउलो खिचडी porridge|जाउलो|Porridge|3|khichdi bowl;porridge bowl|soup
दाल गेडागुडी lentil lentils beans pulses|दाल|Lentils|3|lentil soup dal;lentils|lentils
चना chickpea chickpeas|चना|Chickpeas|3|chickpeas|lentils
सोयाबिन भटमास soybean soybeans|भटमास|Soybean|3|soybeans|soybean
भात चामल bhat rice|भात|Rice|3|cooked rice bowl;rice|rice
धान paddy|धान|Paddy|3|paddy field Nepal;rice field|farm
कोदो millet|कोदो|Finger millet|3|finger millet|millet
गहुँ wheat|गहुँ|Wheat|3|wheat field|farm
जौ ओट्स oats oatmeal barley|ओट्स|Oatmeal|3|oatmeal bowl|soup
पिठो मैदा flour|पिठो|Flour|3|flour|flour
रोटी चपाती roti chapati|रोटी|Roti|3|roti chapati|roti
पाउरोटी bread|पाउरोटी|Bread|3|bread loaf|bread
चिउरा|चिउरा|Flattened rice|3|flattened rice|rice
अण्डा अन्डा anda egg eggs|अण्डा|Eggs|3|eggs|egg
माछा machha fish|माछा|Fish|3|fish market;fresh fish|fish
मासु masu meat|मासु|Meat|3|meat dish;cooked meat|meat
milk|दूध|Milk|3|glass of milk;milk bottle|milk
दही dahi yogurt yoghurt curd|दही|Yogurt|3|yogurt bowl|yogurt
मोही buttermilk|मोही|Buttermilk|3|buttermilk glass|milk
घ्यू घिउ नौनी ghee butter|घ्यू|Butter|3|butter;ghee|butter
पनीर चिज cheese paneer|पनीर|Cheese|3|cheese|butter
नुन nun salt|नुन|Salt|3|salt shaker;salt|salt
चिनी गुलियो sugar|चिनी|Sugar|3|sugar cubes;sugar|sugar
सखर गुड चाकु jaggery|सखर|Jaggery|3|jaggery|jaggery
तेल चिल्लो oil|तेल|Cooking oil|2|cooking oil bottle|oil
केक cake cakes|केक|Cake|3|birthday cake|cake
मिठाई लड्डु जेरी sweets candy|मिठाई|Sweets|3|indian sweets laddu|sweets
चकलेट chocolate|चकलेट|Chocolate|3|chocolate bar|em.chocolate-bar
बिस्कुट biscuit biscuits cookie cookies|बिस्कुट|Biscuits|3|biscuits|em.cookie
आइसक्रिम icecream|आइसक्रिम|Ice cream|3|ice cream|icecream
जुस शर्बत juice|जुस|Juice|3|orange juice glass|juice
कोल्डड्रिंक कोक soda|कोल्डड्रिंक|Soft drink|3|soft drink glass|juice
मोमो momo momos|मोमो|Momo|3|momo dumplings|momo
चाउचाउ चाउमिन noodle noodles|चाउचाउ|Noodles|3|noodles bowl|noodles
पिज्जा pizza|पिज्जा|Pizza|3|pizza|em.pizza
जंकफुड फास्टफुड बर्गर burger junkfood|फास्टफुड|Fast food|3|burger fries|burger
अचार pickle|अचार|Pickle|3|indian pickle|pickle
खानेकुरा भोजन खाजा नास्ता पोषिला पोषिलो पौष्टिक पोषण nutrition nutritious snack breakfast lunch dinner diet|खानेकुरा|Healthy food|2|healthy food plate;dal bhat Nepal|food
प्रोटिन protein|प्रोटिन|Protein|3|eggs beans protein food|egg
भिटामिन vitamin vitamins|भिटामिन|Vitamins|3|fruits vegetables vitamins|fruits
क्याल्सियम calcium|क्याल्सियम|Calcium|3|milk cheese|milk
रक्सी मदिरा बियर जाँड alcohol beer wine|रक्सी|Alcohol|3|alcohol bottles|alcohol
चुरोट धुम्रपान सुर्ती तमाखु cigarette cigarettes smoking tobacco|चुरोट|Smoking|3|cigarette;no smoking sign|smoking
मुटु हृदय mutu heart|मुटु|Heart|3|human heart model;heart health|heart
दिमाग मस्तिष्क brain|दिमाग|Brain|3|human brain model|brain
फोक्सो lung lungs|फोक्सो|Lungs|3|lungs model;chest x-ray|lungs
पेट आमाशय पाचन stomach digestion belly|पेट|Stomach|3|stomach ache person;stomach anatomy|stomach
मिर्गौला मृगौला kidney kidneys|मिर्गौला|Kidneys|3|kidney model|kidney
कलेजो liver|कलेजो|Liver|3|liver model|liver
हड्डी हाड जोर्नी bone bones joint joints|हड्डी|Bones|3|human skeleton bones|bone
दाँत दन्त tooth teeth dental|दाँत|Teeth|3|teeth smile;dentist|tooth
आँखा दृष्टि eye eyes vision|आँखा|Eyes|3|human eye close|eye
कान ear ears hearing|कान|Ears|3|human ear|ear
नाक nose|नाक|Nose|3|human nose|nose
रगत रक्त blood|रगत|Blood|3|blood test tube;blood donation|blood
रक्तचाप ब्लडप्रेसर|रक्तचाप|Blood pressure|3|blood pressure monitor|heart
रक्तअल्पता एनिमिया anemia anaemia|रक्तअल्पता|Anemia|3|blood test tube|blood
कोलेस्ट्रोल cholesterol|कोलेस्ट्रोल|Cholesterol|3|heart health|heart
मधुमेह चिनीरोग डायबिटिज सुगर diabetes|मधुमेह|Diabetes|3|blood glucose meter|sugar
हात हातहरू औँला औंला बुढीऔँला बुढीऔंला hand hands finger fingers|हात|Hands|2|human hands|hand
खुट्टा गोडा leg legs foot feet knee|खुट्टा|Legs|3|walking feet legs|foot
कपाल केश hair|कपाल|Hair|3|long hair woman|hair
छाला त्वचा skin|छाला|Skin|3|skin care face|soap
अनुहार मुहार face|अनुहार|Face|2|smiling face Nepal|talk
टाउको head|टाउको|Head|2|person head portrait|hair
headache headaches migraine माइग्रेन|टाउको दुखाइ|Headache|3|headache person|headache
दुखाइ दुखाई दुख्ने पीडा pain ache|दुखाइ|Pain|2|person back pain;headache person|headache
तनाव चिन्ता डिप्रेसन stress anxiety depression|तनाव|Stress|2|stressed person|headache
रुघा रुघाखोकी खोकी हाच्छ्युँ cough coughing flu|रुघाखोकी|Cold and cough|3|person coughing;person blowing nose|cough
श्वास सास श्वासप्रश्वास दम breath breathing asthma|श्वास|Breathing|2|person breathing fresh air|lungs
निमोनिया pneumonia|निमोनिया|Pneumonia|3|chest x-ray;child doctor stethoscope|lungs
झाडापखाला पखाला वान्ता diarrhea vomiting|झाडापखाला|Diarrhea|3|oral rehydration solution|stomach
क्यान्सर cancer|क्यान्सर|Cancer|3|cancer ribbon;cancer patient hospital|hospital
भाइरस जीवाणु ब्याक्टेरिया किटाणु कीटाणु कोरोना virus viruses bacteria germ germs corona|भाइरस|Germs|3|virus microscope;bacteria microscope|germ
खोप भ्याक्सिन सुई इन्जेक्सन vaccine vaccines vaccination injection|खोप|Vaccine|3|vaccine injection;vaccination child|vaccine
उपचार treatment therapy|उपचार|Treatment|2|doctor treating patient|medicinebox
उपाय उपायहरू घरेलु remedy remedies|घरेलु उपाय|Home remedy|1|herbal tea ginger honey;medicinal herbs|plant
तौल मोटोपन मोटो weight obesity|तौल|Body weight|3|weighing scale feet|weight
थकान थकाइ थाक्ने थाक्नु थाकेको कमजोरी कमजोर अल्छी tired tiredness fatigue weakness lazy|थकान|Tiredness|3|tired person;exhausted man|tired
ऊर्जा ऊर्जावान् शक्ति तागत energy energetic strength|ऊर्जा|Energy|2|person running sunrise|exercise
व्यायाम कसरत जिम एक्सरसाइज exercise exercises gym workout fitness शारीरिक|व्यायाम|Exercise|3|people exercising park;gym workout|exercise
योग मेडिटेसन yoga meditation|योग|Yoga|3|yoga pose|yoga
दौड दौड्ने दौडिने running jogging|दौड|Running|3|person running|exercise
हिँड्ने हिँड्नु हिँडडुल walk walking|हिँडडुल|Walking|2|people walking park|travel
शरीर शरीरलाई body|शरीर|Body|1|healthy person exercising|exercise
स्वस्थ तन्दुरुस्त निरोगी healthy|स्वस्थ|Healthy|1|healthy person exercising;healthy food plate|exercise
गर्भवती गर्भ सुत्केरी pregnant pregnancy|गर्भवती|Pregnancy|3|pregnant woman|mother
चश्मा glasses spectacles|चश्मा|Glasses|3|eyeglasses|eye
घाम सूर्य सुर्य सूर्यको sun sunlight sunshine|घाम|Sunshine|3|sunshine sky;sun rays|sunshine
बिहान बिहानी morning sunrise|बिहान|Morning|1|sunrise Nepal;morning sun|sunshine
गर्मी summer heat|गर्मी|Hot weather|2|hot sun summer|sunshine
चन्द्रमा moon|चन्द्रमा|Moon|3|full moon|moon
रात राति night|रात|Night|1|night sky stars;night city|moon
तारा ताराहरू stars|तारा|Stars|2|starry sky|moon
आकाश sky|आकाश|Sky|2|blue sky clouds|plane
आगो आगलागी fire flame|आगो|Fire|3|fire flames;campfire|fire
धुवाँ smoke|धुवाँ|Smoke|3|smoke|fire
हावा हावाहुरी आँधी wind storm|हावा|Wind|2|wind trees|wind
प्रदूषण धुलो pollution dust|प्रदूषण|Pollution|3|air pollution city smog|road
नदी खोला river rivers|नदी|River|3|river Nepal|river
ताल पोखरी lake lakes|ताल|Lake|3|Phewa lake Pokhara|river
झरना waterfall|झरना|Waterfall|3|waterfall|md.waterfall
समुद्र सागर sea ocean beach|समुद्र|Sea|3|ocean beach|river
बाढी पहिरो flood floods landslide|बाढी|Flood|3|flood Nepal;landslide Nepal|rain
भूकम्प भुइँचालो earthquake|भूकम्प|Earthquake|3|Nepal earthquake 2015|em.derelict-house
फूल पुष्प flower flowers|फूल|Flowers|3|marigold flowers Nepal;flowers|flower
गुलाब rose roses|गुलाब|Rose|3|red rose|em.rose
लालीगुराँस गुराँस rhododendron|लालीगुराँस|Rhododendron|3|rhododendron flowers Nepal|flower
बिरुवा वनस्पति पात पातहरू plant plants leaf leaves|बिरुवा|Plants|2|green plant leaves|plant
माटो soil|माटो|Soil|3|soil hands farming|farm
वातावरण प्रकृति environment nature|वातावरण|Nature|2|green forest nature|forest
कुकुर kukur dog dogs|कुकुर|Dog|3|dog|dog
बिरालो बिरालो cat cats|बिरालो|Cat|3|cat|cat
गाई cow cows|गाई|Cow|3|cow Nepal|cow
भैंसी भैँसी राँगो buffalo|भैंसी|Buffalo|3|water buffalo|buffalo
बाख्रा खसी बोका goat goats|बाख्रा|Goat|3|goats Nepal|goat
भेडा sheep|भेडा|Sheep|3|sheep flock|em.ewe
कुखुरा चिकेन chicken hen poultry|कुखुरा|Chicken|3|chicken hen|chicken
हाँस duck ducks|हाँस|Duck|3|ducks|em.duck
सुँगुर बंगुर pig pigs|सुँगुर|Pig|3|pig farm|em.pig
बाघ tiger tigers|बाघ|Tiger|3|bengal tiger|tiger
सिंह lion lions|सिंह|Lion|3|lion|em.lion
भालु|भालु|Bear|3|himalayan bear|em.bear
हात्ती elephant elephants|हात्ती|Elephant|3|elephant Chitwan|elephant
गैंडा गैँडा rhino rhinoceros|गैंडा|Rhinoceros|3|one-horned rhinoceros Chitwan|em.rhinoceros
बाँदर monkey monkeys|बाँदर|Monkey|3|monkey Swayambhunath|em.monkey
घोडा खच्चर horse horses|घोडा|Horse|3|horse|horse
याक चौंरी चौँरी yak|याक|Yak|3|yak Nepal|buffalo
खरायो rabbit|खरायो|Rabbit|3|rabbit|em.rabbit
मुसा rat rats|मुसा|Mouse|3|house mouse animal|em.mouse
सर्प snake snakes|सर्प|Snake|3|snake|snake
चरा पन्छी bird birds|चरा|Bird|3|birds|bird
परेवा pigeon pigeons|परेवा|Pigeon|3|pigeons Kathmandu|bird
डाँफे danphe|डाँफे|Himalayan monal|3|himalayan monal|danphe
लामखुट्टे mosquito mosquitoes|लामखुट्टे|Mosquito|3|mosquito|mosquito
डेंगु डेङ्गु मलेरिया dengue malaria|डेंगु|Dengue|3|mosquito aedes|mosquito
माहुरी bee bees|माहुरी|Bee|3|honey bee|bee
पुतली butterfly|पुतली|Butterfly|3|butterfly|em.butterfly
कमिला ant ants|कमिला|Ant|3|ants|em.ant
झिंगा झिँगा|झिंगा|Housefly|3|housefly|em.fly
साइकल cycle bicycle bicycles|साइकल|Bicycle|3|bicycle|bicycle
मोटरसाइकल बाइक स्कुटर स्कुटी motorcycle motorbike bike scooter|मोटरसाइकल|Motorcycle|3|motorcycle Nepal|motorbike
ट्याक्सी taxi|ट्याक्सी|Taxi|3|taxi Kathmandu|road
ट्रक truck trucks|ट्रक|Truck|3|truck Nepal|road
ट्र्याक्टर tractor|ट्र्याक्टर|Tractor|3|tractor field|farm
डुङ्गा डुंगा boat boats|डुङ्गा|Boat|3|boats Phewa lake|em.sailboat
पुल bridge|पुल|Bridge|3|suspension bridge Nepal|it.building-bridge
जुत्ता चप्पल shoe shoes|जुत्ता|Shoes|3|shoes|shoes
मोजा पन्जा टोपी socks gloves hat cap|टोपी|Warm clothes|3|knitted hat gloves|babywarm
न्यानो न्यानोपन ज्याकेट स्वेटर warm jacket sweater|न्यानो|Warm clothing|1|warm clothes jacket|winter
साडी sari saree|साडी|Sari|3|saree Nepal|culture
छाता umbrella|छाता|Umbrella|3|umbrella rain|umbrella
झोला bag bags|झोला|Bag|3|bag backpack|bag
साबुन soap|साबुन|Soap|3|soap bar|soap
स्याम्पु shampoo|स्याम्पु|Shampoo|3|shampoo bottle|soap
ब्रस टुथब्रस मन्जन toothbrush toothpaste|टुथब्रस|Toothbrush|3|toothbrush toothpaste|toothbrush
मास्क mask masks|मास्क|Face mask|3|face mask|doctor
उपहार gift gifts|उपहार|Gift|3|gift box|gift
चाबी keys|चाबी|Key|3|door key|key
बत्ती चिम bulb|बत्ती|Light|2|light bulb|lamp
दियो दीप पूजा diya puja|दियो|Oil lamp|3|diya oil lamp;puja Nepal|diya
टिभी टेलिभिजन tv television|टिभी|Television|3|television living room|television
फ्रिज fridge refrigerator|फ्रिज|Refrigerator|3|refrigerator kitchen|fridge
पङ्खा पंखा|पङ्खा|Fan|3|ceiling fan|md.fan
हिटर heater|हिटर|Heater|3|electric heater room|fire
ग्यास चुलो चुल्हो stove|चुलो|Stove|3|gas stove cooking|fire
कुर्सी chair|कुर्सी|Chair|3|chair|room
ओछ्यान खाट पलङ सिरक bed blanket|ओछ्यान|Bed|3|bed bedroom|sleep
झ्याल window|झ्याल|Window|2|carved window Bhaktapur|room
पत्रिका अखबार समाचार newspaper news|समाचार|News|2|newspaper|television
गहना सुनचाँदी सुन gold jewellery jewelry|सुन|Gold|2|gold jewellery|gold
औंठी औँठी|औंठी|Ring|3|gold ring|gold
बल ball|बल|Ball|2|football ball|ball
भलिबल volleyball|भलिबल|Volleyball|3|volleyball match|ball
मादल drum drums|मादल|Madal|3|madal drum Nepal|drum
बाँसुरी flute|बाँसुरी|Bansuri|3|bansuri flute|music
गितार guitar|गितार|Guitar|3|acoustic guitar|music
नाच नृत्य dance dancing|नाच|Dance|3|Nepali dance|culture
विवाह बिहे wedding marriage|विवाह|Wedding|3|Nepali wedding|family
जन्मदिन birthday|जन्मदिन|Birthday|3|birthday cake candles|cake
झण्डा flag|झण्डा|Flag|3|flag of Nepal|nepal
प्रहरी पुलिस police|प्रहरी|Police|3|Nepal police|law
सेना आर्मी army soldier soldiers|सेना|Army|3|Nepal army|em.military-helmet
चुनाव मतदान election vote voting|चुनाव|Election|3|Nepal election voting|government
babysleep|निद्रा|Sleeping baby|3|sleeping baby;baby sleeping blanket|babysleep
कम्बल ब्ल्याङ्केट तकिया सिरानी pillow blankets|कम्बल|Blanket|3|blanket pillow bed|sleep
यातायात सवारी transport traffic|यातायात|Transport|3|traffic Kathmandu;public transport bus|road
घरभाडा|घरभाडा|House rent|3|apartment building;house keys|house
स्वास्थ्यकर्मी स्वास्थ्यकर्मीहरू|स्वास्थ्यकर्मी|Health worker|3|health worker Nepal;nurse|doctor
हरियाली green greenery|हरियाली|Greenery|2|green hills Nepal|forest
ठेगाना नक्सा map address|ठेगाना|Map|3|map location|travel
पेशा पेसा profession|पेशा|Profession|2|workers different professions|women
सांस्कृतिक जातजाति|संस्कृति|Cultural dress|3|traditional dress Nepal|culture
रासन किराना grocery|किराना|Grocery|3|grocery shop Nepal|shop
हस्पिटल क्लिनिक clinic|क्लिनिक|Clinic|3|clinic doctor|hospital
परामर्श सल्लाह advice|परामर्श|Advice|2|doctor talking patient|doctor
पञ्जा mittens gloves|पञ्जा|Mittens|3|baby mittens;gloves|babywarm
हातखुट्टा|हातखुट्टा|Hands and feet|2|baby hands feet|hand
नाभी navel umbilical|नाभी|Navel|3|umbilical cord newborn;navel|baby
पाउडर powder|पाउडर|Powder|3|talcum powder|babybath
तापक्रम temperature|तापक्रम|Temperature|3|thermometer|fever
हेरचाह care|हेरचाह|Care|2|mother caring baby|mother
सदस्य सदस्यहरू sadasya member members|सदस्य|Members|3|group of people;team members|crowd
अनुयायी फलोअर follower followers|अनुयायी|Followers|3|crowd of people;group of people|crowd
झगडा quarrel|झगडा|Quarrel|3|people arguing|friends
चिट्ठी letter letters|चिट्ठी|Letter|3|letter envelope|message
गणित mathematics maths|गणित|Mathematics|3|mathematics blackboard|classroom
माया love|माया|Love|2|family hugging|family
वनजङ्गल|वनजङ्गल|Forest|3|forest Nepal|forest
मेहनत परिश्रम|मेहनत|Hard work|2|worker working Nepal|construction
योजना plan planning|योजना|Plan|2|planning notebook|form
शान्ति peace|शान्ति|Peace|2|white dove;stupa Nepal|buddha
जन्मभूमि मातृभूमि|जन्मभूमि|Homeland|3|Nepal flag;Nepal village|nepal
एम्बुलेन्स ambulance|एम्बुलेन्स|Ambulance|3|ambulance|hospital
जन्म जन्मिएको जन्मदर birth born|जन्म|Birth|2|newborn baby hospital|baby
जनसंख्या जनसङ्ख्या population|जनसंख्या|Population|3|crowd of people Kathmandu;crowd of people|crowd
समाज society|समाज|Society|2|people community Nepal;group of people|crowd
बसाइँसराइ बसाइसराइ बसाइँसराई migration|बसाइँसराइ|Migration|3|people travelling airport luggage|em.luggage
शिक्षा education|शिक्षा|Education|2|students classroom Nepal|classroom
शहरीकरण सहरीकरण urbanization|शहरीकरण|Growing city|3|Kathmandu city buildings;city buildings|em.cityscape
अर्थतन्त्र economy|अर्थतन्त्र|Economy|2|Nepali rupees money;market Kathmandu|em.money-bag
छाती chest|छाती|Chest|2|chest x-ray;doctor stethoscope chest|lungs
घाँटी throat|घाँटी|Throat|3|sore throat person;doctor checking throat|cough
पसिना sweat sweating|पसिना|Sweat|3|sweating person;person wiping sweat|em.downcast-face-with-sweat
बेहोस unconscious fainted|बेहोस|Fainting|3|first aid unconscious person;first aid patient|hospital
एलर्जी allergy allergies|एलर्जी|Allergy|3|allergy skin rash;person sneezing|em.sneezing-face
पोटासियम potassium|पोटासियम|Potassium|3|bananas|banana
ironfood|आइरन|Iron-rich food|3|spinach leaves;lentils|greens
फाइबर fiber fibre|फाइबर|Fiber|3|vegetables whole grains;fresh vegetables market|vegetables
खेलौना toy toys|खेलौना|Toys|3|children toys;wooden toys|teddybear
होली holi|होली|Holi|3|Holi festival Nepal colours;Holi festival|culture
ल्होसार lhosar losar|ल्होसार|Lhosar|3|Lhosar festival Nepal;Losar festival|culture
शिखर चुचुरो peak summit|शिखर|Mountain peak|2|Himalaya mountain peak Nepal|mountains
अंगार अङ्गार भुङ्ग्रो ember embers|अंगार|Burning coal|3|burning charcoal|fire
करेन्ट|करेन्ट|Electric shock|3|electric socket;power lines|em.high-voltage
प्लग|प्लग|Plug|3|electric plug socket|em.electric-plug
बुढो बुढी वृद्ध वृद्धा वृद्धवृद्धा elderly|वृद्ध|Elderly|3|elderly person Nepal|family
`;
