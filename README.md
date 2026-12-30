# Content Factory

Makes one Nepali-English tech explainer reel a day (1080x1920, about a minute) for YouTube Shorts, TikTok, Facebook and Instagram. You approve the script and the finished video; your Mac does the rest.

```
question → research with sources → script → second AI reviews it → YOU approve
→ voice → clips and diagrams → render → automatic quality check → YOU approve
→ posting pack → (Instagram) → views teach it which topics work
```

## Try it now, without any keys

```bash
npm install
```
```bash
npm run demo
```

This renders a built-in sample with the Mac's Hindi voice as a stand-in. It is labelled "demo" and cannot be posted.

```bash
npm run dashboard
```

Then open http://localhost:4173.

## On a Windows computer

`npm run for-windows` makes `Content-Factory-Windows.zip`, a clean copy without your keys, videos, pictures or voices. Send that file. `npm run voices-for-windows` makes a second, **private** file with the free voice and your own trained voices, for **Make a voice** on Windows (`windows\Voice.cmd`). On Windows, unzip the first one, open `windows\Setup.cmd`, then `windows\Check.cmd`, then `windows\Start.cmd`. `windows\README.txt` explains the rest and what differs from the Mac. A graphics card is used by itself: any card draws the videos, and an NVIDIA card also saves them and makes voices. `windows\Check.cmd` shows what it does, and the processor takes over when a card cannot do something. This has not been tried on a real Windows computer yet.

`npm run check` makes two very short test videos to show that a computer can.

## Set it up for real

Needs macOS or Windows, Node 22+ and ffmpeg.

1. Put your name, handle and hashtags in `channel.json`. For another business, press **Create new** on the home screen (`--name` on the command line).
2. `cp .env.example .env` and fill in the keys. Every setting is explained in that file.
3. `npm run doctor` shows what is still missing.
4. `npm start` runs the dashboard, the Telegram bot and the daily schedule together.

| Service | For | Where |
|---|---|---|
| Gemini | writing scripts | aistudio.google.com |
| OpenAI | second-opinion review | platform.openai.com |
| Claude | research, backup writer | platform.claude.com, or `CLAUDE_PROVIDER=claude-code` to use a Claude subscription |
| ElevenLabs | voice (Eleven v4 speaks Nepali) | elevenlabs.io: API key and a voice ID |
| Pixabay | stock clips | pixabay.com/api/docs |
| Telegram | phone control | @BotFather, `/newbot`, then send your bot `/start` for the chat ID |

Start at login and restart after a crash: `npm run autostart -- install` (also `status`, `logs`, `restart`, `uninstall`). It works on macOS and Windows. macOS may block background access to the Desktop folder. If the log says "Operation not permitted", move this folder somewhere like `~/content-factory` and install again.

## Two control panels, same buttons

**Dashboard:** upload your audio and its script, see the pictures, make the video, fix parts, download it, copy captions. It only answers this computer.

**Telegram, a video from a message:** send the script as a message. The bot asks for the business (once, then remembers it) and the style, makes the audio in your chosen voice, and sends back the finished video. Under the video: get the captions, try another style with the same voice, swap a picture, or reject it. An instruction in [brackets] on its own line sets how it speaks, and a line such as `Source: WHO` adds a source. The computer must be on, awake and online with the app running. Scripts and finished videos pass through Telegram; everything else stays on the computer. The voice reads Nepali, up to 3000 characters.

Set it up once:
1. In Telegram, open **@BotFather**, send `/newbot`, and follow it. It gives you a token. Keep it secret: whoever has it controls the bot.
2. Put the token after `TELEGRAM_BOT_TOKEN=` in the `.env` file in this folder, save, and start the app again.
3. Send `/start` to your new bot. It answers with your chat ID. Put it after `TELEGRAM_CHAT_ID=`, save, and start the app again. The bot listens to that chat only.

**Telegram, other commands:** `/today` `/ideas` `/find words` `/script` `/pack` `/say word = spoken` `/instagram token` `/stats` `/cost` `/status` `/bank` `/restart [now]`, or type any question.

## Use your own script or recording

**Your audio and its script.** Press **Upload audio + script**, choose the recording, and paste the script or open a text file. Your words are used exactly as written and matched to your voice.

**Make a voice, free.** Press **Make a voice**, paste a script in Nepali, English or both, choose a voice and press **Make the voice**. It is made on this computer, with no account, no credits and no internet. It takes about as long as the speech itself, plus 10 to 15 seconds. Then listen, download the MP3, or go on to the pictures.

- **How it speaks**: Plain, Calm, Lively or Excited. **Plain** adds no feeling by itself, so only your [brackets] change the voice. Lively and Excited make it rise and fall more: sentences ending in `?` or `!` are lifted most and the others relax, as people do. All are a little slower than the recording; add `[fast]` to a line to speed it up.
- **An instruction for the whole script** goes in [brackets] on its own line at the top: `[Curious, energetic and engaging tone. Start with a strong hook, clear pronunciation. Build excitement while keeping the voice conversational.]` It holds for everything below it, until the next instruction or `[normal]` on its own line. It is never spoken or shown. It can set one or more feelings, a stronger first line, more feeling towards the end, a talking style, pace, loudness and longer pauses. Questions ask and the other sentences stay in between, so not every line sounds the same. Under the player you see what was understood. It cannot change the person's age, accent or gender.
- Short directions go in [brackets], in English or Nepali, and are never spoken or shown. Each one lasts until the end of its line or the next feeling.
  - **Feelings**: `[excited]`, `[happy]`, `[sad]`, `[angry]`, `[serious]`, `[curious]`, `[surprised]`, `[whispers]`, `[warm]`, `[calm]`, `[confident]`, `[dramatic]`, `[urgent]`, `[nervous]`, `[tired]`, `[playful]`, `[hopeful]`, `[sorry]`, `[shouts]` and many words like them. Join them, `[warm, curious]`, or change the strength, `[very sad]`, `[slightly nervous]`.
  - **Pauses**: `[pause]`, `[short pause]`, `[long pause]`, `[pause 2s]`, or three dots.
  - **Sounds**: `[laughs]`, `[giggles]`, `[sighs]`, `[gasps]`, `[breathes in]`, `[exhales]`, `[hmm]`.
  - **Pace and loudness**: `[slow]`, `[fast]`, `[loud]`, `[soft]`, and `[normal]` to go back.
  - They are made from the normal recording. A real recording of the person in that mood sounds better: choose the voice, press **Edit**, and add it. Sound effects, music and accents are not possible; the page says which directions were left out.
- **Add a voice** needs about 8 seconds of clear speech and its exact words. Use only your own voice, or that of a person who agreed. Copies of ElevenLabs voices are not allowed.
- **Train my voice** (the *My voice* page) teaches the free voice how one person speaks. Read the 80 short lines with feeling, one at a time or as one phone recording per part (wait about a second between lines). The recording is matched to the lines; what was missed or unclear is asked again. Five minutes of speech is enough to start, 10 is better, and **More lines, from my scripts** adds sentences from your own videos.
  - The training runs on this computer, free, without internet. About 8 minutes of speech takes up to half an hour on an Apple M5; more speech takes longer. Stop it whenever you like: it goes on from the same place. Making videos meanwhile is slower.
  - A few lines are kept out of the training, to check that the voice really got better. At the end the old and the new voice say the same new sentences, and you choose. Each feeling is copied from your own recording of it, and with **Lively** or **Excited**, questions and exciting lines use those recordings by themselves.
  - Recordings and trained voices stay in `.state/training` and `.state/voices` (about 0.7 GB for a trained voice, and up to 3 GB more while a training is stopped halfway). They are never put in the Windows copy. Only real recordings of yourself, or of a person who agreed; not audio from ElevenLabs or another voice service. A trained voice comes from Swar, so credit it, and share the voice file itself only under CC BY-SA 4.0.
- **Nepali and English**: write a script in either, or mix them. Every voice speaks both, your trained voice too; its English has the accent of a Nepali speaker. In an English line, numbers and signs are read in English (`25%` is "twenty-five percent"). How English words sound comes from the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (licence in `speech/words`); a name that is not in it is read by its spelling, so if one sounds wrong, write it as it sounds or in Nepali letters.

**No script yet?** Press **Upload audio + script**, choose your audio, then press **Nepali** or **English** under it. The words are written down on this computer with Whisper; nothing is sent away and it is free. Read the text before you go on: in tests on four real Nepali recordings about 3 in 10 words still needed correcting. Words the app is unsure about are listed first, but not every mistake is.

**See the pictures first.** After the words you get a storyboard with your voice and captions. Press a picture to change it, then **Make the video**.

**Business folders.** The home screen shows one folder for each business, and **Create new** adds another. Open a folder to make videos in it. Its videos, unfinished script and what it learned stay inside; the other folders do not show them. Your pictures (My pictures) and cartoon characters are shared by all of them.

- **Folder settings**: logo, name, location, phone number, colour, website, closing line and hashtags. A PNG logo with a transparent background is shown without any box; its black letters turn white on dark pictures (and white ones black on light pictures) so they can be read, and its colours stay. Every new video in the folder uses them: the logo and name small near the bottom, all of it on a closing screen, and the phone and location under the post. A finished video stays as it is until it is made again; press **Use the new details** on it to do that.
- **Search** looks at the titles and at every word said, also by meaning: "adhuwa" finds अदुवा and ginger.
- **Delete** asks first. A deleted video waits under **Recently deleted** for 30 days (in `output/.deleted`), then it is removed for good.
- **Move**: on a video, open **Change this video** and choose another folder. Deleting a business folder moves its videos to the first one.

To type instead, press **Script only**. Nepali and English both work; the language is detected from the text.

- **Script only:** paste it, with an empty line between scenes (up to 12 scenes and 3,000 characters). Your words are never changed. Until ElevenLabs is set up, the preview uses a Mac voice.
- **Recording and transcript:** choose an audio or video file (3 seconds to 3 minutes) and paste exactly what you say in it. Your recording becomes the voice. Every word is timed on your Mac by matching your voice to the same text read by the Mac's own voice; nothing is uploaded anywhere. So write what you really say, word for word. If the recording has something the script does not, captions pause there, and the quality check shows the times. Subtitles with times (SRT or VTT) also work. (This needs Apple's command line tools; without them, timing is estimated from your pauses.)

### The page

- **Menu**: Make a video, Videos, Pictures and Cartoon story are always at the top. A script you have not finished is kept while you look around; the first page offers to continue or delete it.
- **Light / Dark**: the switch is at the top right on every page. Your choice is remembered in that browser. It starts dark.
- **Make a video** has three steps: your voice and script, how it looks, and whose video it is. The bar at the bottom says what is still missing. Title and sources are under **More options**, which opens by itself when a health script needs a source.
- **On a video's page** a line under the steps says what to do next. Settings are folded under **Change this video**.

### Sources

Health videos, and any video with facts, can name where the facts come from. Write one source per line under **Sources**: a name, a link, or both (up to 4). The name shows small at the bottom of the video, and the full name and link go in the text for every platform. The page reminds you when a script looks like health advice and has no source. It never invents a source or checks one, so read the page you name. To add or change sources later, use **Change this video**.

### Pictures and graphs

Visuals follow the words. When you say a place, job or thing, a picture of it appears at that moment, and it stays until the words give a new one. One that would stay longer than 8 seconds gets a new camera angle. Numbers, percentages, years, money and durations in the script become graphs; the app never invents figures.

**The whole script is read first.** A picture is chosen for what a word means there, never because a name matches:

- The words around it decide between two meanings: `चक्कर लाग्ने` is dizziness, not the village Chakkar; `जस्ता लक्षण` is "such as", not the metal zinc; `समस्या पर्दा` is not a curtain.
- A person's name is a person. In "सागर थापा", सागर is not the sea, and a stranger with the same first name or surname is never shown. A well-known person is shown only with their full name, in a script about what they are known for.
- Something looked up on the web must be the kind of thing the sentence is about. A film, village or company that only shares the name is left out.
- A photo must show the thing. It is checked by what Wikimedia sorted it under, not only by its title, so "Carbon" is never Carbon Barracks.

When nothing fits, the sentence is pictured by its subject instead. This runs on fixed rules on your computer, not AI, so a rare word can still be misread: use **Edit** on that part, or write what the word is under **words I could not picture** on the video.

Choose a **Video style** when you make a reel, or change it later on the reel:

- **Real photos**: photos, with Nepali ones first when the script is about life in Nepal.
- **Full animation**: drawn, moving people and places. Needs no internet.
- **My pictures**: put your own images (JPG, PNG, WebP, HEIC, GIF, TIFF; subfolders are fine) in `pictures/`, or add them under **My pictures** on the dashboard. They are sorted on this computer with no internet: by file or folder name first, then by writing in the picture, then by what macOS recognises. **Real photos** and **Both** use them before anything from the web. Photos of people need a name and one more word, because the computer cannot know who they are: `anita caregiver.jpg` is used in a script about Anita the caregiver, while `anita.jpg` alone is not used for every Anita. A full name (`anita sharma.jpg`) or words typed in the dashboard also count. Your files are never moved, changed or deleted. Sexual pictures are not supported; files named as such are skipped.
- **Understands your recording**: for a Nepali recording the app also listens for its meaning in English, on this computer (it needs the Whisper model). You never see it, and your voice, words and captions do not change. It is rough, so it is only used for borrowed words that sound the same in both languages (क्याङ्गरु, kangaroo). Everything else comes from your own words.
- **Several styles**: with your audio and script added, choose **Several styles** under How it looks and tick the ones you want (or Choose all). You get one video in each style, made one after another without the picture check. They open side by side: watch them, download the best, and use **Keep only this** to delete the rest (they can be put back for 30 days).
- **Many videos**: drop recordings and `.txt` scripts together; files with the same name are paired. Choose a style for each (or let the styles vary), or use a ready voice instead of a recording. Up to 50 at a time. Nothing starts if one of them has a mistake. They are made one after another and each waits for your check. A Mac is kept awake, but the lid must stay open.
- **Script tips**: short suggestions about the opening, long sentences and the ending. They are rules in `src/coach.js` that run on this computer, based on the two free skill sets in `skills/` (see the credit there). They never change your script.
- **What it learned**: spelling corrections, swapped or refused pictures, explained words and the last style are remembered for each business in `.state/learned.json` and used in its next videos. Remove any of them on the dashboard. Once 5 posted videos of a business have views entered, it also says which openings, lengths and styles did better. This is a memory, not AI training.
- **One picture per phrase**: each part between commas and full stops gets a picture or drawing of its main word. Everyday Nepali words are in `src/words.js` and `src/lexicon.js`; their drawings are in `render/drawings.js`. Words it cannot picture are listed on the video's page, where you can write what they are in English once.
- **3D cartoon**: the same scenes in a 3D world: ink-outlined cartoon people, painted houses, temples, streets and rooms, soft-focus backgrounds and a camera that never stands still. Needs no internet and no credits; it is drawn by your computer's graphics chip. You can switch any video between this and Full animation.
- **Both, taking turns**.
- **Zach 3D, Minecraft, Roblox, Low-poly 3D, Sims, PS2 game** (3D) and **Stick figure, Whiteboard explainer, Vox paper, Kurzgesagt, White lines** (drawn): every line of the script, the graphs and the thumbnail are made in that look, and each one films the video in its own way. Zach moves close and slow with one big word at a time; Minecraft is seen through the player's eyes; Roblox splits the screen with an obstacle run; Low-poly is a warm evening world where a train brings the next picture; Sims looks into cut-away houses; PS2 is a neon city at night; Stick figure is a cartoon with quick camera swings; Whiteboard is drawn by a hand on one big board; Vox follows a red thread over a paper map; Kurzgesagt is a small round world that turns; White lines puts the words first. The meaning of each picture is the same as in Full animation, so you can change a finished video from one to another and the voice, words and edits stay. A sample of each plays when you choose it. No internet and no credits. They are this project's own drawings that look *like* those shows and games, not files from them. A cartoon story with your own characters stays in the 3D cartoon look.
- **Paper theatre, Chalkboard, Crayon, Red cut paper, Shadow puppets, Pixel game, Clay** (handmade): seven more looks that also draw every line of the script. Paper theatre plays in 24 paper rooms chosen by what the line is about, with pages that turn, tear or are pulled off; Chalkboard draws each picture and wipes it with a duster; Crayon turns the pages of a child's drawing book; Red cut paper unfolds; Shadow puppets come up on sticks behind a lit cloth; Pixel game has a talk box; Clay moves along a table in stop motion. No internet and no credits.
- **How the words look**: choose the look of the captions on their own, in any style except White lines: Punch, Karaoke, Newsroom, Chip, Glass, Card, Stickers, Blocks, Bounce, Big word or Word pile, or leave **The style's own**. They stay in the same place. On a finished video use **Change this video**; in Telegram use **How the words look**.
- **Mix of all styles**: one video made of several of these styles. Each part of the script gets a style that suits it (a home in Sims, a number in White lines, a fact in Vox), with a slanted wipe between two styles. A short script gets a few of them, a long one gets nearly all.

**The name book.** `brand/names.json` holds thousands of names with the exact free picture of each: Nepal's people, parties with their logos and flags, places, dress, food, festivals and customs, and well-known players, artists, brands and sights from elsewhere. Politicians, parties and flags of other countries are left out. Names are recognised in Nepali and English without internet; the picture itself is fetched when a video is made. Parties said one after another share the screen, each arriving on its word. "मेरो साथी सुनिल थापा" is not taken for the actor. `npm run names` makes the list new again, for example after an election.

**Names are shown for real.** An app, brand, place or person you mention gets its own logo, screenshots or photos, looked up on the App Store, Wikipedia and Wikimedia Commons. It works for names in English letters ("Honda Activa") and for well-known names in Nepali letters (पोखरा, होन्डा). If only a different thing with a similar name is found, nothing is shown rather than the wrong picture.

- Every picture on a finished video links to its source. Press **Swap** for another, **Use my image** to add your own, or **Match visuals to my words** to start over. If no real picture was found, the dashboard says so and a drawn scene fills in.
- Logos and app screenshots belong to their owners. Showing them to talk about the product is common, but check before using them in an advert or in a way that suggests the company is involved.
- Photos come from [Wikimedia Commons](https://commons.wikimedia.org) (public domain, CC0 or CC BY), with no key needed. Only search words and names are sent, never your recording. Credits are added to the captions in the posting pack; keep them, because CC BY requires it.
- In **Edit** you can choose the photo search or the name to show, pick an animation, type a text message or numbers for a graph, and set the words each visual starts on.
- With an AI writer connected, it picks the visuals instead. `npm run photos` refreshes the built-in photo list.

Facts in your own script are not checked.

By hand: `npm run script -- --file my-script.txt --audio my-voice.m4a`, then `npm run reel -- output/<reel>` (add `--mac-voice` for a preview when there is no recording). In Telegram, `/myscript` followed by the text (scripts only).

For AI-written topics, choose the language next to the question, or add `--language en`.

### Cartoon story: your own characters act out a script

Press **Cartoon story** on the first page.

1. **Add a character**: one picture of a made-up character (drawn or 3D-made), standing, head to feet, on a plain or empty background. The app cuts it out and finds the eyes, mouth and joints. Try some feelings and actions beside it, drag any dot that is wrong, give it a name, a height and a voice, and save. Characters stay saved for the next story.
2. **Write the story**, one line for each thing that is said. The small stage beside it acts it out while you type.

```
[Place: kitchen]
Sita (worried): हजुरलाई के भयो?
Hajurba (sitting, coughing): चिसोले खोकी लाग्यो।
Sita (comes in, happy, red kurta): अदुवा चिया पिउनुहोस्!
Hajurba (sleeping)
Narrator: भोलिपल्ट हजुरबा निको हुनुभयो।
```

3. **Voices**: a free voice for each character (children sound higher), or one recording of the whole story in the same order. Then look at the pictures and make the video. **Change the story** works before and after the video is made.

- 14 feelings, 34 actions, clothes in 13 colours, 15 places, and your own pictures as places. Up to 4 characters in one place and 60 lines. The full lists are in the menus above the story.
- Sitting, clothes and moods last until you write something else.
- **More pictures of this character**: the same character sad, sitting, from the side or in other clothes. Your picture is used when the story asks for it.
- The character always looks like your picture, because its own pixels are moved like a puppet's. So it is seen from the front. It cannot turn round or show a side that is not in a picture, and a hidden hand or a character holding something may move badly. This is not a new 3D model or a film studio's animation.
- Photos of real people are not used. Photos from a camera are refused, and on a Mac the app asks when a picture looks like a real person. On Windows the background must be plain or already empty.
- Use only characters you made or may use.

#### Realistic 3D people

A picture can only be bent like a paper puppet. A 3D person has real depth: they turn, walk, sit and move their arms and fingers. Download the character yourself, then press **Add another character** and choose the file.

- **Files that work**: `.glb`, `.fbx`, `.vrm`, or the `.zip` it came in. If the skin and clothes are separate picture files, choose all of them together with the 3D file.
- **The file must have bones** (a skeleton, also called "rigged"). Without bones the app says so. [Mixamo](https://www.mixamo.com) adds bones free: put your file in, then download it as FBX.
- **To see the lips move**, the file needs face shapes (also called "blendshapes" or "morph targets") or a jaw bone. For blinking and smiling it needs face shapes too. The page tells you what the file can do.
- Blender, OBJ, 3ds Max and Unity files do not work. Ask for GLB or FBX.
- The app makes one small copy for itself, up to 90 MB. The file you chose is not changed and never leaves this computer.
- The colour of the clothes stays as it is in the file, and the hands do not hold things.
- The places are drawn, so a realistic person can look better in front of your own photo of a place: press **Add your own picture** under Places.
- Use made-up people only, and check that the character's licence allows videos. Lifelike pictures are accepted when you confirm that the person does not exist. Photos from a camera and sexual characters are refused.

### Animation skills: ready-made scenes with your words

Press **Skills** at the top. There are 15, all from the free [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) set, and they run on this computer with no internet.

- **Choose one** in the list and its sample plays first. Then change the words, numbers and colours, in Nepali or English, and see the scene change at once.
- **Make the clip** gives a 1080 x 1920 video of about 4 seconds, without sound, to download.
- **Open a new video with it** puts it in the place of the first pictures of your next video. You can also choose one under *Opening animation* when you make a video.
- **In a finished video**: Edit video, mark a part, Picture, *An animation skill*.
- What cannot be changed: the picture itself. Each skill is one scene, for example a map of Tibet or a phone in six layers. A few small signs inside the scenes stay in English, and the station sign and the blackboard can only draw English letters.
- **Stick figure** and **Zach 3D** are whole finished videos about one story each. You can watch them, but not change them.

### Edit a finished video, and text for posting

- **Edit video** (on every style, also after posting): mark one or many parts by tapping their pictures or giving times, then
  - **Write it**: type what should change in English or Nepali, several lines with times if you like (`0:05 to 0:08 show a nurse in a hospital`). It is read by rules on this computer, not by an AI, so short plain sentences work best. If it does not understand, it says so.
  - **Picture**: an animation (type to search, or scroll from A to Z), a real photo you pick from the search, a real app or brand, or your own image.
  - **Captions**, **Voice** (your recording or the free voice), or **Remove**.
  - **Preview** shows Now and After for each change before anything is made. **Make all changes** makes them together. **Undo the last changes** brings the earlier version back.
- **Animations**: 11,539 to choose from: 406 hand-made scenes and things, 1,080 pictures in colour, 1,653 one-colour objects, and 8,400 combinations of 28 people, 20 actions and 15 places (`src/library.js`, `render/library.js`). Things at home, in the kitchen, tools, clothes and Nepali things are drawn in `render/things-list.js`: one line per thing, with its English and Nepali names. Other names for a thing that is already there go in `src/also.js`. Which picture a word in a script brings up (सिंह, ताला, हेलिकप्टर) is in `src/picture-words.js`, one line per picture. The ready pictures come from two free sets, read in `src/iconsets.js`, and work without internet.
- **Cover**: a short hook taken from the script, with other hooks to choose from, a small line under it, any picture of the video, and three styles. Covers made before this change keep their look until you press **Update cover**.
- **Text for posting**: a YouTube title and description, a TikTok description, and Facebook and Instagram captions: a question, what the video covers, its useful points, and hashtags for the subject and the platform. No times. They are made from your words without AI, and can be edited and saved.

## By hand

```
npm run script -- --question "Why do browsers use so much RAM?" --take "Tabs are small programs"
npm run reel -- output/<id>                    voice, clips, render; finished work is reused
npm run reel -- output/<id> --revoice          a new voice take
npm run reel -- output/<id> --reclips          all new clips
npm run reel -- output/<id> --no-voice         silent, no voice credits
npm run broll -- output/<id> --scene 4         swap one clip
npm run render -- output/<id> --preview        quick half-size video
npm run render -- output/<id> --cover-only
npm run render -- output/<id> --still 60,400
npm run qc -- output/<id>
npm run validate -- samples/*.json
npm run studio -- output/<id>                  live editor
npm test
```

## Make it yours

| What | Where |
|---|---|
| Tone and script rules | `prompts/writer.md`, `prompts/reviewer.md` |
| Topics | `brand/curiosity-bank.json` |
| Pronunciation | `brand/pronunciation.json` or `/say`; number rules in `src/normalize.js` |
| Colours | `render/theme.js` |
| Music | drop `.mp3` or `.wav` files in `brand/music/` (the three included beds are generated by `src/sound.js`) |
| Cover photos | transparent `.png` files in `brand/photos/` |
| Your own images, clips and screenshots | `assets/`, then use a `file` or `screen` visual in `script.json` |

A scene can show `stock`, `file`, `screen` (zooms and labelled boxes), `icons` ([Tabler](https://tabler.io/icons) names) or a `diagram` (`stack`, `flow`, `steps`, `counter`). See `samples/demo-script.json` and `src/script.js`.

## Good to know

- **Costs** are estimates from token and character counts. Paid steps stop at `MONTHLY_BUDGET_USD`. Set `ELEVENLABS_USD_PER_1K` to match your plan.
- **Quality check** looks at size, length, silence, loudness, black frames, captions, missing visuals and weak facts. A failure blocks approval unless you override it.
- **Instagram** needs a professional account, a Meta app with Instagram login, and `brew install cloudflared`: Instagram downloads the video from a temporary public link that closes afterwards. It posts only when you tap the button, or on schedule if `INSTAGRAM_AUTO_POST=true`.
- **Other platforms** are posted by you from the pack.
- **The free voice** is [Swar](https://huggingface.co/Aarjan/swar) by Naamche Labs (weights CC BY-SA 4.0: business use is allowed with credit). It lives in `.cache/voice` (about 3 GB). Deleting that folder removes it.
- **Remotion** is free for individuals and companies of up to three people. Larger companies need a [licence](https://www.remotion.dev/license).
- **Pictures in the animations**: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT), [Material Design Icons](https://pictogrammers.com/library/mdi/) by Pictogrammers (Apache 2.0) and [Tabler Icons](https://tabler.io/icons) (MIT). All three may be used in business videos.
- **Animation skills**: the scenes are unchanged files by artemnovitckii (MIT, see `skills/README.md`). They run on [GSAP](https://gsap.com) (its own free licence) and [three](https://threejs.org) (MIT). Names such as Vox, Roblox, Minecraft, The Sims and Kurzgesagt belong to their owners, who have nothing to do with this project. For an advert, be careful with scenes that look like someone else's game or channel.
- **The other styles**: the way the smooth 3D people are built and moved started from `human.js` in the animation skills (MIT, © Artem Novitckii). The furnished rooms, wet floors and lamps follow the scenes in that repository, and the paper map of the Vox style (`render/assets/desk.jpg`, made by `tools/make-desk.py`) uses its public domain map data (Natural Earth, NOAA ETOPO1). Everything else in these looks was made for this project. Zach D. Films, Minecraft, Roblox, The Sims, PlayStation, Vox and Kurzgesagt belong to their owners, who have nothing to do with this project. For an advert, choose a look that cannot be mistaken for someone else's game or channel.
- **Handmade styles and caption looks**: the caption looks were written after *Subtle* (MIT, © 2026 Refs). The paper rooms, the paper sounds and the page changes come from *papercut-explainer* (MIT, © 2026 sanat); its author says 16 of the 24 rooms were made with an AI image model and 8 were drawn in code, and all may be used. The ideas for the other six styles come from *animation-styles* (MIT, © 2026 Deenu Khan). The Poppins letters are under the Open Font License (`render/fonts/OFL-Poppins.txt`). The licences are in `skills/licences/`.
- **3D cartoon**: the ink, lens, light, paint and character code in `render/three/engine/` comes from the *cartoon-3d-short* skill (MIT, © 2026 Mr omi; see `render/three/engine/LICENSE`) and was changed for this project. The places, people and props are this project's own. It runs on [three](https://threejs.org) (MIT) and [postprocessing](https://github.com/pmndrs/postprocessing) (Zlib).
- **Private files** (`.env`, `secrets/`, `output/`) are ignored by git.
