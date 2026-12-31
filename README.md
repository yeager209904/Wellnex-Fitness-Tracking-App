# Wellnex

Development continues on the `second` branch.

- `frontend/` contains the Expo and React Native app, native Android project, assets, and app dependencies.
- `backend/` contains the Appwrite database provisioning scripts and setup instructions.

## Run the app

From the repository root, copy `frontend/.env.example` to `frontend/.env.local`, then run the following commands.

```sh
cd frontend
npm ci
npx expo start --clear
```

## Set up Appwrite

See [backend setup](backend/README.md) for database provisioning, Google OAuth, and platform registration. The public project settings are already in `frontend/.env.example`. Supply the server API key only in `backend/.env.local`.

From the repository root, run the following command after configuring those local files.

```sh
node --env-file=frontend/.env.local --env-file=backend/.env.local backend/scripts/setup-appwrite.mjs
```

The setup requires Node.js 20.6 or newer. The Appwrite database and four collections have been provisioned in the configured project. Login configuration is deferred.

## Prediction development

The welcome screen offers strength forecasting and goal planning without login. Configure the new forecast endpoint after training and deployment. See [forecast training and API](backend/prediction/README.md). Browser video analysis is available from the prediction screen. Native video analysis remains pending.

Run the dependency-free prediction, planning, and tracking tests with Node.js 22.

```sh
cd frontend
npm run test:prediction
```

The Wellnex checks workflow produces a `wellnex-browser-preview` download after model training and Chromium checks. Extract the ZIP, open a terminal in the extracted folder, run `node serve-preview.mjs`, and open the printed localhost URL. This preview bundles the competition forecast for on-device use, so it can open without npm installs, a forecast server, or a login. The forecast API can still be configured for regular development builds.

The `wellnex-mobile-screenshots` download shows the same React Native screens rendered at a phone viewport. The `wellnex-android-preview` download contains a standalone APK for ARM64 Android devices. Extract the APK and open it on the device to install the preview. This build uses the project's existing Android debug signing key and includes the forecast model. Browser video analysis is available in the web preview.
