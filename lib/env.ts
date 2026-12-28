// Expo replaces statically referenced EXPO_PUBLIC variables in the app bundle.
const databaseId = process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID || "wellnex";
export const ROUTINES_DATABASE_ID = databaseId;
export const CALENDAR_DATABASE_ID = databaseId;
export const MEASURE_DATABASE_ID = databaseId;
export const DATABASE_ID = databaseId;
export const ROUTINES_COLLECTION_ID = process.env.EXPO_PUBLIC_ROUTINES_COLLECTION_ID || "routines";
export const CALENDAR_COLLECTION_ID = process.env.EXPO_PUBLIC_CALENDAR_COLLECTION_ID || "calendar";
export const MEASURE_COLLECTION_ID = process.env.EXPO_PUBLIC_MEASURE_COLLECTION_ID || "measurements";
export const COLLECTION_ID = process.env.EXPO_PUBLIC_CHAT_COLLECTION_ID || "chat_sessions";
export const FASTAPI_URL = process.env.EXPO_PUBLIC_FASTAPI_URL || "";
