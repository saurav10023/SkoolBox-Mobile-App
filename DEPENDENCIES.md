# SkoolBox Dependencies & Runtime Inventory

This document summarizes everything declared in `package.json` (from `dependencies` and `devDependencies` down through `engines.node`), the exact package versions currently downloaded in `node_modules` / `package-lock.json`, and the native/platform declarations in the repository.

---

## 1. Node.js & Package Manager (`engines.node`)

| Item | Declared (`package.json`) | Installed / Present Locally |
| --- | --- | --- |
| **Node.js** | `>= 22.11.0` (`engines.node`) | `v26.14.0` |
| **npm** | — | `11.21.3` |
| **Lockfile** | — | `package-lock.json` (`lockfileVersion: 3`, **931** resolved package entries excluding root) |
| **Downloaded `node_modules`** | 40 direct packages (20 prod + 20 dev) | **590** top-level entries in `node_modules/` (all 40 direct packages installed) |

---

## 2. Production Dependencies (`dependencies`)

All 20 declared production packages in `package.json` are installed in `node_modules`.

| Package | Declared (`package.json`) | Downloaded (`node_modules`) | Purpose / Notes |
| --- | --- | --- | --- |
| `react` | `19.3.0` | `19.3.0` | Core React library |
| `react-native` | `0.88.1` | `0.88.1` | Core React Native framework |
| `@react-native/new-app-screen` | `0.88.1` | `0.88.1` | Default React Native template screen package |
| `@react-navigation/native` | `^7.5.2` | `7.5.2` | Core navigation container and routing |
| `@react-navigation/native-stack` | `^7.21.1` | `7.21.1` | Native stack navigator |
| `@react-navigation/bottom-tabs` | `^7.22.0` | `7.22.0` | Bottom tab navigator |
| `react-native-screens` | `^4.31.0` | `4.31.0` | Native navigation screen primitives |
| `react-native-safe-area-context` | `^5.11.1` | `5.11.1` | Safe area inset handling |
| `react-native-gesture-handler` | `^3.5.1` | `3.5.1` | Native gesture system |
| `react-native-reanimated` | `^4.8.1` | `4.8.1` | Native-driven animations |
| `react-native-worklets` | `^0.14.1` | `0.14.1` | Worklets runtime (`react-native-worklets/plugin` enabled in `babel.config.js`) |
| `@tanstack/react-query` | `^5.108.5` | `5.108.5` | Server-state fetching, caching, and mutations |
| `axios` | `^1.22.0` | `1.22.0` | HTTP client |
| `react-native-mmkv` | `^4.3.2` | `4.3.2` | High-speed key-value storage |
| `react-native-nitro-modules` | `^0.37.2` | `0.37.2` | Nitro native module runtime (used by `react-native-mmkv` v4) |
| `react-native-keychain` | `^11.0.0` | `11.0.0` | Secure credential/token storage (Keychain / Keystore) |
| `react-native-config` | `^1.7.2` | `1.7.2` | `.env` configuration (`dotenv.gradle` applied in `android/app/build.gradle`) |
| `lucide-react-native` | `^1.88.0` | `1.88.0` | Icon library |
| `react-native-svg` | `^15.16.2` | `15.16.2` | SVG rendering support (required by `lucide-react-native`) |
| `react-native-toast-message` | `^2.5.2` | `2.5.2` | Toast notifications UI |

---

## 3. Development Dependencies (`devDependencies`)

All 20 declared development packages in `package.json` are installed in `node_modules`.

| Package | Declared (`package.json`) | Downloaded (`node_modules`) | Purpose / Notes |
| --- | --- | --- | --- |
| `@react-native-community/cli` | `20.2.0` | `20.2.0` | React Native CLI |
| `@react-native-community/cli-platform-android` | `20.2.0` | `20.2.0` | Android CLI platform commands |
| `@react-native-community/cli-platform-ios` | `20.2.0` | `20.2.0` | iOS CLI platform commands |
| `@react-native/babel-preset` | `0.88.1` | `0.88.1` | React Native Babel preset (`babel.config.js`) |
| `@react-native/eslint-config` | `0.88.1` | `0.88.1` | React Native ESLint config |
| `@react-native/jest-preset` | `0.88.1` | `0.88.1` | React Native Jest preset |
| `@react-native/metro-config` | `0.88.1` | `0.88.1` | Metro bundler config |
| `@react-native/typescript-config` | `0.88.1` | `0.88.1` | Shared TypeScript config (`tsconfig.json`) |
| `@babel/core` | `^7.25.2` | `7.29.17` | Babel compiler core |
| `@babel/preset-env` | `^7.25.3` | `7.29.17` | Babel environment preset |
| `@babel/runtime` | `^7.25.0` | `7.29.17` | Babel modular runtime helpers |
| `babel-plugin-module-resolver` | `^5.0.3` | `5.0.3` | Path alias resolution (`@` -> `./src` in `babel.config.js`) |
| `typescript` | `^6.0.3` | `6.0.3` | TypeScript compiler (`@/*` -> `./src/*` in `tsconfig.json`) |
| `@types/react` | `^19.2.0` | `19.3.3` | TypeScript types for React |
| `@types/jest` | `^29.5.13` | `29.5.14` | TypeScript types for Jest |
| `@types/react-test-renderer` | `^19.1.0` | `19.3.1` | TypeScript types for `react-test-renderer` |
| `eslint` | `^8.19.0` | `8.57.1` | JavaScript/TypeScript linter |
| `prettier` | `2.8.8` | `2.8.8` | Code formatter |
| `jest` | `^29.6.3` | `29.7.0` | Test runner |
| `react-test-renderer` | `19.3.0` | `19.3.0` | React test renderer |

---

## 4. Native & Toolchain Declarations (Outside `package.json`)

### Android (`android/`)
- **Gradle Wrapper** (`android/gradle/wrapper/gradle-wrapper.properties`): `gradle-9.4.1-bin.zip` (`android/.gradle/` cache exists locally).
- **Android Build Config** (`android/build.gradle`):
  - `buildToolsVersion`: `37.0.0`
  - `minSdkVersion`: `24`
  - `compileSdkVersion`: `37`
  - `targetSdkVersion`: `36`
  - `ndkVersion`: `27.1.12297006`
  - `kotlinVersion`: `2.2.0`
  - Classpaths: `com.android.tools.build:gradle`, `com.facebook.react:react-native-gradle-plugin`, `org.jetbrains.kotlin:kotlin-gradle-plugin`
- **App Dependencies & Flags** (`android/app/build.gradle`, `android/gradle.properties`):
  - `com.facebook.react:react-android`
  - `com.facebook.react:hermes-android` (`hermesEnabled=true`)
  - `newArchEnabled=true`, `edgeToEdgeEnabled=true`, `android.useAndroidX=true`
  - `reactNativeArchitectures`: `armeabi-v7a,arm64-v8a,x86,x86_64`

### iOS & Ruby (`Gemfile`, `ios/Podfile`)
- **Ruby / Bundler (`Gemfile`)**:
  - `ruby ">= 2.6.10"`
  - Gems declared: `cocoapods` (`>= 1.13`, `!= 1.15.0`, `!= 1.15.1`), `activesupport` (`>= 6.1.7.5`, `!= 7.1.0`), `xcodeproj` (`< 1.26.0`), `concurrent-ruby` (`< 1.3.4`), `bigdecimal`, `logger`, `benchmark`, `mutex_m`, `nkf`.
- **CocoaPods (`ios/Podfile`)**: Uses React Native autolinking (`use_native_modules!` / `use_react_native!`).
- **Download status**: `.bundle/config` is present, while `Gemfile.lock`, `ios/Podfile.lock`, and `ios/Pods/` are **not** present/downloaded in this workspace.
