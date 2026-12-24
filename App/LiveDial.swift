import SwiftUI

/// "3:15 pm", for a part of the day.
func clockText(_ part: Double, step: Int) -> String {
    let minutes = Int((part * 1440 / Double(step)).rounded()) * step, hour = (minutes / 60) % 24
    return "\(hour % 12 == 0 ? 12 : hour % 12):\(String(format: "%02d", minutes % 60)) \(hour < 12 ? "am" : "pm")"
}

/// The dial in real 3D. It catches the light as the phone moves, and a finger can take its hand to any time of the day.
struct LiveDial<Middle: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var still
    let screen: HubScreen
    let motion: DialMotion
    var active = true
    /// The part of the day under the finger, or nil once it lets go.
    var scrubbed: (Double?) -> Void = { _ in }
    @ViewBuilder let middle: Middle
    @State private var finger: Double?

    var body: some View {
        GeometryReader { g in
            let size = min(g.size.width, g.size.height)
            if MetalScene.Kitchen.shared.gaveUp { DialView(strip: screen.strip) { middle } } else {
            TimelineView(.animation(minimumInterval: ProcessInfo.processInfo.isLowPowerModeEnabled ? 1.0 / 30 : 1.0 / 60, paused: !active)) { time in
                let f = motion.frame(at: time.date, ready: MetalScene.Kitchen.shared.isReady)
                ZStack {
                    MetalScene(name: .dial, numbers: [f.tilt.width, f.tilt.height, f.lamp.width, f.lamp.height, scheme == .dark ? 0 : 1, f.hand, f.handOn, f.drawn, f.lap, f.lapGlow].map(Float.init), list: f.marks)
                    ZStack {
                        if let part = f.sweep, MetalScene.Kitchen.shared.isReady { Text(clockText(part, step: 1)).font(.figure(35)).foregroundStyle(Ink.text).lineLimit(1).minimumScaleFactor(0.5).transition(.opacity) }
                        else if f.sweep == nil { middle.transition(.blurReplace) }
                    }
                    .animation(.smooth(duration: 0.4), value: f.sweep == nil)
                    .frame(width: size * 0.5, height: size * 0.5)
                        .rotation3DEffect(.radians(f.tilt.height), axis: (0, 1, 0), perspective: 0.3).rotation3DEffect(.radians(-f.tilt.width), axis: (1, 0, 0), perspective: 0.3)
                }
            }
            .frame(width: size, height: size).contentShape(Circle()).gesture(drag(size))
            .position(x: g.size.width / 2, y: g.size.height / 2)
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .onAppear { motion.still = still; load(); Tilt.shared.start() }
        .onDisappear { Tilt.shared.stop() }
        .onChange(of: screen.strip) { load() }
        .sensoryFeedback(.selection, trigger: finger.map { Int($0 * 96) })
        .accessibilityElement(children: .combine)
        .accessibilityHint("Shows your day from midnight to midnight")
    }

    private func load() {
        let s = screen.strip
        var marks = s.sleep.map { DialMotion.Mark(from: $0.from, to: $0.to, kind: .sleep, power: 1, delay: 0) }
        marks += s.calls.map { .init(from: $0.from + 0.001, to: max($0.to - 0.001, $0.from + 0.007), kind: .call, power: $0.to <= s.now ? 0.36 : 1, delay: $0.from * 0.7) }
        if let free = s.free { marks.append(.init(from: free.from + 0.008, to: free.to - 0.006, kind: .free, power: 1, delay: free.from * 0.7)) }
        marks += (s.meals + s.trips).map { .init(from: $0, to: $0, kind: .spot, power: 0.85, delay: $0 * 0.7) }
        marks += s.payments.map { .init(from: $0, to: $0, kind: .payment, power: 0.5, delay: $0 * 0.7) }
        motion.marks = marks
        motion.set(now: s.now)
    }
    /// Dragging near the ring moves the hand. Pressing the middle tips the metal under the finger.
    private func drag(_ size: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { v in
                let c = size / 2, x = (v.location.x - c) / c, y = (v.location.y - c) / c, start = hypot((v.startLocation.x - c) / c, (v.startLocation.y - c) / c)
                motion.push(x: max(-1, min(1, y)) * -0.20, y: max(-1, min(1, x)) * 0.20)
                guard start > 0.48 || finger != nil, hypot(v.translation.width, v.translation.height) > 6 || finger != nil else { return }
                var part = (atan2(y, x) / (2 * .pi) - 0.25).truncatingRemainder(dividingBy: 1)
                if part < 0 { part += 1 }
                // Going past midnight stops there instead of jumping to the other end of the day.
                if let before = finger, abs(part - before) > 0.5 { part = before > 0.5 ? 0.999 : 0 }
                finger = part
                motion.scrub(to: part)
                scrubbed(part)
            }
            .onEnded { _ in
                motion.push(x: 0, y: 0)
                if finger != nil { finger = nil; motion.letGo(); scrubbed(nil) }
            }
    }
}
