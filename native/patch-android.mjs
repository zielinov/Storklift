// Poprawki projektu Androida po „npx cap add android” (projekt powstaje na nowo przy każdej budowie na GitHubie):
// uprawnienia, numer wersji, podpis aplikacji, mała ikona powiadomień i natywna kamera (StorkCam).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "android", "app");

// 1. Uprawnienia: powiadomienia (Android 13+), dokładny czas powiadomienia o końcu przerwy, wibracja
const manifestPath = join(app, "src", "main", "AndroidManifest.xml");
let manifest = readFileSync(manifestPath, "utf8");
const perms = ["android.permission.POST_NOTIFICATIONS", "android.permission.SCHEDULE_EXACT_ALARM", "android.permission.VIBRATE", "android.permission.CAMERA", "android.permission.RECORD_AUDIO", "android.permission.MODIFY_AUDIO_SETTINGS"];
for (const p of perms) {
  if (!manifest.includes(`"${p}"`)) manifest = manifest.replace("<application", `<uses-permission android:name="${p}" />\n    <application`);
}
if (!manifest.includes("android.hardware.camera")) manifest = manifest.replace("<application", `<uses-feature android:name="android.hardware.camera" android:required="false" />\n    <application`);
// ekran kamery (nagrywanie natywne, nie zatrzymuje muzyki)
if (!manifest.includes("StorkCamActivity")) manifest = manifest.replace("</application>", `    <activity android:name=".StorkCamActivity" android:exported="false" android:screenOrientation="portrait" android:theme="@style/AppTheme.NoActionBar" />\n    </application>`);
writeFileSync(manifestPath, manifest);

// 2. Wersja: kod = numer budowy na GitHubie, nazwa = wersja aplikacji z index.html (APP_VERSION)
const html = readFileSync(join(here, "..", "index.html"), "utf8");
const ver = (html.match(/APP_VERSION = "([\d.]+)/) || [])[1] || "0.0";
const code = Number(process.env.BUILD_NUMBER || 1);
const gradlePath = join(app, "build.gradle");
let gradle = readFileSync(gradlePath, "utf8");
gradle = gradle.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${ver}"`);

// 3. Podpis: klucz z ustawień repozytorium (GitHub Secrets), nigdy z repozytorium
if (process.env.KS_FILE) {
  gradle = gradle.replace(/android\s*\{/, `android {
    signingConfigs {
        release {
            storeFile file(System.getenv("KS_FILE"))
            storePassword System.getenv("KS_PASS")
            keyAlias "storklift"
            keyPassword System.getenv("KS_PASS")
        }
    }`);
  gradle = gradle.replace(/buildTypes\s*\{\s*release\s*\{/, "buildTypes {\n        release {\n            signingConfig signingConfigs.release");
}
// CameraX do natywnego nagrywania (wtyczka StorkCam)
if (!gradle.includes("androidx.camera:camera-video")) {
  gradle = gradle.replace(/dependencies\s*\{/, `dependencies {
    implementation "androidx.camera:camera-camera2:1.4.1"
    implementation "androidx.camera:camera-lifecycle:1.4.1"
    implementation "androidx.camera:camera-video:1.4.1"
    implementation "androidx.camera:camera-view:1.4.1"`);
}
writeFileSync(gradlePath, gradle);

// Natywna kamera: pliki Java z native/java i rejestracja wtyczki w MainActivity
const javaDir = join(app, "src", "main", "java", "app", "storklift");
mkdirSync(javaDir, { recursive: true });
for (const f of ["StorkCamPlugin.java", "StorkCamActivity.java"]) copyFileSync(join(here, "java", f), join(javaDir, f));
writeFileSync(join(javaDir, "MainActivity.java"), `package app.storklift;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StorkCamPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`);

// 4. Mała ikona powiadomień (biała, na pasku stanu): stoper
const drawable = join(app, "src", "main", "res", "drawable");
mkdirSync(drawable, { recursive: true });
writeFileSync(join(drawable, "ic_stat_storklift.xml"), `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="M9,1h6v2H9z M12,5a8,8 0,1 0,0.001 0z M12,7a6,6 0,1 1,-0.001 0z M11,9h2v4.6l2.7,2.7 -1.4,1.4 -3.3,-3.3z"/>
</vector>
`);
console.log(`Android: wersja ${ver} (${code}), podpis: ${process.env.KS_FILE ? "klucz Storklift" : "testowy"}`);
