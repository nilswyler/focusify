import Foundation
import CoreAudio

// The synchronous Core Audio callback runs on this serial queue. Never copy a
// buffer or send samples across the queue boundary. Store only timing flags.
private final class Signal {
    let queue = DispatchQueue(label: "org.focusify.level", qos: .userInteractive)
    var tick: UInt64 = 0
    var sound: UInt64 = 0

    func inspect(_ input: UnsafePointer<AudioBufferList>) {
        tick = DispatchTime.now().uptimeNanoseconds
        for buffer in UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: input)) {
            guard let samples = buffer.mData?.assumingMemoryBound(to: Float.self) else { continue }
            for i in 0..<(Int(buffer.mDataByteSize) / MemoryLayout<Float>.size) {
                if abs(samples[i]) > 0.000032 {
                    sound = tick
                    return
                }
            }
        }
    }
}

final class LevelMeter {
    private let signal = Signal()
    private var tap: AudioObjectID = 0
    private var device: AudioObjectID = 0
    private var proc: AudioDeviceIOProcID?

    init?(processes: [AudioObjectID]) {
        guard !processes.isEmpty else { return nil }
        let description = CATapDescription(stereoMixdownOfProcesses: processes)
        description.name = "Focusify sound detection"
        description.isPrivate = true
        description.muteBehavior = .unmuted
        guard AudioHardwareCreateProcessTap(description, &tap) == noErr else { return nil }
        let config: [String: Any] = [
            kAudioAggregateDeviceNameKey: "Focusify sound detection",
            kAudioAggregateDeviceUIDKey: UUID().uuidString,
            kAudioAggregateDeviceIsPrivateKey: true,
            kAudioAggregateDeviceIsStackedKey: false,
            kAudioAggregateDeviceTapAutoStartKey: true,
            kAudioAggregateDeviceTapListKey: [[
                kAudioSubTapUIDKey: description.uuid.uuidString,
                kAudioSubTapDriftCompensationKey: true,
            ]],
        ]
        guard AudioHardwareCreateAggregateDevice(config as CFDictionary, &device) == noErr else { return nil }
        var format = AudioStreamBasicDescription()
        var key = address(kAudioTapPropertyFormat)
        var size = UInt32(MemoryLayout.size(ofValue: format))
        guard AudioObjectGetPropertyData(tap, &key, 0, nil, &size, &format) == noErr,
              format.mFormatID == kAudioFormatLinearPCM,
              format.mFormatFlags & kAudioFormatFlagIsFloat != 0,
              format.mBitsPerChannel == 32 else { return nil }
        let callback = signal
        let result = AudioDeviceCreateIOProcIDWithBlock(&proc, device, signal.queue) { _, input, _, _, _ in
            callback.inspect(input)
        }
        guard result == noErr, AudioDeviceStart(device, proc) == noErr else { return nil }
    }

    func audible() -> Bool? {
        let (tick, sound) = signal.queue.sync { (signal.tick, signal.sound) }
        let now = DispatchTime.now().uptimeNanoseconds
        guard tick > 0, now - tick < 500_000_000 else { return nil }
        return sound > 0 && now - sound < 100_000_000
    }

    deinit {
        if let proc {
            AudioDeviceStop(device, proc)
            AudioDeviceDestroyIOProcID(device, proc)
        }
        if device != 0 { AudioHardwareDestroyAggregateDevice(device) }
        if tap != 0 { AudioHardwareDestroyProcessTap(tap) }
    }
}
