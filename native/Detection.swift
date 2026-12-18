// Use exact identities so a browser or call app still qualifies for ducking.
func isNotificationSource(_ label: String) -> Bool {
    switch label {
    case "com.apple.notificationcenterui", "com.apple.usernoted",
         "com.apple.usernotificationcenter", "notificationcenter", "usernoted":
        return true
    default: return false
    }
}

// Times are monotonic seconds. A video player can stop producing buffers entirely
// in a silent scene. Remember only the matched assertion owners until release.
struct PlaybackHold {
    private var owners: Set<Int32> = []
    private var lastSound: Double?
    private var releasedAt: Double?

    mutating func update(now: Double, output: Bool, audible: Bool?,
                         displayOwners: Set<Int32>, outputFamily: Set<Int32>) -> Bool {
        let wasPlayingVideo = !owners.isEmpty
        owners.formIntersection(displayOwners)
        owners.formUnion(displayOwners.intersection(outputFamily))
        if wasPlayingVideo && owners.isEmpty { releasedAt = now }
        if audible == true {
            lastSound = now
            if now - (releasedAt ?? 0) > 0.3 { releasedAt = nil }
        }
        if !owners.isEmpty { return true }
        guard output else {
            lastSound = nil
            return false
        }
        // No reliable meter (including denied permission) means stream-based ducking.
        guard let audible else { return true }
        if audible { return true }
        // An observed pause can release immediately. For players with no display
        // signal, bridge ordinary pauses in dialogue before the user's resume delay.
        return releasedAt == nil && lastSound.map { now - $0 < 1.8 } == true
    }
}
