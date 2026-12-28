import { DRAWINGS } from './drawings.js';
// Names of the drawn scenes in scenes.jsx, with the name people see in the dashboard.
export const SCENES = Object.fromEntries(`
talk:Person talking|question:Person wondering|idea:Good idea|thanks:People waving thanks|crowd:Group of people|nepal:Nepal|mountains:Climbing a mountain|hills:Hills and village|temple:Temple|buddha:Stupa and prayer flags|kathmandu:Kathmandu|culture:Festival dance
airport:Airport|plane:Plane in the sky|travel:Trekking|passport:Passport and visa|workshop:Workshop training|mechanic:Car mechanic|construction:Building work|engineer:Engineers|electric:Electrician|factory:Factory line|hospital:Hospital|nurse:Nurse and patient|doctor:Doctor and patient|medicine:Medicine|health:People exercising
hotel:Hotel reception|kitchen:Chef cooking|food:Serving food|coding:Programmer|study:Student studying|classroom:Classroom|language:Language class|exam:Exam|campus:University|graduate:Graduation|office:Office work|meeting:Meeting|interview:Job interview handshake|form:Filling in a form
payday:Getting paid|bank:Bank|invest:Growing graph|save:Piggy bank|market:Market|shop:Shop|farm:Farming|water:Drinking water|tea:Having tea|phone:Using a phone|message:Message arriving|link:Clicking a link|otp:OTP and PIN|warning:Warning|charge:Phone charging|internet:Internet|wifi:Wi-Fi|servers:Servers|robot:Robot|scam:Online scam|lock:Security lock|camera:Taking a photo|video:Recording a video|solar:Solar power
house:House|room:Living room|family:Family|kids:Children playing|friends:Friends|women:Working women|mother:Mother and baby|baby:Baby|babysleep:Baby sleeping|sleep:Sleeping|babywarm:Warm baby clothes|babybath:Bathing a baby|wash:Washing hands|fever:Fever|dream:Dreaming of the future|success:Winning|steps:Climbing steps|door:Door of opportunity|time:Clock
road:Traffic|bus:Bus|train:Train|rain:Rain|winter:Winter snow|forest:Forest|football:Football|cricket:Cricket|music:Music|law:Law|government:Government
germany:Germany|japan:Japan|korea:Korea|australia:Australia|america:America|canada:Canada|britain:Britain|china:China|india:India|gulf:Gulf city|europe:Europe
`.trim().split(/[|\n]/).map((x) => x.split(':')));

// Everyday things (ginger, a heart, a dog) are drawn in drawings.js and shown big, with someone beside them.
Object.assign(SCENES, Object.fromEntries(Object.entries(DRAWINGS).map(([k, d]) => { if (SCENES[k]) throw new Error(`Two scenes are called ${k}`); return [k, d.title]; })));
