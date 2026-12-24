import CoreMotion
import SwiftUI

/// A value that follows its target like a weight on a spring.
struct Spring {
    var value: Double, target: Double, speed = 0.0
    var stiffness = 120.0, damping = 16.0
    init(_ value: Double, stiffness: Double = 120, damping: Double = 16) { self.value = value; target = value; self.stiffness = stiffness; self.damping = damping }
    mutating func step(_ dt: Double) {
        // Small steps keep it steady even when a frame is late.
        var left = min(dt, 0.1)
        while left > 0 {
            let h = min(left, 1.0 / 240)
            speed += (stiffness * (target - value) - damping * speed) * h
            value += speed * h
            left -= h
        }
    }
    mutating func jump(to v: Double) { value = v; target = v; speed = 0 }
}

/// How the phone is being held, relative to how it has been held for the last few seconds.
@MainActor final class Tilt {
    static let shared = Tilt()
    private let manager = CMMotionManager()
    private var rest: (x: Double, y: Double)?
    private var users = 0
    private(set) var x = 0.0, y = 0.0

    func start() {
        users += 1
        guard users == 1, manager.isDeviceMotionAvailable else { return }
        manager.deviceMotionUpdateInterval = 1.0 / 60
        manager.startDeviceMotionUpdates(to: .main) { [weak self] motion, _ in
            guard let motion else { return }
            let g = motion.gravity
            MainActor.assumeIsolated { self?.take(g.y, g.x) }
        }
    }
    func stop() {
        users = max(0, users - 1)
        if users == 0 { manager.stopDeviceMotionUpdates(); rest = nil; x = 0; y = 0 }
    }
    private func take(_ gx: Double, _ gy: Double) {
        let base = rest ?? (gx, gy)
        // Whatever angle the phone settles at slowly becomes the new straight ahead.
        rest = (base.x + (gx - base.x) * 0.006, base.y + (gy - base.y) * 0.006)
        x += (max(-0.5, min(0.5, gx - base.x)) - x) * 0.18
        y += (max(-0.5, min(0.5, gy - base.y)) - y) * 0.18
    }
}

/// Everything on the dial that moves, moved on a little for each frame.
@MainActor final class DialMotion {
    enum Kind: Int { case call, sleep, free, spot, payment }
    struct Mark { let from, to: Double; let kind: Kind; let power: Double; let delay: Double }
    struct Frame { var tilt = CGSize.zero, lamp = CGSize.zero, hand = 0.0, handOn = 0.0, drawn = 0.0, lap = 0.0, lapGlow = 0.0, marks: [Float] = []
        /// Set while the hand is on its first sweep up from midnight.
        var sweep: Double?
    }

    var marks: [Mark] = []
    /// The kinds the current line is about. The rest step back.
    var lit: Set<Kind>?
    var still = false
    private(set) var isScrubbing = false
    /// Seconds of motion so far. A slow frame counts as a short one, so nothing is skipped while the app is still loading.
    private var clock = 0.0, last: Date?, lapFrom: Double?, spinning = false, started = false
    private var hand = Spring(0, stiffness: 70, damping: 13), now = 0.0, swept = false
    private var pushX = Spring(-0.9, stiffness: 46, damping: 9), pushY = Spring(0.55, stiffness: 46, damping: 9)
    private var powers: [Kind: Spring] = [:]

    func set(now part: Double) { now = part; if swept && !isScrubbing { hand.target = part } }
    func scrub(to part: Double) { isScrubbing = true; hand.stiffness = 420; hand.damping = 38; hand.target = part }
    func letGo() { isScrubbing = false; hand.stiffness = 70; hand.damping = 11; hand.target = now }
    func push(x: Double, y: Double) { pushX.target = x; pushY.target = y }
    /// A small tap from behind, when the line changes.
    func nudge() { guard !still else { return }; pushY.speed += 0.9; pushX.speed -= 0.35 }
    /// Sends one lap of light round the rim.
    func celebrate() { lapFrom = clock }
    func spin(_ on: Bool) { if on && !spinning { lapFrom = clock }; spinning = on }

    func frame(at date: Date, ready: Bool) -> Frame {
        // Until the metal is there, the middle stays empty too, so nothing jumps.
        guard ready else { last = date; var empty = Frame(); empty.sweep = 0; return empty }
        let dt = last.map { min(max(0, date.timeIntervalSince($0)), 0.05) } ?? 0
        last = date
        clock += dt
        if !started {
            started = true
            if still { swept = true; hand.jump(to: now); pushX.jump(to: 0); pushY.jump(to: 0) } else { lapFrom = clock + 0.15; pushX.target = 0; pushY.target = 0 }
        }
        let t = still ? 10 : clock
        pushX.step(dt); pushY.step(dt)

        var f = Frame()
        // The hand sweeps up from midnight once, then only follows.
        if swept { hand.step(dt) } else {
            let k = min(max((t - 0.35) / 1.35, 0), 1), eased = k < 0.5 ? 4 * k * k * k : 1 - pow(-2 * k + 2, 3) / 2
            hand.jump(to: now * eased)
            if k >= 1 { swept = true }
        }
        f.hand = hand.value
        f.sweep = swept ? nil : hand.value
        f.handOn = min(max((t - 0.2) / 0.3, 0), 1)
        f.drawn = min(max(t / 1.15, 0), 1) * 1.03

        let sway = still ? 0 : 1.0
        let gx = still ? 0 : Tilt.shared.x, gy = still ? 0 : Tilt.shared.y
        f.tilt = CGSize(width: -gx * 0.42 + sin(clock * 0.47) * 0.026 * sway + pushX.value, height: gy * 0.42 + cos(clock * 0.36) * 0.032 * sway + pushY.value)
        f.lamp = CGSize(width: gy * 1.9 + sin(clock * 0.21) * 0.16 * sway + pushY.value * 1.4, height: -gx * 1.7 + cos(clock * 0.17) * 0.12 * sway - pushX.value * 1.2)

        if let from = lapFrom {
            let k = (clock - from) / 1.25
            if k >= 0 {
                f.lap = k.truncatingRemainder(dividingBy: 1)
                f.lapGlow = spinning ? min(1, k * 4) : max(0, min(1, k * 5)) * max(0, min(1, (1.12 - k) * 5))
                if k > 1.15 && !spinning { lapFrom = nil }
            }
        }
        for kind in [Kind.call, .sleep, .free, .spot, .payment] {
            var s = powers[kind] ?? Spring(1, stiffness: 60, damping: 15)
            s.target = lit.map { $0.contains(kind) ? 1 : 0.30 } ?? 1
            s.step(dt)
            powers[kind] = s
        }
        for m in marks {
            let k = min(max((t - 0.45 - m.delay) / 0.6, 0), 1), eased = 1 - pow(1 - k, 3)
            f.marks += [Float(m.from), Float(m.to), Float(m.kind.rawValue), Float(m.power * (powers[m.kind]?.value ?? 1)), Float(eased)]
        }
        return f
    }
}
