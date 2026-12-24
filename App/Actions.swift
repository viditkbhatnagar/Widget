import AppIntents
import Foundation
import FoundationModels

@Generable struct MealGuess {
    @Guide(description: "Total energy of everything listed, in kcal", .range(0...4000)) var kcal: Int
    @Guide(description: "Total protein of everything listed, in grams", .range(0...250)) var protein: Int
}

/// Logs a meal. The built-in food table is the more accurate one, so Apple's model on the phone estimates only what isn't in it.
enum Meals {
    static func log(_ what: String) async -> String {
        var action: [String: Any] = ["do": "meal", "what": what]
        if !Store.knows(meal: what), case .available = SystemLanguageModel.default.availability {
            let session = LanguageModelSession(instructions: "Estimate the energy and protein of a meal from a short description. Assume ordinary Indian home or restaurant portions unless amounts are given. Give a realistic middle estimate.")
            // Greedy, so the same meal always gets the same figure
            if let guess = try? await session.respond(to: what, generating: MealGuess.self, options: GenerationOptions(samplingMode: .greedy)).content, guess.kcal > 0 {
                action["kcal"] = guess.kcal
                action["protein"] = guess.protein
            }
        }
        return Store.act(action)
    }
}

struct ReadMessageIntent: AppIntent {
    static let title: LocalizedStringResource = "Read Message"
    static let description = IntentDescription("Notes a payment, bill, SIP or booking from a text message. The message stays on this iPhone and isn’t kept.")
    @Parameter(title: "Message") var message: String?
    @Parameter(title: "Sender") var sender: String?
    static var parameterSummary: some ParameterSummary { Summary("Read \(\.$message) from \(\.$sender)") }
    func perform() async throws -> some IntentResult & ReturnsValue<String> {
        guard let message, !message.isEmpty else { return .result(value: "No message") }
        return .result(value: Store.read(message: message, from: sender ?? ""))
    }
}

struct ReadNotificationIntent: AppIntent {
    static let title: LocalizedStringResource = "Read Notification"
    static let description = IntentDescription("Notes who is waiting for a reply. Only the name, the app and the time are kept, on this iPhone.")
    @Parameter(title: "App") var app: String?
    @Parameter(title: "Title") var from: String?
    @Parameter(title: "Subtitle") var subtitle: String?
    @Parameter(title: "Text") var text: String?
    static var parameterSummary: some ParameterSummary {
        Summary("Read \(\.$text) from \(\.$from) in \(\.$app)") { \.$subtitle }
    }
    func perform() async throws -> some IntentResult & ReturnsValue<String> {
        guard let app, !app.isEmpty else { return .result(value: "No app") }
        return .result(value: Store.read(notification: app, title: from ?? "", subtitle: subtitle ?? "", text: text ?? ""))
    }
}

struct AppReadIntent: AppIntent {
    static let title: LocalizedStringResource = "Mark App as Read"
    static let description = IntentDescription("Clears the messages noted from an app, because you have just looked at them.")
    @Parameter(title: "App") var app: String?
    static var parameterSummary: some ParameterSummary { Summary("Mark \(\.$app) as read") }
    func perform() async throws -> some IntentResult & ReturnsValue<String> {
        guard let app, !app.isEmpty else { return .result(value: "No app") }
        return .result(value: Store.act(["do": "seen-app", "app": app]))
    }
}

struct LogMealIntent: AppIntent {
    static let title: LocalizedStringResource = "Log Meal"
    static let description = IntentDescription("Say what you ate. The iPhone estimates its energy.")
    @Parameter(title: "Meal", requestValueDialog: "What did you eat?") var what: String
    func perform() async throws -> some IntentResult & ProvidesDialog { .result(dialog: "\(await Meals.log(what))") }
}

struct LogCashIntent: AppIntent {
    static let title: LocalizedStringResource = "Log Cash"
    static let description = IntentDescription("Adds something you paid for in cash.")
    @Parameter(title: "Rupees", requestValueDialog: "How much?") var amount: Double
    @Parameter(title: "For", requestValueDialog: "What was it for?") var what: String
    func perform() async throws -> some IntentResult & ProvidesDialog { .result(dialog: "\(Store.act(["do": "cash", "amount": amount, "what": what]))") }
}

struct AddTaskIntent: AppIntent {
    static let title: LocalizedStringResource = "Add Task"
    static let description = IntentDescription("Adds something to do.")
    @Parameter(title: "Task", requestValueDialog: "What do you need to do?") var task: String
    func perform() async throws -> some IntentResult & ProvidesDialog { .result(dialog: "\(Store.act(["do": "task", "title": task]))") }
}

struct LifeHubShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: LogMealIntent(), phrases: ["Log a meal in \(.applicationName)", "Log food in \(.applicationName)"], shortTitle: "Log Meal", systemImageName: "fork.knife")
        AppShortcut(intent: LogCashIntent(), phrases: ["Log cash in \(.applicationName)"], shortTitle: "Log Cash", systemImageName: "banknote")
        AppShortcut(intent: AddTaskIntent(), phrases: ["Add a task in \(.applicationName)"], shortTitle: "Add Task", systemImageName: "checklist")
    }
}
