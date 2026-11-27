// Prepares the hero portrait assets fully on-device (Apple Vision, no uploads):
//   portrait.jpg   – 1024px Lanczos upscale of the source photo
//   mask.png       – person matte (white = subject)
//   landmarks.json – eye / nose / face positions in 0..1 image space (origin top-left)
// Usage: swift scripts/prep-portrait.swift <source.jpg> <outDir>
import AppKit
import CoreImage
import Foundation
import Vision

let args = CommandLine.arguments
guard args.count >= 3 else { fatalError("usage: prep-portrait <src> <outDir>") }
let srcURL = URL(fileURLWithPath: args[1])
let outDir = URL(fileURLWithPath: args[2])
let SIZE: CGFloat = 1024

guard let src = CIImage(contentsOf: srcURL) else { fatalError("cannot read source") }
let ctx = CIContext()

let lanczos = CIFilter(name: "CILanczosScaleTransform")!
lanczos.setValue(src, forKey: kCIInputImageKey)
lanczos.setValue(SIZE / src.extent.width, forKey: kCIInputScaleKey)
lanczos.setValue(1.0, forKey: kCIInputAspectRatioKey)
var up = lanczos.outputImage!
// gentle sharpen so the upscale holds more edge detail
let sharp = CIFilter(name: "CISharpenLuminance")!
sharp.setValue(up, forKey: kCIInputImageKey)
sharp.setValue(0.5, forKey: kCIInputSharpnessKey)
up = sharp.outputImage!.cropped(to: up.extent)
let cg = ctx.createCGImage(up, from: up.extent)!

func save(_ image: CGImage, _ name: String, _ type: NSBitmapImageRep.FileType) {
  let rep = NSBitmapImageRep(cgImage: image)
  let props: [NSBitmapImageRep.PropertyKey: Any] = type == .jpeg ? [.compressionFactor: 0.92] : [:]
  try! rep.representation(using: type, properties: props)!.write(to: outDir.appendingPathComponent(name))
}
save(cg, "portrait.jpg", .jpeg)

let handler = VNImageRequestHandler(cgImage: cg, options: [:])
let seg = VNGeneratePersonSegmentationRequest()
seg.qualityLevel = .accurate
seg.outputPixelFormat = kCVPixelFormatType_OneComponent8
let faces = VNDetectFaceLandmarksRequest()
try handler.perform([seg, faces])

if let buf = seg.results?.first?.pixelBuffer {
  var mask = CIImage(cvPixelBuffer: buf)
  mask = mask.transformed(by: CGAffineTransform(scaleX: up.extent.width / mask.extent.width,
                                                y: up.extent.height / mask.extent.height))
  let maskCG = ctx.createCGImage(mask, from: CGRect(x: 0, y: 0, width: up.extent.width, height: up.extent.height))!
  save(maskCG, "mask.png", .png)
}

func norm(_ pts: [CGPoint]) -> [[Double]] {
  pts.map { [Double($0.x / SIZE), Double(1 - $0.y / SIZE)] }
}
func center(_ pts: [CGPoint]) -> [Double] {
  let n = CGFloat(max(pts.count, 1))
  let sx = pts.reduce(0) { $0 + $1.x } / n
  let sy = pts.reduce(0) { $0 + $1.y } / n
  return [Double(sx / SIZE), Double(1 - sy / SIZE)]
}

var out: [String: Any] = [:]
if let face = faces.results?.first, let lm = face.landmarks {
  let size = CGSize(width: SIZE, height: SIZE)
  let bb = face.boundingBox
  out["box"] = [Double(bb.minX), Double(1 - bb.maxY), Double(bb.width), Double(bb.height)]
  func add(_ key: String, _ region: VNFaceLandmarkRegion2D?) {
    guard let r = region else { return }
    let pts = r.pointsInImage(imageSize: size)
    out[key] = ["center": center(pts), "points": norm(pts)]
  }
  add("eyeA", lm.leftEye); add("eyeB", lm.rightEye)
  add("pupilA", lm.leftPupil); add("pupilB", lm.rightPupil)
  add("nose", lm.nose); add("noseCrest", lm.noseCrest); add("median", lm.medianLine)
  add("contour", lm.faceContour); add("outerLips", lm.outerLips)
  add("browA", lm.leftEyebrow); add("browB", lm.rightEyebrow)
}
let json = try JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys])
try json.write(to: outDir.appendingPathComponent("landmarks.json"))
print("ok", out.keys.sorted())
