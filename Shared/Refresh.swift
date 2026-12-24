import Foundation

/// Decides what to read again, and when.
enum Refresh {
    private static func due(_ name: String, minutes: Double) -> Bool {
        let key = "read-\(name)", now = Date.now.timeIntervalSince1970
        guard now - Store.defaults.double(forKey: key) > minutes * 60 else { return false }
        Store.defaults.set(now, forKey: key)
        return true
    }

    /// What a widget can afford each time it redraws. Several widgets share one reading.
    static func light() async {
        if due("phone", minutes: 4) { await phone(days: 2) }
        if due("online", minutes: 40) { await online() }
    }
    /// When the app opens, and now and then in the background.
    static func everything(force: Bool = false) async {
        if force || due("phone", minutes: 1) { await phone(days: 8) }
        if force || due("online", minutes: 10) { await online() }
        await PriceReader.update()
        Store.reloadWidgets()
    }

    private static func phone(days: Int) async {
        await CalendarReader.update()
        await HealthReader.update(days: days)
    }
    private static func online() async {
        await withTaskGroup(of: Void.self) { group in
            group.addTask { await Air.update() }
            for address in Gmail.accounts { group.addTask { _ = await Gmail.update(address) } }
            for tool in WorkTool.allCases where tool.isOn { group.addTask { _ = await tool.update() } }
        }
    }
}
