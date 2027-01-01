import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import PredictionCard from "@/components/PredictionCard";
import StrengthScreen from "@/components/StrengthScreen";
import { useGlobalContext } from "@/lib/global-provider";
import { strength } from "@/lib/strength-theme";

export default function Predict() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { user } = useGlobalContext();
  const active = mode === "plan" ? "plan" : "forecast";
  return (
    <StrengthScreen active={active} account={user ? "Profile" : "Sign in"}>
      <PredictionCard
        ownerId={user?.$id}
        initialMode={active}
        onModeChange={(next) => router.setParams({ mode: next })}
      />
      <Pressable accessibilityRole="button" onPress={() => router.push("/bar-review")} style={styles.video}>
        <Ionicons name="videocam-outline" size={21} color={strength.accent} />
        <Text style={styles.videoText}>Review a training video's bar path</Text>
        <Ionicons name="chevron-forward" size={18} color={strength.muted} />
      </Pressable>
    </StrengthScreen>
  );
}

const styles = StyleSheet.create({
  video: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: strength.surface, borderWidth: 1, borderColor: strength.border, borderRadius: 14, padding: 14, minHeight: 54 },
  videoText: { flex: 1, color: strength.text, fontFamily: "Rubik-Medium", fontSize: 14 },
});
