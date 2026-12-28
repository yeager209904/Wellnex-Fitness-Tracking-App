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

The setup requires Node.js 20.6 or newer. Appwrite resources have not yet been provisioned. The chatbot and prediction APIs are separate services whose source code is not present in this repository.
