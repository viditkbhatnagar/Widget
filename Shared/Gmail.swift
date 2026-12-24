import Foundation
import Network

/// The Gmail accounts added in the app.
enum Gmail {
    static var accounts: [String] {
        get { Store.defaults.stringArray(forKey: "gmail") ?? [] }
        set { Store.defaults.set(newValue, forKey: "gmail") }
    }
    /// Returns a problem to show, or nil when it worked.
    static func add(_ address: String, password: String) async -> String? {
        let address = address.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let password = password.replacing(" ", with: "")
        let problem = await read(address, password: password)
        if problem == nil {
            Keychain.save(["password": password], as: "gmail:\(address)")
            if !accounts.contains(address) { accounts.append(address) }
        }
        return problem
    }
    static func remove(_ address: String) {
        Keychain.remove("gmail:\(address)")
        accounts.removeAll { $0 == address }
        Store.act(["do": "mail", "account": address, "waiting": NSNull()])
    }
    static func update(_ address: String) async -> String? {
        guard let saved = Keychain.read("gmail:\(address)")?["password"] else { return nil }
        return await read(address, password: saved)
    }
    private static func read(_ address: String, password: String) async -> String? {
        do {
            let waiting = try await MailReader().read(address, password)
            Store.act(["do": "mail", "account": address, "waiting": waiting.map { ["from": $0.name, "address": $0.address, "subject": $0.subject, "at": $0.date.milliseconds] as [String: Any] }], reload: false)
            return nil
        } catch MailReader.Trouble.refused {
            return "Gmail didn’t accept that. Use the 16-letter app password, not your normal one."
        } catch {
            return "Gmail can’t be reached right now."
        }
    }
}

/// Reads who is waiting for a reply in one inbox. It opens the inbox read-only, so nothing is marked as read,
/// and asks only for senders, subjects and dates, never the message.
actor MailReader {
    enum Trouble: Error { case refused, lost }
    struct Mail { let name, address, subject: String; let date: Date }

    private var line: NWConnection!
    private var buffer = Data()
    private var number = 0

    func read(_ address: String, _ password: String, host: NWEndpoint.Host = "imap.gmail.com", port: NWEndpoint.Port = 993, secure: Bool = true) async throws -> [Mail] {
        let line = NWConnection(host: host, port: port, using: secure ? .tls : .tcp)
        self.line = line
        // Gives up after 20 seconds, however slow the network is.
        let limit = Task { try await Task.sleep(for: .seconds(20)); line.cancel() }
        defer { limit.cancel(); line.cancel() }
        line.start(queue: .global(qos: .utility))
        _ = try await untilLine { $0.hasPrefix("* OK") }
        func quoted(_ s: String) -> String { "\"" + s.replacing("\\", with: "\\\\").replacing("\"", with: "\\\"") + "\"" }
        guard try await send("LOGIN \(quoted(address)) \(quoted(password))").ok else { throw Trouble.refused }
        guard try await send("EXAMINE INBOX").ok else { throw Trouble.lost }
        // Gmail's own search: unread, from the last three days, not promotions or notifications.
        let search = "UID SEARCH X-GM-RAW \(quoted("in:inbox is:unread newer_than:3d category:primary"))"
        let ids = try await send(search).text.split(separator: "\r\n").first { $0.hasPrefix("* SEARCH") }?.split(separator: " ").dropFirst(2).suffix(40) ?? []
        guard !ids.isEmpty else { return [] }
        let answer = try await send("UID FETCH \(ids.joined(separator: ",")) (ENVELOPE BODY.PEEK[HEADER.FIELDS (LIST-UNSUBSCRIBE AUTO-SUBMITTED PRECEDENCE)])").text
        _ = try? await send("LOGOUT")
        return Self.parse(answer).filter { $0.address != address }
    }

    private func send(_ command: String) async throws -> (ok: Bool, text: String) {
        number += 1
        let tag = "a\(number)"
        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
            line.send(content: Data("\(tag) \(command)\r\n".utf8), completion: .contentProcessed { $0 == nil ? done.resume() : done.resume(throwing: Trouble.lost) })
        }
        let text = try await untilLine { $0.hasPrefix("\(tag) ") }
        return (text.components(separatedBy: "\r\n").last { $0.hasPrefix(tag) }?.hasPrefix("\(tag) OK") ?? false, text)
    }
    private func untilLine(_ isLast: @escaping (String) -> Bool) async throws -> String {
        while true {
            if let text = String(data: buffer, encoding: .utf8) ?? String(data: buffer, encoding: .isoLatin1), text.hasSuffix("\r\n"), text.components(separatedBy: "\r\n").contains(where: isLast) {
                buffer = Data()
                return text
            }
            let more: Data = try await withCheckedThrowingContinuation { done in
                line.receive(minimumIncompleteLength: 1, maximumLength: 1 << 16) { data, _, _, error in
                    if let data, !data.isEmpty { done.resume(returning: data) } else { done.resume(throwing: error ?? Trouble.lost) }
                }
            }
            buffer.append(more)
        }
    }

    // MARK: Reading the answer

    indirect enum Part { case text(String), list([Part]), none }

    static func parse(_ answer: String) -> [Mail] {
        var found: [Mail] = []
        for piece in answer.components(separatedBy: "\r\n* ").dropFirst(answer.hasPrefix("* ") ? 0 : 1) {
            guard let start = piece.range(of: "ENVELOPE ") else { continue }
            var scan = Scanner(text: Array(piece[start.upperBound...].utf8))
            guard case .list(let fields) = scan.part(), fields.count >= 3 else { continue }
            let rest = scan.remaining.lowercased()
            if rest.contains("list-unsubscribe:") || rest.contains("precedence: bulk") || (rest.contains("auto-submitted:") && !rest.contains("auto-submitted: no")) { continue }
            guard case .list(let senders) = fields[2], case .list(let sender)? = senders.first, sender.count >= 4 else { continue }
            func text(_ p: Part) -> String { if case .text(let s) = p { decode(s) } else { "" } }
            let address = "\(text(sender[2]))@\(text(sender[3]))".lowercased()
            if address.contains(/^(no-?reply|do-?not-?reply|notif|alert|mailer|news|info@|support@|billing|updates?@|hello@|team@)/) { continue }
            found.append(Mail(name: text(sender[0]), address: address, subject: text(fields[1]), date: date(text(fields[0]))))
        }
        return found
    }

    private struct Scanner {
        let text: [UInt8]
        var at = 0
        init(text: [UInt8]) { self.text = text }
        var remaining: String { String(decoding: text[min(at, text.count)...], as: UTF8.self) }
        mutating func part() -> Part {
            while at < text.count, text[at] == 32 { at += 1 }
            guard at < text.count else { return .none }
            switch text[at] {
            case 40: // (
                at += 1
                var items: [Part] = []
                while at < text.count, text[at] != 41 {
                    let before = at
                    items.append(part())
                    while at < text.count, text[at] == 32 { at += 1 }
                    if at == before { break }
                }
                at += 1
                return .list(items)
            case 34: // "
                at += 1
                var out: [UInt8] = []
                while at < text.count, text[at] != 34 {
                    if text[at] == 92, at + 1 < text.count { at += 1 }
                    out.append(text[at]); at += 1
                }
                at += 1
                return .text(String(decoding: out, as: UTF8.self))
            case 123: // {n} and then n bytes
                let end = text[at...].firstIndex(of: 125) ?? text.count - 1
                let count = Int(String(decoding: text[(at + 1)..<end], as: UTF8.self)) ?? 0
                let from = min(end + 3, text.count), to = min(from + count, text.count)
                at = to
                return .text(String(decoding: text[from..<to], as: UTF8.self))
            default:
                let from = at
                while at < text.count, ![32, 40, 41].contains(text[at]) { at += 1 }
                let word = String(decoding: text[from..<at], as: UTF8.self)
                return word.uppercased() == "NIL" ? .none : .text(word)
            }
        }
    }

    /// Turns "=?UTF-8?B?...?=" into plain text.
    static func decode(_ text: String) -> String {
        text.replacing(/\?=\s+=\?/, with: "?==?").replacing(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/) { match in
            let encoding = String(match.1).lowercased().hasPrefix("iso-8859") ? String.Encoding.isoLatin1 : .utf8
            if match.2.lowercased() == "b" { return Data(base64Encoded: String(match.3)).flatMap { String(data: $0, encoding: encoding) } ?? "" }
            var bytes: [UInt8] = []
            let source = Array(match.3.utf8)
            var i = 0
            while i < source.count {
                if source[i] == 61, i + 2 < source.count, let byte = UInt8(String(decoding: source[(i + 1)...(i + 2)], as: UTF8.self), radix: 16) { bytes.append(byte); i += 3 }
                else { bytes.append(source[i] == 95 ? 32 : source[i]); i += 1 }
            }
            return String(data: Data(bytes), encoding: encoding) ?? ""
        }
    }
    static func date(_ text: String) -> Date {
        let reader = DateFormatter()
        reader.locale = Locale(identifier: "en_US_POSIX")
        let clean = text.replacing(/\s*\([^)]*\)\s*$/, with: "").replacing(/^\w{3},\s*/, with: "")
        for style in ["d MMM yyyy HH:mm:ss Z", "d MMM yyyy HH:mm Z", "d MMM yyyy HH:mm:ss zzz"] { reader.dateFormat = style; if let d = reader.date(from: clean) { return d } }
        return .now
    }
}
