CONTENT FACTORY ON WINDOWS
==========================
Needs Windows 10 or 11 (64-bit), 8 GB memory or more, and about 5 GB of free space (10 GB more for Make a voice).

1. Unzip the whole folder somewhere simple, such as C:\ContentFactory. Do not run it from inside the zip.
2. Open the "windows" folder and double-click Setup.cmd. It asks before it downloads anything.
   If Windows says "Windows protected your PC", check that the zip came from you, then choose More info > Run anyway.
3. Double-click Check.cmd. It makes a short test video and says what works.
4. Double-click Start.cmd. The page opens at http://localhost:4173.

SPEECH TO TEXT (so the app writes down what you say)
  a. Get whisper-bin-x64.zip from https://github.com/ggml-org/whisper.cpp/releases
     (open Assets under the newest release that lists it)
     Copy whisper-cli.exe and all the .dll files next to it into the folder tools\bin
  b. Copy ggml-large-v3-q5_0.bin (1 GB) from the Mac, from .cache/whisper in the project folder
     (press Command+Shift+. in Finder to see .cache), into .cache\whisper on this computer.
  Without it you can still upload a recording and paste its words.

CAPTIONS THAT FOLLOW EVERY WORD
  Windows needs a voice in the same language to compare with your recording.
  English is normally there. For Nepali, add Hindi: Settings > Time & language > Language & region >
  Add a language > Hindi, with Text-to-speech ticked. Then open Check.cmd to see if it is found.
  Without it, captions follow the pauses in your voice, which is less exact. Pasted subtitles (SRT) are always exact.

MAKE A VOICE (your own trained voices too)
  a. On the Mac, in the project folder, run:  npm run voices-for-windows
     It makes Content-Factory-Voices-PRIVATE.zip (about 2 GB) with the voice model and your saved voices.
     That file can speak in your voice. Keep it private and never send it to anyone.
  b. Copy it into this folder (the one with package.json in it). Do not unzip it.
  c. Double-click Voice.cmd. It asks before it downloads, and says one sentence as a test.
  The voices are the same as on the Mac. How fast they are made depends on the computer: an NVIDIA graphics card helps most.
  When it works you can delete the zip.

GRAPHICS CARD (used by itself when there is one)
  - Any real card (NVIDIA, AMD, Intel) draws the videos.
  - An NVIDIA card also saves the videos and makes voices. For voices, open Voice.cmd once: it sees the card and
    downloads the parts for it (about 3 GB). If the card was added later, open Voice.cmd again.
  - Speech to text on an NVIDIA card: take whisper-bin-win-cuda-12.4.0-x64.zip (about 0.7 GB) in step a above instead.
  - Check.cmd shows what the card does. When a card or its driver cannot do something, the processor does it.
  - To switch it off, write GRAPHICS_CARD=off in the file .env.

WHAT IS DIFFERENT FROM THE MAC
  - My pictures are matched by file and folder name only. Give every picture a clear name.
  - iPhone HEIC pictures may not open. Save them as JPG.

IF SOMETHING GOES WRONG
  - "side-by-side" or missing VCRUNTIME error: install the Microsoft Visual C++ Redistributable (x64) from microsoft.com.
  - The page does not open: wait a few seconds and refresh http://localhost:4173.
  - Anything else: run Check.cmd and send windows-check.txt.
