// Looks at pictures on this Mac, with no internet: turns each one into a clean JPEG and says what it shows.
// Usage: look <folder for copies> <file>...   One line of JSON per picture. Apple's Vision does the recognising.
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Vision

if CommandLine.arguments.count == 2, CommandLine.arguments[1] == "--known" {
  for x in (try? VNClassifyImageRequest().supportedIdentifiers()) ?? [] { print(x) }
  exit(0)
}
func say(_ d: [String: Any]) { if let j = try? JSONSerialization.data(withJSONObject: d) { FileHandle.standardOutput.write(j + Data("\n".utf8)) } }

for (n, file) in CommandLine.arguments.dropFirst(2).enumerated() {
  autoreleasepool {
    let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 2000]
    guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: file) as CFURL, nil), let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return say(["n": n, "error": "This picture could not be opened"]) }
    // A new file without the place and time a phone writes into photos.
    let out = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent("\(n).jpg")
    guard let to = CGImageDestinationCreateWithURL(out as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { return say(["n": n, "error": "The copy could not be saved"]) }
    CGImageDestinationAddImage(to, image, [kCGImageDestinationLossyCompressionQuality: 0.9, kCGImageDestinationBackgroundColor: CGColor(red: 1, green: 1, blue: 1, alpha: 1)] as CFDictionary)
    guard CGImageDestinationFinalize(to) else { return say(["n": n, "error": "The copy could not be saved"]) }
    let what = VNClassifyImageRequest(), text = VNRecognizeTextRequest()
    text.usesLanguageCorrection = false
    let look = VNImageRequestHandler(cgImage: image)
    try? look.perform([what]); try? look.perform([text])
    let tags = (what.results ?? []).filter { $0.confidence >= 0.15 }.prefix(25).map { [$0.identifier, Double(round($0.confidence * 100) / 100)] as [Any] }
    let words = (text.results ?? []).filter { $0.confidence >= 0.5 }.compactMap { $0.topCandidates(1).first?.string }.joined(separator: " ")
    say(["n": n, "w": image.width, "h": image.height, "tags": Array(tags), "text": String(words.prefix(400))])
  }
}
