// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "MemoriesCast",
    platforms: [.iOS(.v17)],
    products: [
        .library(
            name: "MemoriesCast",
            targets: ["MemoriesCastPlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0"),
        .package(url: "https://github.com/googlecast/google-cast-ios-sdk", exact: "4.8.6")
    ],
    targets: [
        .target(
            name: "MemoriesCastPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
                // The dynamic one carries the images and texts of the device picker. The static one
                // does not, and must never be added next to it.
                .product(name: "GoogleCastDynamic", package: "google-cast-ios-sdk")
            ],
            path: "ios/Sources/MemoriesCastPlugin",
            resources: [.process("PrivacyInfo.xcprivacy")])
    ]
)
