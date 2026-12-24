import Foundation
import HealthKit

/// Reads steps, movement and sleep from Apple Health. Never writes to it.
enum HealthReader {
    static let store = HKHealthStore()
    private static let types: Set<HKObjectType> = [HKQuantityType(.stepCount), HKQuantityType(.activeEnergyBurned), HKQuantityType(.appleExerciseTime), HKCategoryType(.sleepAnalysis)]

    static func ask() async -> Bool {
        guard HKHealthStore.isHealthDataAvailable() else { return false }
        do { try await store.requestAuthorization(toShare: [], read: types) } catch { return false }
        Store.defaults.set(true, forKey: "health")
        return true
    }
    static var isOn: Bool { Store.defaults.bool(forKey: "health") }

    static func update(days: Int = 8) async {
        guard isOn else { return }
        let calendar = Calendar.current
        let start = calendar.date(byAdding: .day, value: 1 - days, to: calendar.startOfDay(for: .now))!
        async let steps = totals(.stepCount, .count(), from: start)
        async let energy = totals(.activeEnergyBurned, .kilocalorie(), from: start)
        async let exercise = totals(.appleExerciseTime, .minute(), from: start)
        async let nights = sleep(from: start)
        let (s, e, x, n) = await (steps, energy, exercise, nights)
        var result: [String: [String: Any]] = [:]
        for (day, value) in s { result[day, default: [:]]["steps"] = value }
        for (day, value) in e { result[day, default: [:]]["energy"] = value }
        for (day, value) in x { result[day, default: [:]]["exercise"] = value }
        for (day, parts) in n {
            result[day, default: [:]]["sleep"] = Int(parts.reduce(0) { $0 + $1.duration } / 60)
            result[day, default: [:]]["night"] = parts.map { [$0.start.milliseconds, $0.end.milliseconds] }
        }
        guard !result.isEmpty else { return }
        Store.act(["do": "health", "days": result], reload: false)
    }

    static func key(_ date: Date) -> String {
        let p = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
    }

    private static func totals(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, from start: Date) async -> [String: Int] {
        let samples = HKSamplePredicate.quantitySample(type: HKQuantityType(id), predicate: HKQuery.predicateForSamples(withStart: start, end: .now))
        let query = HKStatisticsCollectionQueryDescriptor(predicate: samples, options: .cumulativeSum, anchorDate: start, intervalComponents: DateComponents(day: 1))
        guard let result = try? await query.result(for: store) else { return [:] }
        var found: [String: Int] = [:]
        result.enumerateStatistics(from: start, to: .now) { day, _ in
            if let sum = day.sumQuantity()?.doubleValue(for: unit), sum > 0 { found[key(day.startDate)] = Int(sum) }
        }
        return found
    }

    /// Time asleep, joined where a watch and a phone recorded the same night, filed under the day the person woke up.
    private static func sleep(from start: Date) async -> [String: [DateInterval]] {
        let from = Calendar.current.date(byAdding: .hour, value: -8, to: start)!
        let query = HKSampleQueryDescriptor(predicates: [.categorySample(type: HKCategoryType(.sleepAnalysis), predicate: HKQuery.predicateForSamples(withStart: from, end: .now))], sortDescriptors: [SortDescriptor(\.startDate)])
        guard let samples = try? await query.result(for: store) else { return [:] }
        let asleep = Set(HKCategoryValueSleepAnalysis.allAsleepValues.map(\.rawValue))
        let real = samples.filter { asleep.contains($0.value) }
        let used = real.isEmpty ? samples.filter { $0.value == HKCategoryValueSleepAnalysis.inBed.rawValue } : real
        var joined: [DateInterval] = []
        for s in used where s.endDate > s.startDate {
            if let last = joined.last, s.startDate <= last.end.addingTimeInterval(60) {
                joined[joined.count - 1] = DateInterval(start: last.start, end: max(last.end, s.endDate))
            } else { joined.append(DateInterval(start: s.startDate, end: s.endDate)) }
        }
        // Sleep that ends after 6 pm belongs to the next morning.
        return Dictionary(grouping: joined) { key($0.end.addingTimeInterval(6 * 3600)) }
    }
}
