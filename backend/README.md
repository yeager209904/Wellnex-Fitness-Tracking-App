# Set up Wellnex in Appwrite

Project ID is `6b328e1a001e43f46072`. API endpoint is `https://sgp.cloud.appwrite.io/v1`.

This setup creates a database named `wellnex` using the legacy Databases API used by the current React Native SDK. It adds four collections with the field names and types expected by the app. No existing documents are deleted or migrated.

| Collection | Required fields |
| --- | --- |
| routines | userId string, name string, exercises JSON stored as string |
| calendar | userId string, date YYYY-MM-DD string, streak integer, rest integer |
| measurements | userId string, Weight float, Height float, Chest float, Waist float, Hips float |
| chat_sessions | userId string, sessionId string, messages JSON stored as string, createdAt ISO date string |

Every collection has a userId index. Document security is enabled. Collection permissions allow authenticated users to create documents. Reads, updates, and deletes depend on individual document permissions. The existing client creates documents in the user's session without supplying permissions, so Appwrite assigns the creator access.

## Create the database resources

Use Node.js 20.6 or newer. Copy `frontend/.env.example` to `frontend/.env.local`.

In the Appwrite Console for this project, create a temporary server API key. Enable the read and write scopes for databases, tables or collections, columns or attributes, and indexes. The current Console uses `databases.read`, `databases.write`, `tables.read`, `tables.write`, `columns.read`, `columns.write`, `indexes.read`, and `indexes.write`. Older installations may label these collections and attributes. Document and user administration scopes are not required.

Copy `backend/.env.example` to `backend/.env.local` and enter the key locally.

```dotenv
APPWRITE_API_KEY=your_temporary_server_key
```

Both local files are ignored by Git. The key must stay out of Expo's EXPO_PUBLIC variables and the app bundle.

From the repository root, run the following command.

```sh
node --env-file=frontend/.env.local --env-file=backend/.env.local backend/scripts/setup-appwrite.mjs
```

The script uses the credentials locally, creates missing resources, waits for attributes and indexes, and checks existing definitions. It stops on incompatible existing schemas or permissions. It never deletes documents or changes an existing collection's permissions. Rerun it after fixing a reported problem. When finished, revoke the temporary key in Appwrite.

## Enable Google sign-in

The app currently supports Google sign-in.

1. Open this project in the Appwrite Console and go to Auth, then Settings.
2. Enable the Google OAuth provider.
3. Create or reuse a Google OAuth client. Enter its client ID and secret in the Appwrite Console.
4. Add the exact callback URL displayed by Appwrite to the Google client's authorized redirect URIs.
5. Complete any Google consent-screen test-user configuration required for your OAuth client.

Use the [Appwrite OAuth guide](https://appwrite.io/docs/products/auth/oauth2) for the current provider setup.

## Register the app platform

Register an Android platform with package `com.anonymous.testt`, matching `frontend/app.json` and the native Android project. The Appwrite client in this branch uses that same package. Register a web platform for localhost if testing in a browser, and the production hostname when deploying web. iOS requires its actual bundle identifier to be configured before registering the Apple platform.

The app uses the Expo scheme `myapp`. Test Google login with a native development build so the browser can return to the app.

From `frontend/`, restart Expo after creating `frontend/.env.local`.

```sh
cd frontend
npx expo start --clear
```

## Verify the connection

Sign in, create a routine, restart the app, and check that the routine reloads. Save measurements and a calendar entry, then confirm their documents appear in Appwrite. Use two test accounts to verify that each can access only its own documents.

The setup script and client configuration have been prepared without a live Appwrite API key. Live provisioning, Google sign-in, and device checks still need to run.

## Remaining functionality work

The chatbot and strength predictor use separate FastAPI services. Creating Appwrite resources does not deploy those services. Set EXPO_PUBLIC_FASTAPI_URL to the existing chatbot endpoint once it is available. The chatbot currently records userId as user1 and does not restore its history to the UI. Its history handling needs a subsequent functionality fix.

Calendar entries can currently be duplicated, and routine sets and reps need stronger validation. These app behavior changes are outside this backend setup.
