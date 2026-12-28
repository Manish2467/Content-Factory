// Reads sentences with a Mac voice, saves the sound, and prints when each word starts.
// Usage: speech-times <voice name> <language> <output.caf>   Input: JSON [[offset, "sentence"], ...]
// Output: JSON [[character offset, length, seconds], ...]
import AVFoundation
func fail(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(2) }
let args = CommandLine.arguments
guard args.count == 4, let input = try? JSONSerialization.jsonObject(with: FileHandle.standardInput.readDataToEndOfFile()) as? [[Any]] else { fail("usage: speech-times voice language out.caf") }
let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == args[2] }
guard let voice = voices.first(where: { $0.name.hasPrefix(args[1]) }) ?? voices.first else { fail("no such voice") }
var file: AVAudioFile?
var out: [String] = []
var total = 0 // sound frames written so far
for item in input {
  guard item.count == 2, let offset = item[0] as? Int, let text = item[1] as? String else { fail("bad input") }
  // Long text loses its place when read in one go, so every sentence is read on its own.
  let say = AVSpeechUtterance(string: text); say.voice = voice
  let synth = AVSpeechSynthesizer()
  var marks: [(Int, Int, Int)] = [], frames = 0, rate = 22050.0, width = 4, done = false
  synth.write(say, toBufferCallback: { b in
    guard let p = b as? AVAudioPCMBuffer else { return }
    if p.frameLength == 0 { done = true; return }
    rate = p.format.sampleRate; width = Int(p.format.streamDescription.pointee.mBytesPerFrame)
    if file == nil { file = try? AVAudioFile(forWriting: URL(fileURLWithPath: args[3]), settings: p.format.settings, commonFormat: p.format.commonFormat, interleaved: p.format.isInterleaved) }
    do { try file?.write(from: p); frames += Int(p.frameLength) } catch { fail("could not save the sound") }
  }, toMarkerCallback: { ms in for m in ms where m.mark == .word { marks.append((m.textRange.location, m.textRange.length, Int(m.byteSampleOffset))) } })
  let limit = Date().addingTimeInterval(30)
  while !done && Date() < limit { RunLoop.main.run(until: Date().addingTimeInterval(0.01)) }
  guard done else { fail("the voice did not finish") }
  for m in marks { out.append("[\(offset + m.0),\(m.1),\(Double(total + m.2 / width) / rate)]") }
  total += frames
}
file = nil
print("[" + out.joined(separator: ",") + "]")
