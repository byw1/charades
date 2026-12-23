import AVFoundation
import CoreGraphics
import ExpoModulesCore
import UIKit

/// One still of the story, held on screen for a while.
struct StoryFrame: Record {
  /// A file:// URI of a PNG or JPEG, as react-native-view-shot writes them.
  @Field var uri: String = ""
  /// How long this still stays on screen, fade included.
  @Field var durationMs: Double = 0
  /// How long it takes to fade in over the still before it. 0 is a cut.
  @Field var fadeMs: Double = 0
}

struct StoryVideoOptions: Record {
  @Field var width: Int = 1080
  @Field var height: Int = 1920
  @Field var fps: Int = 30
  /// Fills whatever a frame does not cover, as 0xRRGGBB.
  @Field var background: Int = 0x14141A
}

/// Turns a handful of stills into a short MP4 for Instagram and TikTok
/// Stories. JavaScript draws each beat of the animation and captures it; this
/// only blends from one still to the next and writes the file. It runs on the
/// phone with AVFoundation, so nothing is uploaded and no library is added.
public class StoryVideoModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StoryVideo")

    // Expo runs async functions off the main thread, so encoding a few
    // hundred frames does not freeze the screen.
    AsyncFunction("encode") { (frames: [StoryFrame], options: StoryVideoOptions) throws -> String in
      try StoryVideoEncoder(options: options).encode(frames)
    }
  }
}

private final class StoryVideoEncoder {
  private let width: Int
  private let height: Int
  private let fps: Int32
  private let background: CGColor

  init(options: StoryVideoOptions) {
    // H.264 wants even dimensions.
    width = max(2, options.width - options.width % 2)
    height = max(2, options.height - options.height % 2)
    fps = Int32(min(60, max(1, options.fps)))
    let rgb = options.background
    background = CGColor(
      srgbRed: CGFloat((rgb >> 16) & 0xFF) / 255,
      green: CGFloat((rgb >> 8) & 0xFF) / 255,
      blue: CGFloat(rgb & 0xFF) / 255,
      alpha: 1
    )
  }

  func encode(_ frames: [StoryFrame]) throws -> String {
    guard !frames.isEmpty else { throw failure("There are no frames to encode.") }

    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("charades-wrapped-\(UUID().uuidString).mp4")
    let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)

    let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: width,
      AVVideoHeightKey: height,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: 8_000_000,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
      ],
    ])
    input.expectsMediaDataInRealTime = false

    let adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: input,
      sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferCGImageCompatibilityKey as String: true,
        kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
      ]
    )

    guard writer.canAdd(input) else { throw failure("The video writer refused its input.") }
    writer.add(input)
    guard writer.startWriting() else { throw writer.error ?? failure("The video writer would not start.") }
    writer.startSession(atSourceTime: .zero)

    var frameIndex: Int64 = 0
    var previous: CGImage?

    for frame in frames {
      guard let image = loadImage(frame.uri) else { throw failure("Couldn't read a frame of the video.") }
      let count = max(1, Int((frame.durationMs * Double(fps) / 1000).rounded()))
      let fadeCount = previous == nil ? 0 : min(count, Int((frame.fadeMs * Double(fps) / 1000).rounded()))

      for step in 0..<count {
        // Fading frames blend over the last still; the rest are the still itself.
        let alpha: CGFloat = step < fadeCount ? CGFloat(step + 1) / CGFloat(fadeCount + 1) : 1
        let buffer = try render(adaptor: adaptor, under: alpha < 1 ? previous : nil, over: image, alpha: alpha)

        while !input.isReadyForMoreMediaData {
          Thread.sleep(forTimeInterval: 0.005)
        }
        guard adaptor.append(buffer, withPresentationTime: CMTime(value: frameIndex, timescale: fps)) else {
          throw writer.error ?? failure("A frame of the video couldn't be written.")
        }
        frameIndex += 1
      }
      previous = image
    }

    input.markAsFinished()
    let done = DispatchSemaphore(value: 0)
    writer.finishWriting { done.signal() }
    done.wait()

    guard writer.status == .completed else { throw writer.error ?? failure("The video couldn't be finished.") }
    return url.absoluteString
  }

  private func loadImage(_ uri: String) -> CGImage? {
    let path = URL(string: uri)?.isFileURL == true ? URL(string: uri)!.path : uri
    return UIImage(contentsOfFile: path)?.cgImage
  }

  private func render(
    adaptor: AVAssetWriterInputPixelBufferAdaptor,
    under: CGImage?,
    over: CGImage,
    alpha: CGFloat
  ) throws -> CVPixelBuffer {
    var made: CVPixelBuffer?
    if let pool = adaptor.pixelBufferPool {
      CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made)
    }
    if made == nil {
      CVPixelBufferCreate(nil, width, height, kCVPixelFormatType_32BGRA, nil, &made)
    }
    guard let buffer = made else { throw failure("Out of memory for the video.") }

    CVPixelBufferLockBaseAddress(buffer, [])
    defer { CVPixelBufferUnlockBaseAddress(buffer, []) }

    guard let context = CGContext(
      data: CVPixelBufferGetBaseAddress(buffer),
      width: width,
      height: height,
      bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
      space: CGColorSpace(name: CGColorSpace.sRGB)!,
      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
    ) else { throw failure("Couldn't draw a frame of the video.") }

    let bounds = CGRect(x: 0, y: 0, width: width, height: height)
    context.interpolationQuality = .high
    context.setFillColor(background)
    context.fill(bounds)
    if let under {
      context.draw(under, in: fill(under, bounds))
    }
    context.setAlpha(alpha)
    context.draw(over, in: fill(over, bounds))
    return buffer
  }

  /// Scales an image to cover the frame, centred, like a story should.
  private func fill(_ image: CGImage, _ bounds: CGRect) -> CGRect {
    let scale = max(bounds.width / CGFloat(image.width), bounds.height / CGFloat(image.height))
    let size = CGSize(width: CGFloat(image.width) * scale, height: CGFloat(image.height) * scale)
    return CGRect(x: (bounds.width - size.width) / 2, y: (bounds.height - size.height) / 2, width: size.width, height: size.height)
  }

  private func failure(_ message: String) -> Exception {
    Exception(name: "StoryVideoError", description: message, code: "ERR_STORY_VIDEO")
  }
}
