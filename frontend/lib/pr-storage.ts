import AsyncStorage from "@react-native-async-storage/async-storage";
import { parsePRs, type Lifts } from "./prediction";

function key(ownerId: string) {
  return `wellnex:prs:${ownerId}`;
}

export async function readPRs(ownerId: string): Promise<Lifts | null> {
  const raw = await AsyncStorage.getItem(key(ownerId));
  return raw ? parsePRs(JSON.parse(raw)) : null;
}

export async function savePRs(ownerId: string, lifts: Lifts): Promise<void> {
  const fields = { squat: String(lifts.squat), bench: String(lifts.bench), deadlift: String(lifts.deadlift) };
  await AsyncStorage.setItem(key(ownerId), JSON.stringify(fields));
}
