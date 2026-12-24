import Foundation

// Stand-ins for the parts of the app this test doesn't need
enum Store {
    static let defaults = UserDefaults(suiteName: "lifehub-check")!
    nonisolated(unsafe) static var last: [String: Any] = [:]
    @discardableResult static func act(_ a: [String: Any], reload: Bool = true) -> String { last = a; return "" }
    static func prices(_ kind: String, file: String) -> String { "0" }
    struct Wanted { let funds, stocks: Bool; let missing: Int; let pricesAt: Double }
    static func wanted() -> Wanted? { nil }
    static func reloadWidgets() {}
}
extension Date { var milliseconds: Double { (timeIntervalSince1970 * 1000).rounded() } }

nonisolated(unsafe) var failed = 0
func check(_ what: String, _ ok: Bool, _ detail: Any = "") { print(ok ? "  ok   \(what)" : "  FAIL \(what): \(detail)"); if !ok { failed += 1 } }

final class Pretend: URLProtocol, @unchecked Sendable {
    nonisolated(unsafe) static var answer: (URLRequest) -> (Int, String) = { _ in (500, "") }
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        let (status, body) = Self.answer(request)
        if status == 0 { client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet)); return }
        client?.urlProtocol(self, didReceive: HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(body.utf8)); client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}
URLProtocol.registerClass(Pretend.self)

print("Gmail")
let good = try await MailReader().read("me@example.com", "abcd efgh \"q\\", host: "127.0.0.1", port: 11143, secure: false)
check("finds the three people", good.map(\.name) == ["Priya Nair", "अनिता राव", "José Q"], good.map { "\($0.name) <\($0.address)>" })
check("subjects, also in other alphabets and as a block", good.map(\.subject) == ["Re: Deck for Monday", "बैठक का समय?", "He said \"hi\" (twice)"], good.map(\.subject))
check("the time it was sent", good.first?.date == ISO8601DateFormatter().date(from: "2026-12-24T04:42:13Z"), good.first?.date as Any)
do { _ = try await MailReader().read("me@example.com", "wrong", host: "127.0.0.1", port: 11143, secure: false); check("a wrong password is refused", false) } catch { check("a wrong password is refused", error as? MailReader.Trouble == .refused, error) }
do { let none = try await MailReader().read("empty@example.com", "x", host: "127.0.0.1", port: 11143, secure: false); check("an empty inbox", none.isEmpty) } catch { check("an empty inbox", false, error) }
let started = Date.now
do { _ = try await MailReader().read("silent@example.com", "x", host: "127.0.0.1", port: 11143, secure: false); check("a server that goes quiet", false) } catch { let t = Date.now.timeIntervalSince(started); check("a server that goes quiet is given up on in time (\(Int(t)) s)", t < 22) }

print("Jira")
nonisolated(unsafe) var asked: [URLRequest] = []
Pretend.answer = { r in asked.append(r); return r.url!.query()!.contains("nextPageToken") ? (200, #"{"isLast":true,"issues":[{"id":"3","key":"FC-3","fields":{"duedate":null}}]}"#) : (200, #"{"isLast":false,"nextPageToken":"abc","issues":[{"id":"1","key":"FC-1","fields":{"duedate":"2026-12-20"}},{"id":"2","key":"FC-2","fields":{"duedate":"2026-12-24"}}]}"#) }
var problem = await WorkTool.jira.update(with: ["site": "https://team.atlassian.net/jira/your-work", "email": "a@b.co", "token": " tok "])
check("reads both pages", problem == nil && (Store.last["due"] as? [Any])?.count == 3, Store.last)
check("asks the right address", asked.first?.url?.host() == "team.atlassian.net" && asked.first?.url?.path() == "/rest/api/3/search/jql", asked.first?.url as Any)
check("signs in with email and token", asked.first?.value(forHTTPHeaderField: "Authorization") == "Basic " + Data("a@b.co:tok".utf8).base64EncodedString())
check("only asks for open issues of the owner", asked.first?.url?.query(percentEncoded: false)?.contains("assignee = currentUser() AND statusCategory != Done") == true)
Pretend.answer = { _ in (401, "{}") }; problem = await WorkTool.jira.update(with: ["site": "x.atlassian.net", "email": "", "token": ""]); check("a bad token", problem == "Jira didn’t accept that. Check the details and try again.", problem as Any)
Pretend.answer = { _ in (0, "") }; problem = await WorkTool.jira.update(with: ["site": "x.atlassian.net", "email": "", "token": ""]); check("no internet", problem == "Jira can’t be reached right now.", problem as Any)
Pretend.answer = { _ in (200, "<html>sign in</html>") }; problem = await WorkTool.jira.update(with: ["site": "x.atlassian.net", "email": "", "token": ""]); check("a web page instead of an answer", problem != nil, "none")

print("GitLab, GitHub, Trello")
Pretend.answer = { r in r.value(forHTTPHeaderField: "PRIVATE-TOKEN") == "t" && r.url!.host() == "gitlab.com" ? (200, #"[{"id":1,"state":"pending"},{"id":2,"state":"pending"}]"#) : (401, "") }
problem = await WorkTool.gitlab.update(with: ["site": "", "token": "t"]); check("GitLab counts to-dos", problem == nil && (Store.last["due"] as? [Any])?.count == 2, problem as Any)
Pretend.answer = { r in r.value(forHTTPHeaderField: "Authorization") == "Bearer t" && r.url!.query(percentEncoded: false)!.contains("review-requested:@me") ? (200, #"{"total_count":4,"incomplete_results":false,"items":[]}"#) : (401, "") }
problem = await WorkTool.github.update(with: ["token": "t"]); check("GitHub counts reviews", problem == nil && (Store.last["due"] as? [Any])?.count == 4, problem as Any)
Pretend.answer = { _ in (200, #"[{"id":"a","due":"2026-12-24T19:00:00.000Z","dueComplete":false},{"id":"b","due":null,"dueComplete":false},{"id":"c","due":"2026-12-20T10:00:00.000Z","dueComplete":true}]"#) }
problem = await WorkTool.trello.update(with: ["key": "k", "token": "t"])
let cards = Store.last["due"] as? [Any] ?? []
check("Trello skips finished cards, and late evening in UTC is the next day here", cards.count == 2 && cards.first as? String == "2026-12-25", cards)
for t in WorkTool.allCases { Keychain.remove(t.rawValue) }
UserDefaults().removePersistentDomain(forName: "lifehub-check")
print(failed == 0 ? "All passed" : "\(failed) failed")
exit(failed == 0 ? 0 : 1)
