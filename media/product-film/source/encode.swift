// Encodes a JPEG frame sequence + WAV into an H.264/AAC MP4 with macOS AVFoundation (no ffmpeg needed).
// swiftc -O encode.swift -o encode && ./encode <framesDir> <audio.wav> <out.mp4> <width> <height> [fps] [videoBitrate]
import AVFoundation
import CoreImage
import Foundation
import ImageIO

let a = CommandLine.arguments
guard a.count >= 6 else { print("usage: encode framesDir audio.wav out.mp4 width height [fps] [bitrate]"); exit(2) }
let framesDir = URL(fileURLWithPath: a[1]), audioURL = URL(fileURLWithPath: a[2]), outURL = URL(fileURLWithPath: a[3])
let width = Int(a[4])!, height = Int(a[5])!
let fps = Int32(a.count > 6 ? a[6] : "30")!
let bitrate = Int(a.count > 7 ? a[7] : "16000000")!

let frames = try FileManager.default.contentsOfDirectory(atPath: framesDir.path).filter { $0.hasPrefix("f") && $0.hasSuffix(".jpg") }.sorted()
guard !frames.isEmpty else { print("no frames"); exit(1) }
try? FileManager.default.removeItem(at: outURL)

let writer = try AVAssetWriter(outputURL: outURL, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true // moov atom at the front: starts playing before fully downloaded

let videoIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264,
  AVVideoWidthKey: width, AVVideoHeightKey: height,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: bitrate,
    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
    AVVideoMaxKeyFrameIntervalKey: Int(fps) * 2,
    AVVideoExpectedSourceFrameRateKey: Int(fps),
    AVVideoAllowFrameReorderingKey: true,
  ],
])
videoIn.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: videoIn, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
])
writer.add(videoIn)

// Audio: decode WAV to PCM and re-encode as AAC-LC 256 kb/s.
let audioAsset = AVURLAsset(url: audioURL)
let audioTrack = audioAsset.tracks(withMediaType: .audio).first!
let reader = try AVAssetReader(asset: audioAsset)
let readerOut = AVAssetReaderTrackOutput(track: audioTrack, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
reader.add(readerOut)
let audioIn = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 256000])
audioIn.expectsMediaDataInRealTime = false
writer.add(audioIn)

guard writer.startWriting() else { print("writer failed: \(String(describing: writer.error))"); exit(1) }
reader.startReading()
writer.startSession(atSourceTime: .zero)

let ctx = CIContext(options: [.workingColorSpace: CGColorSpace(name: CGColorSpace.sRGB)!])
let group = DispatchGroup()
let vq = DispatchQueue(label: "video"), aq = DispatchQueue(label: "audio")
var next = 0
group.enter()
videoIn.requestMediaDataWhenReady(on: vq) {
  while videoIn.isReadyForMoreMediaData {
    if next >= frames.count { videoIn.markAsFinished(); group.leave(); return }
    autoreleasepool {
      let url = framesDir.appendingPathComponent(frames[next])
      guard let src = CGImageSourceCreateWithURL(url as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("bad frame \(frames[next])"); exit(1) }
      var pb: CVPixelBuffer?
      CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
      ctx.render(CIImage(cgImage: img), to: pb!, bounds: CGRect(x: 0, y: 0, width: width, height: height), colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
      adaptor.append(pb!, withPresentationTime: CMTime(value: CMTimeValue(next), timescale: fps))
      next += 1
      if next % 300 == 0 { print("video \(next)/\(frames.count)") }
    }
  }
}
let videoEnd = CMTime(value: CMTimeValue(frames.count), timescale: fps)
group.enter()
audioIn.requestMediaDataWhenReady(on: aq) {
  while audioIn.isReadyForMoreMediaData {
    guard let sb = readerOut.copyNextSampleBuffer(), CMTimeCompare(CMSampleBufferGetPresentationTimeStamp(sb), videoEnd) < 0 else { audioIn.markAsFinished(); group.leave(); return }
    audioIn.append(sb)
  }
}
group.wait()
writer.endSession(atSourceTime: videoEnd)
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
if writer.status != .completed { print("failed: \(String(describing: writer.error))"); exit(1) }
let size = (try FileManager.default.attributesOfItem(atPath: outURL.path)[.size] as? NSNumber)?.intValue ?? 0
print("wrote \(outURL.lastPathComponent): \(frames.count) frames, \(String(format: "%.2f", Double(frames.count) / Double(fps)))s, \(size / 1_000_000) MB")
