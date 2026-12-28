// Looks at one drawing of a character on this Mac, with no internet. Usage: figure <picture> <mask.png>
// Prints the body joints it is sure of, as parts of the width and height, and saves a mask of what stands in front.
import CoreImage
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Vision

var out: [String: Any] = [:]
guard CommandLine.arguments.count == 3, let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL, nil), let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else { exit(1) }
let handler = VNImageRequestHandler(cgImage: image)
// A camera writes its maker into a photo. Drawn and 3D-made pictures have none.
if let p = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any], let tiff = p[kCGImagePropertyTIFFDictionary] as? [CFString: Any], tiff[kCGImagePropertyTIFFMake] != nil { out["camera"] = true }
let face = VNDetectFaceRectanglesRequest()
if (try? handler.perform([face])) != nil { out["face"] = Double(face.results?.map { $0.confidence }.max() ?? 0) }
let kind = VNClassifyImageRequest()
if (try? handler.perform([kind])) != nil { out["kind"] = Dictionary(uniqueKeysWithValues: (kind.results ?? []).filter { $0.confidence > 0.05 }.prefix(25).map { ($0.identifier, Double($0.confidence)) }) }
let front = VNGenerateForegroundInstanceMaskRequest()
if (try? handler.perform([front])) != nil, let found = front.results?.first, let mask = try? found.generateScaledMaskForImage(forInstances: found.allInstances, from: handler) {
  let picture = CIImage(cvPixelBuffer: mask), url = URL(fileURLWithPath: CommandLine.arguments[2])
  if let cg = CIContext().createCGImage(picture, from: picture.extent, format: .L8, colorSpace: CGColorSpaceCreateDeviceGray()), let to = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) {
    CGImageDestinationAddImage(to, cg, nil); out["mask"] = CGImageDestinationFinalize(to)
  }
}
if let j = try? JSONSerialization.data(withJSONObject: out) { FileHandle.standardOutput.write(j) }
