# Daily Spark for iPhone

The App Store version of Daily Spark. It wraps the Daily Spark web app (`www/index.html`, Daily Spark v11 copied from the
claude.ai artifact) in a native iPhone shell built with [Capacitor](https://capacitorjs.com), and adds:

- **Native daily reminder**: a local notification at the time you pick, with a different quote every day. No server.
- **Real haptics** on streaks, quizzes and the breathing timer.
- **Works fully offline**: everything (quotes, art, exercises) ships inside the app.
- **Private by design**: no account, no tracking. See `privacy.html`.

## How it gets built (no Mac needed)

GitHub Actions (`.github/workflows/daily-spark-ios.yml`) runs on Apple's macOS machines in the cloud:

1. Every push compiles the app for the iPhone simulator, to prove it builds.
2. Once the four Apple secrets are added, it also signs the app with Apple's cloud signing and uploads it
   to TestFlight, ready to install on your iPhone and later submit to the App Store.

## Updating the app content

When Daily Spark (the web version) changes, copy the newest single-file build (project files `daily-spark/daily-spark-vNN.html`) over `www/index.html` and keep the last line
`<script src="native-bridge.js"></script>` before `</body>`. Push, and a new TestFlight build appears.

## Settings to know

- Bundle ID: `app.dailyspark.ios` (can only be changed before the first upload)
- iPhone only, portrait only, iOS 15+
- Version: `MARKETING_VERSION` in `ios/App/App.xcodeproj/project.pbxproj`. Build number = GitHub run number.
