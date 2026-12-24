import Metal
import SwiftUI

/// Draws one of the scenes in Scenes.metal.txt. SwiftUI hands it new numbers for every frame.
struct MetalScene: UIViewRepresentable {
    enum Name: String { case dial, bars }
    let name: Name
    let numbers: [Float]
    let list: [Float]

    func makeUIView(context: Context) -> Canvas { Canvas(name) }
    func updateUIView(_ canvas: Canvas, context: Context) { canvas.show(numbers, list) }

    final class Canvas: UIView {
        override class var layerClass: AnyClass { CAMetalLayer.self }
        private var metal: CAMetalLayer { layer as! CAMetalLayer }
        private let name: Name
        private var numbers: [Float] = [], list: [Float] = []
        /// Drops a step when the phone needs too long for a frame, so it stays smooth and cool.
        private var sharpness: CGFloat = 1, slow = 0

        init(_ name: Name) {
            self.name = name
            super.init(frame: .zero)
            isOpaque = false; backgroundColor = .clear; isUserInteractionEnabled = false
            metal.device = Kitchen.shared.device
            metal.pixelFormat = .bgra8Unorm
            metal.colorspace = CGColorSpace(name: CGColorSpace.sRGB)
            metal.isOpaque = false
            metal.maximumDrawableCount = 3
        }
        required init?(coder: NSCoder) { nil }
        override func layoutSubviews() {
            super.layoutSubviews()
            let scale = (window?.screen.nativeScale ?? traitCollection.displayScale) * sharpness
            metal.contentsScale = scale
            let size = CGSize(width: (bounds.width * scale).rounded(), height: (bounds.height * scale).rounded())
            if size.width > 0, size != metal.drawableSize { metal.drawableSize = size; draw() }
        }
        func show(_ numbers: [Float], _ list: [Float]) { self.numbers = numbers; self.list = list; draw() }

        private func draw() {
            let kitchen = Kitchen.shared
            guard let pipe = kitchen.pipes[name], let queue = kitchen.queue, !numbers.isEmpty, metal.drawableSize.width > 1, window != nil,
                  let drawable = metal.nextDrawable(), let buffer = queue.makeCommandBuffer() else { return }
            let pass = MTLRenderPassDescriptor()
            pass.colorAttachments[0].texture = drawable.texture
            pass.colorAttachments[0].loadAction = .clear
            pass.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
            pass.colorAttachments[0].storeAction = .store
            guard let encoder = buffer.makeRenderCommandEncoder(descriptor: pass) else { return }
            let all = [Float(metal.drawableSize.width), Float(metal.drawableSize.height)] + numbers
            let marks = list.isEmpty ? [0, 0, 0, 0, 0] : list
            var count = Int32(list.count)
            encoder.setRenderPipelineState(pipe)
            encoder.setFragmentBytes(all, length: all.count * 4, index: 0)
            encoder.setFragmentBytes(marks, length: marks.count * 4, index: 1)
            encoder.setFragmentBytes(&count, length: 4, index: 2)
            if name == .dial { encoder.setFragmentTexture(kitchen.print, index: 0) }
            encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
            encoder.endEncoding()
            buffer.present(drawable)
            buffer.addCompletedHandler { done in let took = done.gpuEndTime - done.gpuStartTime; Task { @MainActor [weak self] in self?.weigh(took) } }
            buffer.commit()
        }
        private func weigh(_ took: Double) {
            slow = took > 0.0095 ? slow + 1 : 0
            guard slow > 12, sharpness > 0.55 else { return }
            sharpness -= 0.2; slow = 0
            setNeedsLayout()
        }
    }

    /// The parts every scene shares, made once and off the main thread.
    @MainActor @Observable final class Kitchen {
        static let shared = Kitchen()
        @ObservationIgnored let device = MTLCreateSystemDefaultDevice()
        @ObservationIgnored let queue: (any MTLCommandQueue)?
        @ObservationIgnored private(set) var pipes: [Name: any MTLRenderPipelineState] = [:]
        @ObservationIgnored private(set) var print: (any MTLTexture)?
        private(set) var isReady = false
        /// True when the scenes can't be drawn here. Pictures take their place.
        private(set) var gaveUp = false

        private init() {
            queue = device?.makeCommandQueue()
            #if DEBUG
            if ProcessInfo.processInfo.environment["LIFEHUB_FLAT"] != nil { gaveUp = true; return }
            #endif
            guard let device, let file = Bundle.main.url(forResource: "Scenes.metal", withExtension: "txt") else { gaveUp = true; return }
            print = DialPrint.texture(device)
            Task {
                do {
                    let made = try await Self.compile(file, device)
                    pipes = made
                    isReady = true
                } catch { NSLog("LifeHub scene: \(error)"); gaveUp = true }
            }
        }
        private nonisolated static func compile(_ file: URL, _ device: any MTLDevice) async throws -> [Name: any MTLRenderPipelineState] {
            let library = try await device.makeLibrary(source: String(contentsOf: file, encoding: .utf8), options: nil)
            var made: [Name: any MTLRenderPipelineState] = [:]
            for name in [Name.dial, .bars] {
                let plan = MTLRenderPipelineDescriptor()
                plan.vertexFunction = library.makeFunction(name: "corners")
                plan.fragmentFunction = library.makeFunction(name: name.rawValue)
                plan.colorAttachments[0].pixelFormat = .bgra8Unorm
                made[name] = try await device.makeRenderPipelineState(descriptor: plan)
            }
            return made
        }
    }
}

/// The numerals and ticks, printed once at full size.
@MainActor enum DialPrint {
    static func texture(_ device: any MTLDevice) -> (any MTLTexture)? {
        let side = 1400
        guard let context = CGContext(data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: side * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        let unit = Double(side) / 2.08, c = Double(side) / 2
        // Work from the top down, as UIKit does.
        context.translateBy(x: 0, y: Double(side)); context.scaleBy(x: 1, y: -1)
        for i in 0..<96 where ![0, 1, 23].contains(i % 24) {
            let hour = i % 4 == 0, a = Double(i) / 96 * 2 * .pi, r0 = hour ? 0.899 : 0.911, r1 = hour ? 0.945 : 0.931
            context.setStrokeColor(UIColor.white.withAlphaComponent(hour ? 1 : 0.42).cgColor)
            context.setLineWidth(unit * (hour ? 0.0085 : 0.0046))
            context.move(to: CGPoint(x: c + cos(a) * r0 * unit, y: c + sin(a) * r0 * unit)); context.addLine(to: CGPoint(x: c + cos(a) * r1 * unit, y: c + sin(a) * r1 * unit)); context.strokePath()
        }
        UIGraphicsPushContext(context)
        for (text, a) in [("12", -90.0), ("18", 0), ("24", 90), ("6", 180)] {
            let words = NSAttributedString(string: text, attributes: [.font: UIFont.systemFont(ofSize: unit * 0.094, weight: .semibold), .foregroundColor: UIColor.white])
            let box = words.size(), r = 0.923 * unit
            words.draw(at: CGPoint(x: c + cos(a * .pi / 180) * r - box.width / 2, y: c + sin(a * .pi / 180) * r - box.height / 2))
        }
        UIGraphicsPopContext()
        let plan = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: side, height: side, mipmapped: false)
        plan.usage = .shaderRead
        guard let texture = device.makeTexture(descriptor: plan), let data = context.data else { return nil }
        texture.replace(region: MTLRegionMake2D(0, 0, side, side), mipmapLevel: 0, withBytes: data, bytesPerRow: side * 4)
        return texture
    }
}
