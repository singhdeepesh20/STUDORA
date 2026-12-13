// QC for the encoded MP4s: prints stream facts and extracts frames at given times.
// ./probe <video.mp4> [outDir t1,t2,...]
import AVFoundation
import CoreImage
import Foundation
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let dur = CMTimeGetSeconds(asset.duration)
var info: [String: Any] = ["duration": (dur * 1000).rounded() / 1000]
if let v = asset.tracks(withMediaType: .video).first {
  let d = v.formatDescriptions.first as! CMFormatDescription
  let sub = CMFormatDescriptionGetMediaSubType(d)
  let fourcc = String(bytes: [UInt8((sub >> 24) & 255), UInt8((sub >> 16) & 255), UInt8((sub >> 8) & 255), UInt8(sub & 255)], encoding: .ascii) ?? "?"
  info["video"] = ["codec": fourcc, "size": "\(Int(v.naturalSize.width))x\(Int(v.naturalSize.height))", "fps": v.nominalFrameRate, "kbps": Int(v.estimatedDataRate / 1000), "frames": Int((Double(v.nominalFrameRate) * CMTimeGetSeconds(v.timeRange.duration)).rounded())]
}
if let au = asset.tracks(withMediaType: .audio).first {
  let d = au.formatDescriptions.first as! CMFormatDescription
  let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(d)!.pointee
  info["audio"] = ["sampleRate": asbd.mSampleRate, "channels": asbd.mChannelsPerFrame, "kbps": Int(au.estimatedDataRate / 1000), "aac": asbd.mFormatID == kAudioFormatMPEG4AAC, "duration": (CMTimeGetSeconds(au.timeRange.duration) * 1000).rounded() / 1000]
}
print(String(data: try JSONSerialization.data(withJSONObject: info, options: [.sortedKeys]), encoding: .utf8)!)

if a.count > 3 {
  let outDir = URL(fileURLWithPath: a[2])
  try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
  let gen = AVAssetImageGenerator(asset: asset)
  gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero
  for ts in a[3].split(separator: ",") {
    let t = Double(ts)!
    let img = try gen.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil)
    let url = outDir.appendingPathComponent("enc-\(ts).jpg")
    let dst = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dst, img, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
    CGImageDestinationFinalize(dst)
  }
}
