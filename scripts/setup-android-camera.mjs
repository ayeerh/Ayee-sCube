import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidMainDir = path.join(root, 'android', 'app', 'src', 'main');
const manifestPath = path.join(androidMainDir, 'AndroidManifest.xml');
const resDir = path.join(androidMainDir, 'res');

if (!fs.existsSync(manifestPath)) {
  console.error('AndroidManifest.xml not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Ensure camera permissions are declared in AndroidManifest.xml (idempotent)
let manifest = fs.readFileSync(manifestPath, 'utf8');
const permissionsToAdd = [
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.CAMERA" />',
  '<uses-feature android:name="android.hardware.camera" android:required="false" />',
  '<uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />',
];

const missingPerms = permissionsToAdd.filter((perm) => !manifest.includes(perm));
if (missingPerms.length > 0) {
  manifest = manifest.replace(
    '</manifest>',
    `    ${missingPerms.join('\n    ')}\n</manifest>`,
  );
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Added camera permissions to AndroidManifest.xml');
}

// 2. Replace default Capacitor launcher icons with proper Adaptive Icons + full-bleed dark fallback PNGs (zero white border)
const icon512 = path.join(root, 'public', 'pwa-512x512.png');
const icon192 = path.join(root, 'public', 'pwa-192x192.png');
const iconFg = path.join(root, 'public', 'android-icon-foreground.png');
const iconMask = path.join(root, 'public', 'pwa-maskable-512x512.png');

if (fs.existsSync(icon512) && fs.existsSync(icon192)) {
  const mipmapDirs = [
    { name: 'mipmap-mdpi', src: icon192 },
    { name: 'mipmap-hdpi', src: icon192 },
    { name: 'mipmap-xhdpi', src: icon192 },
    { name: 'mipmap-xxhdpi', src: icon512 },
    { name: 'mipmap-xxxhdpi', src: icon512 },
  ];

  const fgSource = fs.existsSync(iconFg)
    ? iconFg
    : fs.existsSync(iconMask)
    ? iconMask
    : icon512;

  for (const { name, src } of mipmapDirs) {
    const dir = path.join(resDir, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(src, path.join(dir, 'ic_launcher.png'));
    fs.copyFileSync(src, path.join(dir, 'ic_launcher_round.png'));
    fs.copyFileSync(fgSource, path.join(dir, 'ic_launcher_foreground.png'));
  }

  // Set adaptive icon background color to match Ayee'sCube dark obsidian icon (#0B0D10)
  const bgValuesPath = path.join(resDir, 'values', 'ic_launcher_background.xml');
  fs.mkdirSync(path.dirname(bgValuesPath), { recursive: true });
  fs.writeFileSync(
    bgValuesPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B0D10</color>\n</resources>\n`,
    'utf8',
  );

  // Write API 26+ adaptive icon XMLs so modern Android launchers render edge-to-edge dark squircle/circle without shrinking onto a white plate
  const anyDpiDir = path.join(resDir, 'mipmap-anydpi-v26');
  fs.mkdirSync(anyDpiDir, { recursive: true });
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background" />\n    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');
  console.log("Applied Ayee'sCube adaptive Android launcher icons");
}

// 3. Patch MainActivity.java to request runtime CAMERA permission on Android 6+ so WebView getUserMedia works smoothly
const javaDir = path.join(androidMainDir, 'java');
function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(javaDir);
if (mainActivityPath) {
  const pkgMatch = fs
    .readFileSync(mainActivityPath, 'utf8')
    .match(/package\s+([a-zA-Z0-9_.]+);/);
  const pkg = pkgMatch ? pkgMatch[1] : 'com.ayeescube.cubesolver';

  const patchedActivity = `package ${pkg};

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int CAMERA_PERMISSION_REQUEST_CODE = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Request Android runtime CAMERA permission while keeping Capacitor's BridgeWebChromeClient
        // intact so both live WebView camera scanning and <input type="file"> photo uploads work.
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                    this,
                    new String[]{Manifest.permission.CAMERA},
                    CAMERA_PERMISSION_REQUEST_CODE
            );
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, patchedActivity, 'utf8');
  console.log('Configured runtime camera permission handler in MainActivity.java');
}

// 4. Keep Android versionCode & versionName aligned with GitHub Actions run number
const runNumberRaw = process.env.GITHUB_RUN_NUMBER;
const runNumber = runNumberRaw ? Number.parseInt(runNumberRaw, 10) : NaN;
const appGradlePath = path.join(root, 'android', 'app', 'build.gradle');
if (Number.isInteger(runNumber) && runNumber > 0 && fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  const nextVersionName = `1.0.${runNumber}`;
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${runNumber}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${nextVersionName}"`);
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
  console.log(`Updated Android version to ${nextVersionName} (versionCode ${runNumber})`);
}

