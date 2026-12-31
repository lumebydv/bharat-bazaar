# Bharat Bazaar for Android

One full-screen activity (`GameActivity.java`) that shows the game packed inside the app. It works without a connection. Android 8 or later.

## Build

You need Java 17 or later, Gradle 8.14 and the Android SDK (platform 36, build tools 36.0.0) with `ANDROID_HOME` set. In the main folder:

    npm install
    npm run apk

The app is then at `android/app/build/outputs/apk/release/app-release.apk`.

## Signing

Android installs an update only if it is signed with the same key as the app already on the device. The key is not in this repository. Put it somewhere safe and write `android/keystore.properties` (git ignores it):

    storeFile=/path/to/bharat-bazaar.jks
    storePassword=...
    keyAlias=bazaar
    keyPassword=...

Without that file the build uses your computer's debug key.

## Google sign-in

The game keeps the save in a private folder of the player's own Google Drive (scope `drive.appdata`). There is no server. Google only allows this for registered apps, so once, in console.cloud.google.com:

1. Make a project and enable the **Google Drive API**.
2. Under **Google Auth Platform**, set up the consent screen (External) and add the scope `https://www.googleapis.com/auth/drive.appdata`. While it is in testing, add the Google accounts that may sign in.
3. Create a client of type **Android** with package name `app.bharatbazaar.game` and the SHA-1 of the signing key (`keytool -list -v -keystore bharat-bazaar.jks`).
4. Google's own guide also asks for a client of type **Web application** in the same project. It can be left with no addresses until there is a web version.

The app needs no change after that. If it goes on the Play Store, Google signs it again with its own key: add a second Android client with the SHA-1 shown in Play Console.

For the web version, create a client of type **Web application**, list the site's address, and put its client ID in `config.json`.

## What the shell does for the page

`window.BazaarApp` has `signIn(quiet)`, which answers through `window.__google(token, error)`, `signOut()`, and `saveFile(name, text)`. Back is sent to `window.__back()`. Notches and the keyboard arrive as the CSS variables `--st --sb --sl --sr`.
