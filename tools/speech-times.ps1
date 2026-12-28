# Windows version of speech-times.swift: reads sentences aloud into a sound file and prints when each word starts.
# Usage: speech-times.ps1 <language> <output file>   Input: JSON {"items":[{"at":0,"text":"..."}]}
# Output: JSON [[character offset, length, seconds], ...]
param([Parameter(Mandatory=$true)][string]$Language, [Parameter(Mandatory=$true)][string]$Out)
$ErrorActionPreference = 'Stop'
# The voices of Windows 10 and 11 (Settings > Time & language > Speech). A Hindi voice added there is only in this list.
function Find-NewVoice([string]$language) {
  try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    [void][Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
    [void][Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
    [void][Windows.Media.Core.SpeechCue,Windows.Media.Core,ContentType=WindowsRuntime]
    [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -eq $language } | Select-Object -First 1
  } catch { $null }
}
function Read-New($voice, $items, [string]$file) {
  $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
  $s = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
  $s.Voice = $voice; $s.Options.IncludeWordBoundaryMetadata = $true
  $marks = New-Object System.Collections.Generic.List[string]; $all = New-Object System.IO.MemoryStream; $rate = 0
  foreach ($item in $items) {
    $task = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($s.SynthesizeTextToStreamAsync([string]$item.text)))
    if (-not $task.Wait(60000)) { throw 'the voice did not finish' }
    $sound = $task.Result; $copy = New-Object System.IO.MemoryStream
    [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($sound).CopyTo($copy); $b = $copy.ToArray()
    $at = 12; $from = 0; $size = 0
    while ($at + 8 -le $b.Length) {
      $name = [System.Text.Encoding]::ASCII.GetString($b, $at, 4); $n = [BitConverter]::ToInt32($b, $at + 4)
      if ($name -eq 'fmt ') { $rate = [BitConverter]::ToInt32($b, $at + 12); if ([BitConverter]::ToInt16($b, $at + 10) -ne 1 -or [BitConverter]::ToInt16($b, $at + 22) -ne 16) { throw 'the voice gave another kind of sound' } }
      if ($name -eq 'data') { $from = $at + 8; $size = [Math]::Min($n, $b.Length - $from); break }
      $at += 8 + $n + ($n % 2)
    }
    if (-not $size) { throw 'the voice gave no sound' }
    $start = $all.Length / ($rate * 2.0)
    foreach ($track in $sound.TimedMetadataTracks) {
      if ($track.Id -ne 'SpeechWord') { continue }
      foreach ($cue in $track.Cues) { $marks.Add([string]::Format([Globalization.CultureInfo]::InvariantCulture, '[{0},{1},{2:0.####}]', ($item.at + $cue.StartPositionInInput), ($cue.EndPositionInInput - $cue.StartPositionInInput + 1), ($start + $cue.StartTime.TotalSeconds))) }
    }
    $all.Write($b, $from, $size)
  }
  $w = New-Object System.IO.BinaryWriter([System.IO.File]::Create($file)); $n = [int]$all.Length; $text = [System.Text.Encoding]::ASCII
  $w.Write($text.GetBytes('RIFF')); $w.Write([int](36 + $n)); $w.Write($text.GetBytes('WAVEfmt ')); $w.Write([int]16)
  $w.Write([int16]1); $w.Write([int16]1); $w.Write([int]$rate); $w.Write([int]($rate * 2)); $w.Write([int16]2); $w.Write([int16]16)
  $w.Write($text.GetBytes('data')); $w.Write($n); $w.Write($all.ToArray()); $w.Close()
  '[' + ($marks -join ',') + ']'
}
function Read-Items {
  $reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), (New-Object System.Text.UTF8Encoding($false)))
  @((ConvertFrom-Json $reader.ReadToEnd()).items)
}
try {
  $new = Find-NewVoice $Language
  if ($new) {
    if ($Out -eq 'check') { [Console]::Out.Write($new.DisplayName); exit 0 }
    [Console]::Out.Write((Read-New $new (Read-Items) $Out)); exit 0
  }
  # Older voices.
  Add-Type -AssemblyName System.Speech
  Add-Type -ReferencedAssemblies System.Speech -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Speech.AudioFormat;
using System.Speech.Synthesis;
using System.Text;
using System.Threading;
public static class SpeechTimes {
  const int Rate = 22050;
  public static string FindVoice(string language) {
    using (var s = new SpeechSynthesizer())
      foreach (var v in s.GetInstalledVoices())
        if (v.Enabled && v.VoiceInfo.Culture.Name.Equals(language, StringComparison.OrdinalIgnoreCase)) return v.VoiceInfo.Name;
    return null;
  }
  // Word events are handled one by one, in the order they were said. Without this they come from many threads, mixed up.
  class InOrder : SynchronizationContext { public override void Post(SendOrPostCallback d, object state) { lock (this) d(state); } }
  static SpeechSynthesizer Open(string voice, Stream sound) {
    SynchronizationContext.SetSynchronizationContext(new InOrder());
    var s = new SpeechSynthesizer(); s.SelectVoice(voice);
    s.SetOutputToAudioStream(sound, new SpeechAudioFormatInfo(Rate, AudioBitsPerSample.Sixteen, AudioChannel.Mono));
    return s;
  }
  static void Say(SpeechSynthesizer s, PromptBuilder words) {
    Exception problem = null;
    using (var done = new ManualResetEvent(false)) {
      s.SpeakCompleted += (o, e) => { problem = e.Error; done.Set(); };
      s.SpeakAsync(words);
      if (!done.WaitOne(60000)) throw new Exception("the voice did not finish");
      if (problem != null) throw problem;
      s.SetOutputToNull();
    }
  }
  // Many Windows voices count time at their own sound rate and not at the one asked for, so their word times run too slow or too fast.
  // "1", a long silence and "1" again show by how much: where the second one is heard, against where the voice says it is.
  static double Clock(string voice, string language) {
    double told = 0; byte[] b;
    using (var sound = new MemoryStream()) {
      using (var s = Open(voice, sound)) {
        s.SpeakProgress += (o, e) => { told = e.AudioPosition.TotalSeconds; };
        var p = new PromptBuilder(new CultureInfo(language)); p.AppendText("1"); p.AppendBreak(TimeSpan.FromSeconds(1.5)); p.AppendText("1"); Say(s, p);
      }
      b = sound.ToArray();
    }
    int step = Rate / 100, n = b.Length / 2 / step, quiet = 0; double heard = 0; bool spoke = false;
    for (int k = 0; k < n; k++) {
      int top = 0; for (int i = k * step; i < (k + 1) * step; i++) top = Math.Max(top, Math.Abs((int)BitConverter.ToInt16(b, i * 2)));
      if (top < 500) { quiet++; continue; }
      if (spoke && quiet >= 80) { heard = k / 100.0; break; }
      spoke = true; quiet = 0;
    }
    if (told < 0.5 || heard < 0.5) return 1;
    double best = 1, off = Math.Abs(heard / told - 1);
    foreach (int own in new[] { 8000, 11025, 16000, 24000, 32000, 44100, 48000 }) { double r = own / (double)Rate, d = Math.Abs(heard / told - r); if (d < off) { off = d; best = r; } }
    return best;
  }
  // Every sentence is read on its own, so a place in the text is never lost.
  public static string Read(string voice, string language, int[] at, string[] text, string file) {
    var marks = new List<string>(); var all = new MemoryStream(); double clock = Clock(voice, language);
    for (int i = 0; i < text.Length; i++) {
      string line = text[i]; int offset = at[i], cursor = 0; double start = all.Length / (Rate * 2.0);
      using (var sound = new MemoryStream()) {
        using (var s = Open(voice, sound)) {
          s.SpeakProgress += (o, e) => {
            int p = e.Text.Length > 0 ? line.IndexOf(e.Text, cursor, StringComparison.Ordinal) : -1;
            if (p < 0) return;
            cursor = p + e.Text.Length;
            marks.Add(string.Format(CultureInfo.InvariantCulture, "[{0},{1},{2:0.####}]", offset + p, e.Text.Length, start + e.AudioPosition.TotalSeconds * clock));
          };
          var words = new PromptBuilder(new CultureInfo(language)); words.AppendText(line); Say(s, words);
        }
        sound.WriteTo(all);
      }
    }
    using (var w = new BinaryWriter(File.Create(file))) {
      int n = (int)all.Length;
      w.Write(Encoding.ASCII.GetBytes("RIFF")); w.Write(36 + n); w.Write(Encoding.ASCII.GetBytes("WAVEfmt ")); w.Write(16);
      w.Write((short)1); w.Write((short)1); w.Write(Rate); w.Write(Rate * 2); w.Write((short)2); w.Write((short)16);
      w.Write(Encoding.ASCII.GetBytes("data")); w.Write(n); all.WriteTo(w.BaseStream);
    }
    return "[" + string.Join(",", marks.ToArray()) + "]";
  }
}
'@
  $voice = [SpeechTimes]::FindVoice($Language)
  if (-not $voice) { throw "no $Language voice is installed" }
  if ($Out -eq 'check') { [Console]::Out.Write($voice); exit 0 }
  $items = Read-Items
  [int[]]$at = @($items | ForEach-Object { $_.at })
  [string[]]$text = @($items | ForEach-Object { $_.text })
  [Console]::Out.Write([SpeechTimes]::Read($voice, $Language, $at, $text, $Out))
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 2
}
