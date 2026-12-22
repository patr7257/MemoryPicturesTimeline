import Capacitor
import Foundation
import GoogleCast
import UIKit

// Google Cast for the site inside the app. Names and values are the contract in
// src/lib/cast/protocol.ts. Every Google call runs on the main thread, as the SDK requires.
@objc(MemoriesCastPlugin)
public class MemoriesCastPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MemoriesCastPlugin"
    public let jsName = "MemoriesCast"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "send", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endSession", returnType: CAPPluginReturnPromise)
    ]

    private static let receiverId = "946FD569"
    private static let castNamespace = "urn:x-cast:dk.patrickrobel.memories"
    private static let askedKey = "MemoriesCastAsked"

    private var channel: GCKGenericChannel?
    private weak var channelSession: GCKCastSession?
    // The page counts as connected once messages can be sent, not when the session starts.
    private var channelUp = false
    // The requestSession call that waits for an answer.
    private var pending: CAPPluginCall?
    private var pickerShown = false
    private var appActive = true
    private var devicesInReach = false

    private var context: GCKCastContext { GCKCastContext.sharedInstance() }
    private var asked: Bool { UserDefaults.standard.bool(forKey: Self.askedKey) }

    // Capacitor calls this on the main thread, before the app is active.
    override public func load() {
        if !GCKCastContext.isSharedInstanceInitialized() {
            let options = GCKCastOptions(discoveryCriteria: GCKDiscoveryCriteria(applicationID: Self.receiverId))
            // Looking for devices makes iOS ask for the local network, so never before the first tap.
            options.disableDiscoveryAutostart = !asked
            options.startDiscoveryAfterFirstTapOnCastButton = false
            // The TV plays on by itself: locking the phone suspends the session (the default of
            // suspendSessionsWhenBackgrounded) and must not stop the page.
            options.stopReceiverApplicationWhenEndingSession = false
            options.physicalVolumeButtonsWillControlDeviceVolume = false
            options.disableAnalyticsLogging = true
            GCKCastContext.setSharedInstanceWith(options)
        }
        context.sessionManager.add(self)
        context.discoveryManager.add(self)

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(appDidBecomeActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(appWillResignActive), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(pickerWillShow), name: NSNotification.Name.gckuiCastDialogWillShow, object: nil)
        center.addObserver(self, selector: #selector(pickerDidHide), name: NSNotification.Name.gckuiCastDialogDidHide, object: nil)
    }

    // MARK: - Methods called by the site

    @objc func getState(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(self.state())
        }
    }

    @objc func requestSession(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.channelUp {
                call.resolve(["result": "connected"])
                return
            }
            if self.pending != nil {
                call.resolve(["result": "cancelled"])
                return
            }
            self.pending = call
            UserDefaults.standard.set(true, forKey: Self.askedKey)
            self.context.discoveryManager.startDiscovery()
            self.stateChanged()
            self.waitForDevice(call, checksLeft: 12)
        }
    }

    @objc func send(_ call: CAPPluginCall) {
        guard let message = call.getString("message") else {
            call.reject("message is missing")
            return
        }
        DispatchQueue.main.async {
            guard self.channelUp, let channel = self.channel else {
                call.reject("Not connected")
                return
            }
            var error: GCKError?
            if channel.sendTextMessage(message, error: &error) {
                call.resolve()
            } else {
                call.reject(error?.localizedDescription ?? "The message was not sent")
            }
        }
    }

    @objc func endSession(_ call: CAPPluginCall) {
        // true also stops the page on the TV, for every phone connected to it.
        let stopTv = call.getBool("stopTv") ?? true
        DispatchQueue.main.async {
            self.context.sessionManager.endSessionAndStopCasting(stopTv)
            call.resolve()
        }
    }

    // MARK: - State

    private func state() -> [String: Any] {
        var state: [String: Any] = [
            "asked": asked,
            "available": channelUp || context.discoveryManager.hasDiscoveredDevices,
            "connected": channelUp,
            "deviceName": NSNull()
        ]
        if channelUp, let name = channelSession?.device.friendlyName {
            state["deviceName"] = name
        }
        return state
    }

    private func stateChanged() {
        if channelUp {
            finish("connected")
        }
        notifyListeners("castState", data: state())
    }

    private func finish(_ result: String) {
        pending?.resolve(["result": result])
        pending = nil
    }

    // MARK: - Picking a device

    // Looks twice a second. While iOS shows its permission question the app is not active, and that
    // time does not count.
    private func waitForDevice(_ call: CAPPluginCall, checksLeft: Int) {
        guard pending === call else { return }
        if context.discoveryManager.hasDiscoveredDevices {
            showPicker(call)
            return
        }
        if checksLeft == 0 {
            finish("no_devices")
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            self.waitForDevice(call, checksLeft: self.appActive ? checksLeft - 1 : checksLeft)
        }
    }

    private func showPicker(_ call: CAPPluginCall) {
        pickerShown = false
        context.presentCastDialog()
        // Never leave the site waiting if the SDK could not show its picker.
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
            if !self.pickerShown {
                self.cancelIfIdle(call)
            }
        }
    }

    private func cancelIfIdle(_ call: CAPPluginCall) {
        if pending === call, context.sessionManager.connectionState == .disconnected {
            finish("cancelled")
        }
    }

    @objc private func pickerWillShow() {
        pickerShown = true
    }

    // The picker also closes when a device was picked, so look a moment later.
    @objc private func pickerDidHide() {
        guard let call = pending else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
            self.cancelIfIdle(call)
        }
    }

    // MARK: - The app comes and goes

    @objc private func appDidBecomeActive() {
        appActive = true
        if asked {
            context.discoveryManager.startDiscovery()
        }
        stateChanged()
    }

    @objc private func appWillResignActive() {
        appActive = false
    }

    // MARK: - The channel to the TV page

    private func attach(to session: GCKCastSession) {
        detach()
        let next = GCKGenericChannel(namespace: Self.castNamespace)
        next.delegate = self
        channel = next
        channelSession = session
        session.add(next)
        if next.isConnected {
            channelUp = true
        }
        stateChanged()
    }

    private func detach() {
        if let channel = channel {
            channel.delegate = nil
            channelSession?.remove(channel)
        }
        channel = nil
        channelSession = nil
        channelUp = false
    }
}

extension MemoriesCastPlugin: GCKSessionManagerListener {
    public func sessionManager(_ sessionManager: GCKSessionManager, didStart session: GCKCastSession) {
        attach(to: session)
        // Without a channel this phone cannot use the page: leave, so the site gets an answer. The
        // page is not stopped, someone else may be using it.
        guard let started = channel, !channelUp else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) {
            if self.channel === started, !self.channelUp {
                self.context.sessionManager.endSessionAndStopCasting(false)
            }
        }
    }

    public func sessionManager(_ sessionManager: GCKSessionManager, didResumeCastSession session: GCKCastSession) {
        attach(to: session)
    }

    public func sessionManager(_ sessionManager: GCKSessionManager, didSuspend session: GCKCastSession, with reason: GCKConnectionSuspendReason) {
        detach()
        stateChanged()
    }

    public func sessionManager(_ sessionManager: GCKSessionManager, didEnd session: GCKCastSession, withError error: Error?) {
        detach()
        finish("cancelled")
        stateChanged()
    }

    public func sessionManager(_ sessionManager: GCKSessionManager, didFailToStart session: GCKCastSession, withError error: Error) {
        detach()
        finish("cancelled")
        stateChanged()
    }
}

extension MemoriesCastPlugin: GCKDiscoveryManagerListener {
    public func didUpdateDeviceList() {
        let found = context.discoveryManager.hasDiscoveredDevices
        if found != devicesInReach {
            devicesInReach = found
            stateChanged()
        }
    }
}

extension MemoriesCastPlugin: GCKGenericChannelDelegate {
    public func castChannel(_ channel: GCKGenericChannel, didReceiveTextMessage message: String, withNamespace protocolNamespace: String) {
        notifyListeners("castMessage", data: ["message": message])
    }

    public func castChannelDidConnect(_ channel: GCKGenericChannel) {
        guard channel === self.channel else { return }
        channelUp = true
        stateChanged()
    }

    public func castChannelDidDisconnect(_ channel: GCKGenericChannel) {
        guard channel === self.channel else { return }
        channelUp = false
        stateChanged()
    }
}
