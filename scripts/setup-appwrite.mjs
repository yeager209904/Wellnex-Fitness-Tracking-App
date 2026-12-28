import { provisionAppwrite } from "./appwrite-backend.mjs";

try {
  const result = await provisionAppwrite({
    endpoint: process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT,
    projectId: process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID,
    apiKey: process.env.APPWRITE_API_KEY,
    log: console.log,
  });
  console.log("Backend schema ready in database " + result.databaseId + ".");
  console.log("Configure Google OAuth and application platforms using docs/appwrite-setup.md.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Appwrite setup failed.");
  process.exitCode = 1;
}
