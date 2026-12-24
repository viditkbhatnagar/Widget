import SwiftUI
import UniformTypeIdentifiers

struct Connection: Identifiable, Hashable {
    let id, name, brings, symbol: String

    static let day = [
        Connection(id: "messages", name: "Texts, WhatsApp and Teams", brings: "Payments, bookings, who’s waiting", symbol: "bubble.left.and.bubble.right"),
        Connection(id: "calendar", name: "Calendars and Reminders", brings: "Every account on this iPhone", symbol: "calendar"),
        Connection(id: "health", name: "Apple Health", brings: "Steps and sleep", symbol: "heart"),
        Connection(id: "holdings", name: "Zerodha", brings: "Shares and funds, priced daily", symbol: "chart.line.uptrend.xyaxis"),
        Connection(id: "weather", name: "Weather and air", brings: "Rain and air quality near you", symbol: "cloud.sun"),
    ]
    static let tools = [
        Connection(id: "gmail", name: "Gmail", brings: "Unread mail, several accounts", symbol: "envelope"),
        Connection(id: "jira", name: "Jira", brings: "Issues assigned to you", symbol: "checklist"),
        Connection(id: "gitlab", name: "GitLab", brings: "Your to-do list", symbol: "chevron.left.forwardslash.chevron.right"),
        Connection(id: "github", name: "GitHub", brings: "Pull requests to review", symbol: "arrow.triangle.pull"),
        Connection(id: "trello", name: "Trello", brings: "Cards you’re on", symbol: "rectangle.split.2x1"),
    ]
    static let all = day + tools

    /// What to show beside it, or nil when it isn't set up.
    @MainActor func state(_ s: HubScreen) -> String? {
        switch id {
        case "messages": s.seen.contains { $0.key == "bank" || $0.key.hasPrefix("app:") } ? "On" : nil
        case "calendar": CalendarReader.isOn ? "On" : nil
        case "health": HealthReader.isOn ? "On" : nil
        case "holdings": s.counts.holdings > 0 ? "\(s.counts.holdings) held" : nil
        case "weather": Air.place != nil ? "On" : nil
        case "gmail": Gmail.accounts.isEmpty ? nil : Gmail.accounts.count == 1 ? "1 account" : "\(Gmail.accounts.count) accounts"
        default: WorkTool(rawValue: id)?.isOn == true ? "On" : nil
        }
    }
}

struct ConnectPage: View {
    @Environment(HubModel.self) private var hub

    var body: some View {
        @Bindable var hub = hub
        NavigationStack(path: $hub.setup) {
            ScrollView {
                VStack(alignment: .leading, spacing: 34) {
                    let on = hub.screen.map { s in Connection.all.filter { $0.state(s) != nil }.count } ?? 0
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline, spacing: 10) { Rolling(text: "\(on)", delay: 0.1).font(.figure(52)); Text("of \(Connection.all.count)").font(.figure(20, .medium)).foregroundStyle(Ink.quiet) }
                        Text("connected").font(.system(size: 20, weight: .medium))
                    }
                    .foregroundStyle(Ink.text).accessibilityElement(children: .combine)
                    if Store.isSample {
                        Part {
                            Quiet("This is a sample day with invented people and amounts.")
                            TextButton("Use my own data") { Store.isSample = false; hub.load(); Task { await hub.refresh(force: true) } }
                            Hairline()
                        }
                    }
                    Part("Your day") { list(Connection.day) }
                    Part("Mail and work tools") { list(Connection.tools) }
                    Part("LifeHub") {
                        row("widgets", "Add the widgets", "Home Screen and Lock Screen", "square.grid.2x2"); Hairline(inset: 40)
                        row("settings", "Settings", "Your hours, what gets mentioned, your data", "gearshape"); Hairline()
                    }
                }
                .padding(.horizontal, 22).padding(.top, 6).padding(.bottom, 40)
            }
            .scrollIndicators(.hidden).background(PageGround()).navigationTitle("Connect").navigationBarTitleDisplayMode(.inline)
            .navigationDestination(for: String.self) { page($0) }
        }
    }
    private func list(_ items: [Connection]) -> some View {
        Rows(items: items) { c in
            let state = hub.screen.flatMap { c.state($0) }
            NavigationLink(value: c.id) { Line(symbol: c.symbol, title: c.name, note: state.flatMap { $0 == "On" ? nil : $0 } ?? c.brings, lamp: state != nil) }.buttonStyle(PressStyle())
        }
    }
    private func row(_ id: String, _ title: String, _ note: String, _ symbol: String) -> some View {
        NavigationLink(value: id) { Line(symbol: symbol, title: title, note: note) }.buttonStyle(PressStyle())
    }

    @ViewBuilder private func page(_ id: String) -> some View {
        switch id {
        case "messages": MessagesSetup()
        case "calendar": CalendarSetup()
        case "health": HealthSetup()
        case "holdings": HoldingsSetup()
        case "weather": WeatherSetup()
        case "gmail": GmailSetup()
        case "widgets": WidgetHelp()
        case "settings": SettingsPage()
        default: if let tool = WorkTool(rawValue: id) { ToolSetup(tool: tool) }
        }
    }
}

/// The frame every setup page shares.
struct SetupFrame<Content: View>: View {
    let title: String, intro: String
    @ViewBuilder let content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 30) {
                Text(intro).font(.system(size: 18, weight: .medium)).lineSpacing(2).foregroundStyle(Ink.text).fixedSize(horizontal: false, vertical: true)
                content
            }
            .padding(.horizontal, 22).padding(.top, 12).padding(.bottom, 40).frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollIndicators(.hidden).background(PageGround()).navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }
}
struct Steps: View {
    var title: String?
    let steps: [LocalizedStringKey]
    init(_ title: String? = nil, _ steps: [LocalizedStringKey]) { self.title = title; self.steps = steps }
    var body: some View {
        Part(title) {
            VStack(alignment: .leading, spacing: 14) {
                ForEach(Array(steps.enumerated()), id: \.offset) { i, step in
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text("\(i + 1)").font(.figure(15)).foregroundStyle(Ink.quiet).frame(width: 18, alignment: .leading)
                        Text(step).font(.system(size: 16)).foregroundStyle(Ink.text).fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 16)
        }
    }
}
struct Field: View {
    let label: String; let example: String; var secret = false; @Binding var text: String
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label).font(.system(size: 13, weight: .medium)).foregroundStyle(Ink.quiet)
            Group { if secret { SecureField("Paste it here", text: $text) } else { TextField(example, text: $text).keyboardType(label == "Email" || label == "Gmail address" ? .emailAddress : .URL) } }
                .font(.system(size: 17)).textInputAutocapitalization(.never).autocorrectionDisabled()
        }
        .padding(.vertical, 13)
    }
}

private struct MessagesSetup: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.openURL) private var openURL
    @State private var name = ""
    @State private var byHand = false
    /// Made and signed on the owner's Mac by install.sh, so it isn't always there.
    private let ready = Bundle.main.url(forResource: "LifeHub", withExtension: "shortcut")

    private struct Heard: Identifiable { let id, when: String }
    private var heard: [Heard] {
        (hub.screen?.seen ?? [:]).compactMap { key, when in key.hasPrefix("app:") ? Heard(id: String(key.dropFirst(4)), when: when ?? "") : nil }.sorted { $0.id < $1.id }
    }

    var body: some View {
        SetupFrame(title: "Texts, WhatsApp and Teams", intro: "A shortcut hands new texts and notifications to LifeHub as they arrive. LifeHub keeps the name, the app and the time, and drops the words.") {
            if !heard.isEmpty { Part("Arriving now") { Rows(items: heard) { Line(symbol: Ink.symbol(app: $0.id), title: $0.id, note: $0.when, lamp: true) } } }
            if let ready {
                ShareLink(item: ready) { Text("Add the shortcut").font(.system(size: 17, weight: .semibold)).foregroundStyle(Ink.page).frame(maxWidth: .infinity).padding(.vertical, 5) }
                    .buttonStyle(.borderedProminent).tint(Ink.text).buttonBorderShape(.capsule).controlSize(.large)
                Steps("What happens next", ["Choose **Shortcuts**, then **Add Shortcut**.", "Open **LifeHub** in the Shortcuts app and tap **Edit**.", "In each of the three boxes, tap the small blue arrow and switch on **Automation**."])
                DisclosureGroup(isExpanded: $byHand) { byHandSteps.padding(.top, 20) } label: { Text("Build it by hand instead").font(.system(size: 16, weight: .medium)).foregroundStyle(Ink.text) }.tint(Ink.quiet)
            } else {
                byHandSteps
                MainButton("Open Shortcuts") { openURL(URL(string: "shortcuts://create-shortcut")!) }
            }
            Part("Group chats") {
                Field(label: "Your name in chats", example: "The name people use for you", text: $name)
                Hairline()
                Quiet("A group message counts only when it mentions you.")
            }
            Part("What LifeHub leaves alone") { Quiet("One-time codes, reactions, promotions and messages from companies. It never replies or sends anything.") }
        }
        .onAppear { name = hub.screen?.settings.ownNames.joined(separator: ", ") ?? "" }
        .onDisappear { hub.act(["do": "settings", "settings": ["ownNames": name.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }]]) }
    }

    private var byHandSteps: some View {
        VStack(alignment: .leading, spacing: 30) {
            Steps("WhatsApp, Teams and mail", [
                "In **Shortcuts**, tap **+**, then **Edit**, **Automation**, **Notification**.",
                "Tap **App** and choose WhatsApp. The small **+** beside it adds Teams, Outlook and others.",
                "Search for **Read Notification** and add the one from LifeHub.",
                "Tap **Text**, then **Select Variable**, then **Notification**. Tap it once more and choose **Body**.",
                "Do the same for **Title** and choose Title, and for **App** and choose App.",
            ])
            Steps("Bank texts", [
                "Make a second shortcut with **Automation**, then **Message**.",
                "Tap **Sender**, change it to **Message**, and type the letter **a**. Every bank text has one.",
                "Add **Read Message** from LifeHub. Set **Message** to Message, then **Content**. Set **Sender** to Message, then **Sender**.",
            ])
            Steps("Clearing what you’ve read", [
                "Make a third with **Automation**, then **App**. Choose WhatsApp, Teams and Messages, and change **Opened** to **Closed**.",
                "Add **Mark App as Read** from LifeHub and set **App** to App.",
            ])
        }
    }
}

private struct CalendarSetup: View {
    @Environment(HubModel.self) private var hub
    @Environment(\.openURL) private var openURL
    @State private var accounts = CalendarReader.accounts()
    @State private var refused = false

    var body: some View {
        SetupFrame(title: "Calendars and Reminders", intro: "LifeHub reads the calendars already on your iPhone: Google, Office, iCloud and any other. It never changes them.") {
            if accounts.isEmpty {
                MainButton("Allow calendars and reminders") {
                    Task {
                        let ok = await CalendarReader.ask()
                        accounts = CalendarReader.accounts()
                        refused = !ok
                        if ok { await hub.refresh(force: true) }
                    }
                }
                if refused { Part { Quiet("Calendars are switched off for LifeHub. Turn on Full Access in Settings."); Hairline(); TextButton("Open Settings") { openURL(URL(string: UIApplication.openSettingsURLString)!) } } }
            }
            ForEach(accounts) { account in
                Part(account.name) {
                    ForEach(Array(account.calendars.enumerated()), id: \.element.id) { i, c in
                        if i > 0 { Hairline() }
                        Toggle(c.name, isOn: Binding(get: { !CalendarReader.hidden.contains(c.id) }, set: { on in
                            if on { CalendarReader.hidden.remove(c.id) } else { CalendarReader.hidden.insert(c.id) }
                            accounts = CalendarReader.accounts()
                            Task { await CalendarReader.update(); hub.load(); Store.reloadWidgets() }
                        }))
                        .font(.system(size: 16)).tint(Ink.on).padding(.vertical, 9)
                    }
                }
            }
            Steps("To add another Google or Office account", ["Open the **Settings** app, then **Apps**, then **Calendar**.", "Tap **Calendar Accounts**, then **Add Account**.", "Sign in and keep **Calendars** and **Reminders** switched on.", "Come back here. Its calendars show up on their own."])
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in accounts = CalendarReader.accounts() }
    }
}

private struct HealthSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var on = HealthReader.isOn
    var body: some View {
        SetupFrame(title: "Apple Health", intro: "LifeHub reads your steps and sleep. It never writes anything to Health.") {
            if on {
                Part { Quiet(hub.screen?.health.steps == nil ? "Connected, but there are no steps for today. If that looks wrong, open Health, tap your picture, then Apps, then LifeHub, and switch everything on." : "Connected. Steps and sleep update through the day.") }
            } else {
                MainButton("Connect Apple Health") { Task { on = await HealthReader.ask(); await hub.refresh(force: true) } }
                Steps("On the next screens", ["Tap **Select All**, scroll down and tap **Continue**.", "Choose **Past 30 Days and Future Data**, then tap **Allow**."])
            }
            Part("Sleep") { Quiet("Without an Apple Watch, your iPhone records sleep only if a Sleep schedule is on in Health.") }
        }
    }
}

private struct HoldingsSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var picking = false
    var body: some View {
        SetupFrame(title: "Zerodha", intro: "Import your holdings once. After that LifeHub gets the official closing prices every evening, from AMFI for funds and from NSE and BSE for shares.") {
            Steps(nil, ["In the **Kite** app, tap your user ID at the bottom right.", "Under **Console**, tap **Portfolio**, then **Holdings**.", "Tap the **XLSX** download and save it to **Files**.", "Come back and tap **Choose the file**."])
            MainButton("Choose the file") { picking = true }
            Part("Keeping it current") { Quiet("When a SIP goes through, the fund house texts you the units, and LifeHub adds them. After you buy or sell shares, import the file again.") }
        }
        .fileImporter(isPresented: $picking, allowedContentTypes: [UTType("org.openxmlformats.spreadsheetml.sheet") ?? .data, .commaSeparatedText, .spreadsheet]) { result in
            if case .success(let url) = result { hub.importHoldings(url) }
        }
    }
}

private struct WeatherSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var on = Air.place != nil
    var body: some View {
        SetupFrame(title: "Weather and air", intro: "LifeHub asks Open-Meteo for the weather and air quality near you. It sends only a rough position, to about 10 km.") {
            if on, let air = hub.screen?.health.air {
                Part { Line(symbol: "aqi.medium", title: air.place.isEmpty ? "Where you are" : air.place, note: air.temp.map { "\(Int($0.rounded()))°" }, value: air.aqi.map { "AQI \($0)" }) }
            } else {
                MainButton("Use my location") { Task { on = await PlaceFinder.shared.ask(); await hub.refresh(force: true) } }
            }
        }
    }
}

private struct GmailSetup: View {
    @Environment(HubModel.self) private var hub
    @State private var accounts = Gmail.accounts
    @State private var address = ""
    @State private var password = ""
    @State private var busy = false
    @State private var problem: String?

    var body: some View {
        SetupFrame(title: "Gmail", intro: "Shows people whose mail you haven’t opened in the last three days. LifeHub reads senders and subjects only, and never marks anything as read.") {
            if !accounts.isEmpty {
                Part("Connected") {
                    Rows(items: accounts.map { Account(id: $0) }, inset: 0) { a in
                        HStack { Text(a.id).font(.system(size: 16)).foregroundStyle(Ink.text); Spacer(); Button("Remove", role: .destructive) { Gmail.remove(a.id); accounts = Gmail.accounts; hub.load() }.font(.system(size: 15)) }.padding(.vertical, 14)
                    }
                }
            }
            Part(accounts.isEmpty ? "Add an account" : "Add another account") {
                Field(label: "Gmail address", example: "you@gmail.com", text: $address)
                Hairline()
                Field(label: "App password", example: "", secret: true, text: $password)
            }
            if let problem { Quiet(problem) }
            MainButton("Connect", busy: busy) {
                busy = true
                Task { problem = await Gmail.add(address, password: password); busy = false; if problem == nil { address = ""; password = "" }; accounts = Gmail.accounts; hub.load() }
            }
            .disabled(address.isEmpty || password.isEmpty)
            Part("What an app password is") {
                Quiet("It’s a 16-letter password that Google makes for one app. You need 2-Step Verification switched on. It stays in this iPhone’s Keychain, and you can cancel it on the same page at any time. Work accounts often don’t allow them.")
                Hairline()
                Link(destination: URL(string: "https://myaccount.google.com/apppasswords")!) { Text("Make one at Google").font(.system(size: 16, weight: .medium)).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 14) }
            }
        }
    }
    private struct Account: Identifiable { let id: String }
}

private struct ToolSetup: View {
    @Environment(HubModel.self) private var hub
    let tool: WorkTool
    @State private var values: [String: String] = [:]
    @State private var on = false
    @State private var busy = false
    @State private var problem: String?

    var body: some View {
        SetupFrame(title: tool.name, intro: "\(Connection.tools.first { $0.id == tool.id }?.brings ?? ""), counted by due date. LifeHub only reads.") {
            if on {
                Part {
                    Quiet(hub.screen?.work.first { $0.id == tool.id }?.text ?? "Connected.")
                    Hairline()
                    Button("Disconnect", role: .destructive) { tool.disconnect(); on = false; hub.load() }.font(.system(size: 16, weight: .medium)).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 14)
                }
            } else {
                Part {
                    Quiet(tool.help.text)
                    Hairline()
                    Link(destination: URL(string: tool.help.link)!) { Text("Open \(tool.name)").font(.system(size: 16, weight: .medium)).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 14) }
                }
                Part("Then paste it here") {
                    ForEach(Array(tool.fields.enumerated()), id: \.element.key) { i, f in
                        if i > 0 { Hairline() }
                        Field(label: f.label, example: f.example, secret: f.secret, text: Binding(get: { values[f.key] ?? "" }, set: { values[f.key] = $0 }))
                    }
                }
                if let problem { Quiet(problem) }
                MainButton("Connect", busy: busy) {
                    busy = true
                    Task { problem = await tool.update(with: values); busy = false; on = tool.isOn; if on { values = [:] }; hub.load(); Store.reloadWidgets() }
                }
                .disabled(tool.fields.contains { (values[$0.key] ?? "").isEmpty && !(tool == .gitlab && $0.key == "site") })
                Quiet("The token stays in this iPhone’s Keychain. LifeHub sends it only to \(tool.name).")
            }
        }
        .onAppear { on = tool.isOn }
    }
}

private struct WidgetHelp: View {
    var body: some View {
        SetupFrame(title: "Add the widgets", intro: "The large one is the best place to start. It shows your whole day at once.") {
            Steps("Home Screen", ["Hold an empty spot until the icons move.", "Tap the button at the top left, then **Add Widget**.", "Search for **LifeHub** and swipe to the large size.", "Tap **Add Widget**, then **Done**."])
            Steps("Lock Screen", ["Hold the Lock Screen, then tap **Customise**.", "Tap **Add Widgets**, or the widgets that are there.", "Choose **LifeHub** and tap the one you like."])
            Part("Siri") { Quiet("Say “Log a meal in LifeHub”, “Log cash in LifeHub” or “Add a task in LifeHub”.") }
        }
    }
}

private struct SettingsPage: View {
    @Environment(HubModel.self) private var hub
    @State private var name = ""
    @State private var accounts = ""
    @State private var deleting = false

    private func set(_ values: [String: Any]) { hub.act(["do": "settings", "settings": values]) }
    private func time(_ key: String, _ value: String) -> Binding<Date> {
        Binding(get: {
            let p = value.split(separator: ":").compactMap { Int($0) }
            return Calendar.current.date(bySettingHour: p.first ?? 10, minute: p.last ?? 0, second: 0, of: .now) ?? .now
        }, set: { let p = Calendar.current.dateComponents([.hour, .minute], from: $0); set([key: String(format: "%02d:%02d", p.hour!, p.minute!)]) })
    }
    private func words(_ text: String) -> [String] { text.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } }

    var body: some View {
        if let s = hub.screen {
            Form {
                Section("Your day") {
                    DatePicker("Work starts", selection: time("dayStarts", s.settings.dayStarts), displayedComponents: .hourAndMinute)
                    DatePicker("Work ends", selection: time("dayEnds", s.settings.dayEnds), displayedComponents: .hourAndMinute)
                    Stepper("Sleep goal: \(String(format: "%g", Double(s.settings.sleepTarget) / 60)) hours", value: Binding(get: { s.settings.sleepTarget }, set: { set(["sleepTarget": $0]) }), in: 300...600, step: 30)
                }
                Section {
                    TextField("Your name", text: $name).onSubmit { set(["ownNames": words(name)]) }
                    TextField("Last 4 digits of your accounts", text: $accounts).keyboardType(.numbersAndPunctuation).onSubmit { set(["ownAccounts": words(accounts)]) }
                } header: { Text("You") } footer: { Text("Your name is used to spot group messages that mention you. Your account endings keep transfers between your own accounts out of spending. Separate several with commas.") }
                Section("Worth mentioning") {
                    ForEach(s.rules) { rule in
                        Toggle(rule.name, isOn: Binding(get: { rule.on }, set: { on in set(["off": on ? s.settings.off.filter { $0 != rule.id } : s.settings.off + [rule.id]]) }))
                    }
                }
                Section("Your data") {
                    Toggle("Show the sample day", isOn: Binding(get: { Store.isSample }, set: { Store.isSample = $0; hub.load() }))
                    ShareLink("Export a copy", item: Store.export())
                    Button("Delete everything in LifeHub", role: .destructive) { deleting = true }
                }
            }
            .tint(Ink.on).scrollContentBackground(.hidden).background(Ink.page).navigationTitle("Settings").navigationBarTitleDisplayMode(.inline)
            .onAppear { name = s.settings.ownNames.joined(separator: ", "); accounts = s.settings.ownAccounts.joined(separator: ", ") }
            .onDisappear { set(["ownNames": words(name), "ownAccounts": words(accounts)]) }
            .confirmationDialog("Delete all payments, meals, tasks and holdings from LifeHub? This can’t be undone.", isPresented: $deleting, titleVisibility: .visible) { Button("Delete everything", role: .destructive) { Store.deleteEverything(); hub.load() } }
        }
    }
}
