# Ayee'sCube Android APK (Free GitHub Actions Build)

Your web app and PWA continue to work identically—nothing in the PWA build is altered.

## How to Get Your APK (100% Free)

1. Use the **GitHub** button in AI Studio to push/sync this project to a GitHub repository.
2. Open your repository on GitHub and click the **Actions** tab.
3. The **Build Android APK** workflow starts automatically on every push to `main` (you can also click **Run workflow** manually anytime).
4. Once it finishes (~2–3 minutes), download **`AyeesCube-android.apk`** from either:
   - The **Releases** tab on the right side of your GitHub repo (`Latest Android APK`), or
   - The **Artifacts** section at the bottom of the workflow run.
5. Open the downloaded `.apk` on your Android phone and allow installing from your browser/files app when prompted.

## Optional: Signed Release APK (Still Free)

The workflow automatically builds an installable debug APK with zero secrets needed. If you ever want a signed release APK for seamless in-place updates or the Play Store later:

1. Generate a keystore locally using Java `keytool` (free).
2. Add these 4 secrets under **GitHub Repo → Settings → Secrets and variables → Actions**:
   - `ANDROID_KEYSTORE_BASE64` (base64-encoded `.jks`/`.keystore` file)
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. Re-run the workflow—it will automatically sign and attach **`AyeesCube-release.apk`**.

## Built-In "New Update Available" Prompt

- Inside the **Android APK**, the app automatically checks your GitHub Releases (`latest-android`) when opened online (it stays silent on web/PWA, offline, or private repos).
- Whenever a newer push finishes building on GitHub, Android users see a **"New update available"** card with a one-tap **Download APK** button.
- Because the **PWA** uses automatic background updates, web users always receive updates immediately with no prompt or reinstall needed.
- **Tip for seamless in-place updates:** Without signing secrets configured, each GitHub Actions run generates a fresh debug key, so Android may ask you to uninstall the old debug APK before installing a newer one. Adding the free signing secrets above once lets every future update install right over the existing app while keeping saved data.

