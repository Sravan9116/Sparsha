# Sparsha Android App (Kotlin + Jetpack Compose)

Native Material 3 Android companion app (`minSdk 26`, MVVM, Hilt, Coroutines/Flow, Retrofit/OkHttp) sharing the exact FastAPI backend and Supabase RLS privacy model.

## Configuration

Set your Supabase project URL and public **anon** key (never the service-role key) in `android/local.properties` or `android/gradle.properties`:

```properties
SPARSHA_SUPABASE_URL=https://your-project-ref.supabase.co
SPARSHA_SUPABASE_ANON_KEY=your-supabase-anon-key
SPARSHA_RELEASE_BASE_URL=https://your-deployed-backend.onrender.com
```

Debug builds point automatically to `http://10.0.2.2:8000` (Android Emulator host loopback).

## Build & Run

### Command Line (`assembleDebug`)
```powershell
cd d:\Sparsha\android
.\gradlew.bat assembleDebug
```
The output APK is generated at `app/build/outputs/apk/debug/app-debug.apk`.

### Android Studio (Emulator)
1. Start the FastAPI backend on port `8000`:
   `uvicorn app.main:app --host 0.0.0.0 --port 8000`
2. Open `d:\Sparsha\android` in Android Studio.
3. Wait for Gradle Sync and launch on an API 26+ Emulator.

### Physical Android Device
1. Enable **USB Debugging** and connect via USB.
2. Forward backend port `8000` to the device:
   `adb reverse tcp:8000 tcp:8000`
   Or update `debug` `BASE_URL` in `app/build.gradle.kts` to your machine's LAN IP, or point to your deployed HTTPS backend URL.
3. For Telugu voice recognition (`te-IN`), ensure Google Speech Services / Telugu voice pack is installed on the device; text input and transcript editing are always available as a fallback.
