# Stips++ for Android

The app is stips.co.il itself (the web version, as in a phone's browser) with the
Stips++ add-on inside it. It doesn't copy or change Stips's site: it opens it, and
adds what the add-on adds.

- **The add-on** is `app/src/main/assets/stips-plus.js`, made by `node tools/build.js`
  from the same files as the browser add-on. It runs in Stips's pages before
  Stips's own scripts, like the add-on. Only stips.co.il gets it.
- **GIFs from the keyboard:** in a text box, the keyboard's GIF button
  (Gboard, Samsung, SwiftKey) puts the GIF in the post. A GIF can also be
  *shared* from GIPHY, Tenor or a browser to **Stips++**.
- **Export** saves files where you choose, and its PDF option opens Android's
  print screen ("Save as PDF").
- Links to other sites open in their apps or the browser. WhatsApp sharing and
  similar links work.
- Its own icon and splash screen, the status bar in the colours of Stips's top
  bar (and of the Stips++ theme), the back button, and a screen for no connection.

Login is Stips's own (username and password), so it works in the app.
Stips's push notifications don't exist in the app (the web version has none on
phones either).

## Build

Needs the Android SDK (platform 35) and JDK 17+ (Android Studio has both).

```powershell
node tools/build.js
```

```powershell
cd android; .\gradlew.bat assembleRelease
```

The APK is `android/app/build/outputs/apk/release/app-release.apk`.

### The signing key

Android installs an update only when it is signed with the same key as before.
The key is `android/signing/stips-plus.jks`, with its password in
`android/signing/stips-plus.properties`. **Keep both** (a copy somewhere safe), and
never share or upload them: whoever has them can publish "updates" of the app.
Without them the build makes an unsigned APK that phones won't install.

## Install on a phone

1. Send `stips-plus-2.0.1.apk` to the phone (or download it there).
2. Open it. Android asks once to allow installing apps from that app (the browser,
   Files, WhatsApp...): allow it, then **Install**.
3. Play Protect may say it doesn't know the app (it isn't from Google Play): **More
   details → Install anyway**.

Stips links can open in the app: Android's settings → Apps → Stips++ → **Open by
default** → add the stips.co.il links.

Stips++ also works in **Firefox for Android** as an add-on (the same as on a computer).
