import CoreLocation
import MapKit

/// Finds roughly where the phone is, for the weather. Rounded to about 10 km before it is kept or used.
@MainActor final class PlaceFinder: NSObject, @preconcurrency CLLocationManagerDelegate {
    static let shared = PlaceFinder()
    private let manager = CLLocationManager()
    private var waiting: CheckedContinuation<CLLocation?, Never>?
    private var asking: CheckedContinuation<Void, Never>?

    override init() { super.init(); manager.delegate = self; manager.desiredAccuracy = kCLLocationAccuracyThreeKilometers }
    var isOn: Bool { [.authorizedWhenInUse, .authorizedAlways].contains(manager.authorizationStatus) }

    func ask() async -> Bool {
        if manager.authorizationStatus == .notDetermined {
            await withCheckedContinuation { asking = $0; manager.requestWhenInUseAuthorization() }
        }
        if isOn { await update() }
        return isOn
    }
    func update() async {
        guard isOn, waiting == nil else { return }
        guard let found = await withCheckedContinuation({ waiting = $0; manager.requestLocation() }) else { return }
        let rough = CLLocation(latitude: (found.coordinate.latitude * 10).rounded() / 10, longitude: (found.coordinate.longitude * 10).rounded() / 10)
        let near = try? await MKReverseGeocodingRequest(location: found)?.mapItems.first
        Air.place = Air.Place(latitude: String(format: "%.1f", rough.coordinate.latitude), longitude: String(format: "%.1f", rough.coordinate.longitude), name: near?.addressRepresentations?.cityName ?? "")
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined { asking?.resume(); asking = nil }
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) { waiting?.resume(returning: locations.last); waiting = nil }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { waiting?.resume(returning: nil); waiting = nil }
}
