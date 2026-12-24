import Foundation

enum Web {
    static func get(_ url: String, headers: [String: String] = [:]) async -> (status: Int, data: Data)? {
        guard let url = URL(string: url) else { return nil }
        var request = URLRequest(url: url, timeoutInterval: 25)
        for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
        guard let (data, response) = try? await URLSession.shared.data(for: request), let http = response as? HTTPURLResponse else { return nil }
        return (http.statusCode, data)
    }
    static func query(_ items: [String: String]) -> String {
        var parts = URLComponents()
        parts.queryItems = items.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) }
        return parts.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B") ?? ""
    }
}

/// The day's official prices: AMFI for funds, NSE and then BSE for shares.
enum PriceReader {
    private static let browser = ["User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"]

    /// Prices come out once a day, in the evening. With `force`, asks again anyway.
    @discardableResult static func update(force: Bool = false) async -> Bool {
        guard let wanted = Store.wanted(), wanted.funds || wanted.stocks else { return false }
        let sinceLast = Date.now.milliseconds - wanted.pricesAt, sinceTry = Date.now.timeIntervalSince1970 - Store.defaults.double(forKey: "read-prices")
        if !force, sinceLast < 5 * 3_600_000 || sinceTry < 45 * 60 { return false }
        Store.defaults.set(Date.now.timeIntervalSince1970, forKey: "read-prices")
        var found = false
        if wanted.funds, let file = await text("https://portal.amfiindia.com/spages/NAVAll.txt", begins: "Scheme Code") {
            found = Store.prices("amfi", file: file) != "0" || found
        }
        if wanted.stocks {
            for day in tradingDays() {
                guard let nse = await text("https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_\(day.short).csv", begins: "SYMBOL") else { continue }
                found = Store.prices("nse", file: nse) != "0" || found
                if (Store.wanted()?.missing ?? 0) > 0, let bse = await text("https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_\(day.long)_F_0000.CSV", begins: "TradDt") { Store.prices("bse", file: bse) }
                break
            }
        }
        return found
    }
    private static func text(_ url: String, begins: String) async -> String? {
        guard let answer = await Web.get(url, headers: browser), answer.status == 200, let text = String(data: answer.data, encoding: .utf8) ?? String(data: answer.data, encoding: .isoLatin1), text.hasPrefix(begins) else { return nil }
        return text
    }
    /// Today once the exchanges have published, then the weekdays before it, in case of a holiday.
    private static func tradingDays() -> [(short: String, long: String)] {
        var india = Calendar(identifier: .gregorian)
        india.timeZone = TimeZone(identifier: "Asia/Kolkata")!
        let first = india.component(.hour, from: .now) >= 18 ? 0 : 1
        return (first..<first + 7).compactMap { back in
            let date = india.date(byAdding: .day, value: -back, to: .now)!
            guard !india.isDateInWeekend(date) else { return nil }
            let p = india.dateComponents([.year, .month, .day], from: date)
            return (String(format: "%02d%02d%04d", p.day!, p.month!, p.year!), String(format: "%04d%02d%02d", p.year!, p.month!, p.day!))
        }
    }
}

/// Weather and air quality from Open-Meteo, for the last place the app found.
enum Air {
    struct Place: Codable { let latitude, longitude, name: String }
    static var place: Place? {
        get { Store.defaults.data(forKey: "place").flatMap { try? JSONDecoder().decode(Place.self, from: $0) } }
        set { Store.defaults.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "place") }
    }

    private struct Forecast: Decodable {
        struct Now: Decodable { let temperature_2m, apparent_temperature: Double? }
        struct Hours: Decodable { let time: [Double]; let precipitation_probability: [Double?] }
        let current: Now?; let hourly: Hours?
    }
    private struct Quality: Decodable { struct Now: Decodable { let us_aqi: Double? }; let current: Now? }

    static func update() async {
        guard let place else { return }
        let spot = ["latitude": place.latitude, "longitude": place.longitude]
        async let weather = Web.get("https://api.open-meteo.com/v1/forecast?" + Web.query(spot.merging(["current": "temperature_2m,apparent_temperature", "hourly": "precipitation_probability", "forecast_hours": "12", "timeformat": "unixtime"]) { a, _ in a }))
        async let air = Web.get("https://air-quality-api.open-meteo.com/v1/air-quality?" + Web.query(spot.merging(["current": "us_aqi"]) { a, _ in a }))
        let forecast = (await weather).flatMap { try? JSONDecoder().decode(Forecast.self, from: $0.data) }
        let quality = (await air).flatMap { try? JSONDecoder().decode(Quality.self, from: $0.data) }
        guard forecast?.current != nil || quality?.current != nil else { return }
        let rain = forecast?.hourly.flatMap { h in zip(h.time, h.precipitation_probability).first { $0.0 > Date.now.timeIntervalSince1970 && ($0.1 ?? 0) >= 60 }?.0 }
        let now: [String: Any] = ["aqi": quality?.current?.us_aqi.map { Int($0) } ?? NSNull(), "temp": forecast?.current?.temperature_2m ?? NSNull(), "feels": forecast?.current?.apparent_temperature ?? NSNull(), "rainFrom": rain.map { $0 * 1000 } ?? NSNull(), "place": place.name, "at": Date.now.milliseconds]
        Store.act(["do": "air", "air": now], reload: false)
    }
}

/// Tokens are kept in the iPhone's Keychain and never leave it, except to sign in to their own service.
enum Keychain {
    private static func query(_ name: String) -> [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "LifeHub", kSecAttrAccount as String: name] }
    static func save(_ value: [String: String], as name: String) {
        remove(name)
        var item = query(name)
        item[kSecValueData as String] = try? JSONEncoder().encode(value)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }
    static func read(_ name: String) -> [String: String]? {
        var item = query(name)
        item[kSecReturnData as String] = true
        var found: AnyObject?
        guard SecItemCopyMatching(item as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
        return try? JSONDecoder().decode([String: String].self, from: data)
    }
    static func remove(_ name: String) { SecItemDelete(query(name) as CFDictionary) }
}

/// Work tools that are read directly, each with a token the person creates.
enum WorkTool: String, CaseIterable, Identifiable {
    case jira, gitlab, github, trello
    var id: String { rawValue }
    var name: String { ["jira": "Jira", "gitlab": "GitLab", "github": "GitHub", "trello": "Trello"][rawValue]! }
    private var noun: String { ["jira": "issue", "gitlab": "to-do", "github": "review", "trello": "card"][rawValue]! }
    var fields: [(key: String, label: String, secret: Bool, example: String)] {
        switch self {
        case .jira: [("site", "Site", false, "yourteam.atlassian.net"), ("email", "Email", false, "you@company.com"), ("token", "API token", true, "")]
        case .gitlab: [("site", "Site", false, "gitlab.com"), ("token", "Access token", true, "")]
        case .github: [("token", "Access token", true, "")]
        case .trello: [("key", "API key", false, ""), ("token", "Token", true, "")]
        }
    }
    var help: (text: String, link: String) {
        switch self {
        case .jira: ("Create an API token in your Atlassian account.", "https://id.atlassian.com/manage-profile/security/api-tokens")
        case .gitlab: ("Create an access token with only the read_api permission.", "https://gitlab.com/-/user_settings/personal_access_tokens")
        case .github: ("Create a token that can only read pull requests.", "https://github.com/settings/personal-access-tokens")
        case .trello: ("Get your key, then use the link beside it to create a token.", "https://trello.com/power-ups/admin")
        }
    }
    var isOn: Bool { Keychain.read(rawValue) != nil }

    private struct Jira: Decodable { struct Issue: Decodable { struct Fields: Decodable { let duedate: String? }; let fields: Fields }; let issues: [Issue]; let nextPageToken: String? }
    private struct GitHub: Decodable { let total_count: Int }
    private struct Card: Decodable { let due: String?; let dueComplete: Bool? }

    /// Returns a problem to show, or nil when it worked.
    func update(with given: [String: String]? = nil) async -> String? {
        guard let saved = given ?? Keychain.read(rawValue) else { return nil }
        let site = (saved["site"] ?? "").replacing(/^https?:\/\//, with: "").replacing(/\/.*$/, with: "").trimmingCharacters(in: .whitespaces).lowercased()
        let token = (saved["token"] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        var due: [Any] = []
        func refused(_ status: Int?) -> String {
            switch status {
            case nil: "\(name) can’t be reached right now."
            case 401, 403: "\(name) didn’t accept that. Check the details and try again."
            case 404: "There’s no \(name) at that address."
            default: "\(name) answered with an error (\(status!))."
            }
        }
        switch self {
        case .jira:
            let auth = Data("\(saved["email"] ?? ""):\(token)".utf8).base64EncodedString()
            var next: String?
            repeat {
                var items = ["jql": "assignee = currentUser() AND statusCategory != Done ORDER BY duedate ASC", "fields": "duedate", "maxResults": "100"]
                if let next { items["nextPageToken"] = next }
                let answer = await Web.get("https://\(site)/rest/api/3/search/jql?" + Web.query(items), headers: ["Authorization": "Basic \(auth)", "Accept": "application/json"])
                guard let answer, answer.status == 200, let page = try? JSONDecoder().decode(Jira.self, from: answer.data) else { return refused(answer?.status) }
                due += page.issues.map { $0.fields.duedate ?? NSNull() as Any }
                next = page.nextPageToken
            } while next != nil && due.count < 500
        case .gitlab:
            let answer = await Web.get("https://\(site.isEmpty ? "gitlab.com" : site)/api/v4/todos?state=pending&per_page=100", headers: ["PRIVATE-TOKEN": token])
            guard let answer, answer.status == 200, let list = try? JSONSerialization.jsonObject(with: answer.data) as? [Any] else { return refused(answer?.status) }
            due = list.map { _ in NSNull() }
        case .github:
            let answer = await Web.get("https://api.github.com/search/issues?" + Web.query(["q": "is:open is:pr review-requested:@me archived:false"]), headers: ["Authorization": "Bearer \(token)", "Accept": "application/vnd.github+json"])
            guard let answer, answer.status == 200, let found = try? JSONDecoder().decode(GitHub.self, from: answer.data) else { return refused(answer?.status) }
            due = (0..<min(found.total_count, 500)).map { _ in NSNull() }
        case .trello:
            let answer = await Web.get("https://api.trello.com/1/members/me/cards?" + Web.query(["fields": "due,dueComplete", "key": saved["key"] ?? "", "token": token]))
            guard let answer, answer.status == 200, let cards = try? JSONDecoder().decode([Card].self, from: answer.data) else { return refused(answer?.status) }
            due = cards.filter { $0.dueComplete != true }.map { $0.due.flatMap(Self.day) ?? NSNull() as Any }
        }
        if given != nil { Keychain.save(saved, as: rawValue) }
        Store.act(["do": "work", "id": rawValue, "name": name, "noun": noun, "due": due], reload: false)
        return nil
    }
    /// Trello gives the moment in UTC. This is the day it falls on here.
    private static func day(_ moment: String) -> String? {
        guard let date = try? Date(moment, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)) else { return nil }
        let p = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
    }
    func disconnect() { Keychain.remove(rawValue); Store.act(["do": "work", "id": rawValue, "name": name, "noun": noun, "due": NSNull()]) }
}
