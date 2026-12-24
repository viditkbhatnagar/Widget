import SwiftUI

/// A week as seven turned metal rods. Tap one to read it, or drag to look round them.
struct RodChart: View {
    struct Rod: Equatable { let label, text: String; let amount: Double; let today: Bool }
    @Environment(\.colorScheme) private var scheme
    @Environment(\.scenePhase) private var phase
    @Environment(\.accessibilityReduceMotion) private var still
    let rods: [Rod]
    @State private var motion = RodMotion()
    @State private var picked: Int?

    private var today: Int { rods.firstIndex(where: \.today) ?? 0 }
    private var shown: Int { picked ?? today }
    private var heights: [Double] { let most = max(rods.map(\.amount).max() ?? 1, 1); return rods.map { $0.amount <= 0 ? 0.02 : 0.08 + 1.42 * $0.amount / most } }

    var body: some View {
        GeometryReader { g in
            if MetalScene.Kitchen.shared.gaveUp { PlainRods(rods: rods, heights: heights) } else {
            TimelineView(.animation(minimumInterval: ProcessInfo.processInfo.isLowPowerModeEnabled ? 1.0 / 30 : 1.0 / 60, paused: phase != .active)) { time in
                let f = motion.frame(at: time.date, still: still, ready: MetalScene.Kitchen.shared.isReady)
                ZStack {
                    MetalScene(name: .bars, numbers: [Float(f.turn), Float(f.lean), Float(f.lamp.width), Float(f.lamp.height), scheme == .dark ? 0 : 1, f.picked, Float(today), Float(f.glow)], list: f.heights)
                    ForEach(rods.indices, id: \.self) { i in
                        Text(rods[i].label).font(.system(size: 13, weight: rods[i].today ? .bold : .medium)).foregroundStyle(i == shown ? Ink.text : Ink.quiet)
                            .position(f.spot((Double(i) - 3) * 0.47, 0, 0.12, in: g.size, down: 20))
                    }
                    if rods.indices.contains(shown) {
                        Text(rods[shown].text).font(.figure(15)).foregroundStyle(rods[shown].today ? Ink.nowText : Ink.text).contentTransition(.numericText()).fixedSize()
                            .position(caption(f, in: g.size)).opacity(f.glow)
                    }
                }
            }
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).onChanged { motion.turn(by: $0.translation.width / g.size.width) }.onEnded { v in
                motion.turn(by: 0)
                if abs(v.translation.width) < 8 { withAnimation(.snappy) { picked = min(6, max(0, Int((v.location.x / g.size.width) * 7))) } }
            })
            }
        }
        .onAppear { motion.heights(heights); motion.pick(shown); Tilt.shared.start() }.onDisappear { Tilt.shared.stop() }
        .onChange(of: rods) { motion.heights(heights) }.onChange(of: shown) { _, i in motion.pick(i) }
        .sensoryFeedback(.selection, trigger: picked)
        .accessibilityElement(children: .ignore).accessibilityLabel(rods.map { "\($0.label), \($0.text)" }.joined(separator: "; "))
    }
    /// Above the chosen rod, and above any neighbour the words would otherwise cover.
    private func caption(_ f: RodMotion.Frame, in size: CGSize) -> CGPoint {
        func top(_ i: Int, _ f: RodMotion.Frame) -> CGPoint { f.spot((Double(i) - 3) * 0.47, Double(f.heights[i]), 0, in: size, down: -15) }
        func fit(_ x: CGFloat) -> CGFloat { min(max(x, half - 14), size.width + 14 - half) }
        let half = CGFloat(rods[shown].text.count) * 5 + 5, resting = RodMotion.Frame(heights: f.heights), x = fit(top(shown, resting).x)
        let under = rods.indices.filter { $0 == shown || abs(top($0, resting).x - x) < half + 20 }
        return CGPoint(x: fit(top(shown, f).x), y: max(8, under.map { top($0, f).y }.min() ?? 8))
    }
}

/// The same week without the 3D, for a phone that can't draw it.
private struct PlainRods: View {
    let rods: [RodChart.Rod], heights: [Double]
    var body: some View {
        HStack(alignment: .bottom, spacing: 0) {
            ForEach(rods.indices, id: \.self) { i in
                VStack(spacing: 8) {
                    if rods[i].today { Text(rods[i].text).font(.figure(13)).foregroundStyle(Ink.nowText).fixedSize() }
                    Capsule().fill(rods[i].today ? Ink.now : Ink.text.opacity(0.75)).frame(width: 14, height: max(14, 110 * heights[i]))
                    Text(rods[i].label).font(.system(size: 13, weight: .medium)).foregroundStyle(Ink.quiet)
                }
                .frame(maxWidth: .infinity)
            }
        }
        .frame(maxHeight: .infinity, alignment: .bottom).padding(.bottom, 8)
    }
}

@MainActor final class RodMotion {
    struct Frame {
        var turn = 0.0, lean = 0.0, lamp = CGSize.zero, picked: Float = 0, glow = 0.0, heights: [Float] = []
        /// Where a point beside the rods lands on the screen. These are the same sums as the shader's.
        func spot(_ x: Double, _ y: Double, _ z: Double, in size: CGSize, down: CGFloat) -> CGPoint {
            let pitch = 0.20 + lean, dist = 7.4, zoom = 7.4 / 1.09
            let fwd = (-sin(turn) * cos(pitch), -sin(pitch), -cos(turn) * cos(pitch)), right = (cos(turn), 0.0, -sin(turn)), up = (-sin(turn) * sin(pitch), cos(pitch), -cos(turn) * sin(pitch))
            let v = (x + fwd.0 * dist, y - 0.70 + fwd.1 * dist, z + fwd.2 * dist)
            func dot(_ a: (Double, Double, Double)) -> Double { a.0 * v.0 + a.1 * v.1 + a.2 * v.2 }
            let k = zoom / dot(fwd)
            return CGPoint(x: (dot(right) * k / (size.width / size.height) + 1) / 2 * size.width, y: (1 - dot(up) * k) / 2 * size.height + down)
        }
    }
    private var clock = 0.0, last: Date?, started = false
    private var tall = (0..<7).map { _ in Spring(0.02, stiffness: 62, damping: 10) }, goal = [Double](repeating: 0.02, count: 7)
    private var yaw = Spring(0.75, stiffness: 40, damping: 9), choice = Spring(0, stiffness: 170, damping: 22), chosen = false

    func heights(_ list: [Double]) { goal = (0..<7).map { list.indices.contains($0) ? list[$0] : 0.02 } }
    func pick(_ i: Int) { if chosen { choice.target = Double(i) } else { choice.jump(to: Double(i)); chosen = true } }
    func turn(by share: Double) { yaw.target = max(-0.7, min(0.7, share * 1.6)) }

    func frame(at date: Date, still: Bool, ready: Bool) -> Frame {
        guard ready else { last = date; return Frame(heights: [Float](repeating: 0.02, count: 7)) }
        let dt = last.map { min(max(0, date.timeIntervalSince($0)), 0.05) } ?? 0
        last = date
        clock += dt
        if !started { started = true; yaw.target = 0; if still { yaw.jump(to: 0) } }
        let t = clock
        yaw.step(dt); choice.step(dt)
        for i in 0..<7 where still || t > 0.15 + Double(i) * 0.07 { if still { tall[i].jump(to: goal[i]) } else { tall[i].target = goal[i]; tall[i].step(dt) } }
        let sway = still ? 0 : 1.0, gx = still ? 0 : Tilt.shared.x, gy = still ? 0 : Tilt.shared.y
        return Frame(turn: yaw.value + gy * 0.5 + sin(clock * 0.33) * 0.05 * sway, lean: gx * 0.16, lamp: CGSize(width: gy * 1.4 + sin(clock * 0.27) * 0.18 * sway, height: -gx), picked: Float(choice.value), glow: still ? 1 : min(1, max(0, (t - 0.7) / 0.5)), heights: tall.map { Float(max(0.02, $0.value)) })
    }
}
