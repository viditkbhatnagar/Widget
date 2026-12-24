import Foundation
import JavaScriptCore

/// Runs the tested logic in brain.js. The app, the widgets and the shortcuts all use this same code.
final class Brain: @unchecked Sendable {
    static let shared = Brain()
    private let lock = NSLock()
    private let engine: JSValue?

    private init() {
        let context = JSContext()
        let file = Bundle(for: Brain.self).url(forResource: "brain", withExtension: "js")
        if let file, let source = try? String(contentsOf: file, encoding: .utf8) { context?.evaluateScript(source) }
        engine = context?.objectForKeyedSubscript("LifeHub")
    }

    func call(_ name: String, _ arguments: [Any]) -> String? {
        lock.withLock {
            guard let result = engine?.invokeMethod(name, withArguments: arguments), result.isString else { return nil }
            return result.toString()
        }
    }
}

extension Date {
    var milliseconds: Double { (timeIntervalSince1970 * 1000).rounded() }
}
