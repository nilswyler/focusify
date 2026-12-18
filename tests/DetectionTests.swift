@main
struct DetectionTests {
    static func main() {
        precondition(isNotificationSource("com.apple.notificationcenterui"))
        precondition(isNotificationSource("usernoted"))
        precondition(!isNotificationSource("com.apple.safari"))
        precondition(!isNotificationSource("org.example.notificationcenter"))
        for label in ["com.apple.music", "com.spotify.client", "com.spotify.client.helper",
                      "org.videolan.vlc", "com.apple.quicktimeplayerx"] {
            precondition(OutputSource(label: label, family: [4]).isMedia(displayOwners: []))
        }
        for label in ["com.google.chrome.helper", "com.apple.safari", "org.mozilla.firefox",
                      "com.spotify.client.fake"] {
            let source = OutputSource(label: label, family: [33, 10])
            precondition(!source.isMedia(displayOwners: []))
            precondition(!source.isMedia(displayOwners: [14]))
            precondition(source.isMedia(displayOwners: [10]))
        }
        var hold = PlaybackHold()
        func busy(_ t: Double, _ audible: Bool?, video: Set<Int32> = [10], output: Bool = true) -> Bool {
            hold.update(now: t, output: output, audible: audible, displayOwners: video,
                        outputFamily: output ? [33, 10] : [])
        }
        precondition(busy(0, true))
        precondition(busy(20, false))
        precondition(busy(80, false, output: false))
        precondition(!busy(81, false, video: []))
        precondition(busy(82, true))
        precondition(!busy(82.1, false, video: [11]))
        precondition(busy(82.2, true))
        precondition(busy(82.3, true, video: []))
        precondition(!busy(82.4, false, video: []))
        precondition(busy(83, true, video: []))
        precondition(busy(84, false, video: []))
        precondition(!busy(85, false, video: [11]))
        precondition(busy(86, nil, video: []))
        precondition(!busy(87, nil, output: false))
        precondition(!busy(88, false, video: [11]))
        print("Playback hold tests passed")
    }
}
