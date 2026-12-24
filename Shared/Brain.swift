import Foundation
import JavaScriptCore

/// Runs the tested logic in brain.js. The app, the widgets and the shortcuts all use this same code.
final class Brain: @unchecked Sendable {
    static let shared = Brain()
    private let lock = NSLock()
    private var engine: JSValue?
    /// iOS closes a widget that uses more than about 30 MB, so there the engine is let go after each use.
    private let keeps = Bundle.main.bundleURL.pathExtension != "appex"

    private func start() -> JSValue? {
        guard let context = JSContext(), let file = Bundle(for: Brain.self).url(forResource: "brain", withExtension: "js"), let source = try? String(contentsOf: file, encoding: .utf8) else { return nil }
        context.evaluateScript(source)
        return context.objectForKeyedSubscript("LifeHub")
    }

    func call(_ name: String, _ arguments: [Any]) -> String? {
        lock.withLock {
            autoreleasepool {
                let running = engine ?? start()
                if keeps { engine = running }
                guard let result = running?.invokeMethod(name, withArguments: arguments), result.isString else { return nil }
                return result.toString()
            }
        }
    }
}

extension Date {
    var milliseconds: Double { (timeIntervalSince1970 * 1000).rounded() }
}
