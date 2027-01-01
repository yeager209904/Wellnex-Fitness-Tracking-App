import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ImageBackground, Pressable, StyleSheet, Text, View } from "react-native";
import StrengthScreen from "@/components/StrengthScreen";
import { useGlobalContext } from "@/lib/global-provider";
import type { Lifts } from "@/lib/prediction";
import { readPRs } from "@/lib/pr-storage";
import { strength } from "@/lib/strength-theme";

const labels = { squat: "Squat", bench: "Bench", deadlift: "Deadlift" };

export default function Home() {
  const router = useRouter();
  const { user } = useGlobalContext();
  const ownerId = user?.$id ?? "guest";
  const [saved, setSaved] = useState<{ ownerId: string; values: Lifts | null }>();
  const records = saved?.ownerId === ownerId ? saved.values : null;

  useFocusEffect(useCallback(() => {
    let active = true;
    readPRs(ownerId).then(
      (values) => { if (active) setSaved({ ownerId, values }); },
      () => { if (active) setSaved({ ownerId, values: null }); },
    );
    return () => { active = false; };
  }, [ownerId]));

  return (
    <StrengthScreen active="home" account={user ? "Profile" : "Sign in"}>
      <ImageBackground source={require("@/assets/images/strength-hero.jpg")} style={styles.hero} imageStyle={styles.heroImage}>
        <LinearGradient colors={["rgba(8, 20, 38, 0.08)", "rgba(13, 20, 32, 0.64)", strength.background]} locations={[.15, .58, .96]} style={styles.heroContent}>
          <Text accessibilityRole="header" style={styles.title}>Plan your{"\n"}next PR.</Text>
          <Text style={styles.intro}>Forecast your next squat, bench press, and deadlift from your current PRs.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/predict")}
            style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
            <Text style={styles.ctaText}>Forecast my lifts</Text>
            <Ionicons name="arrow-forward" size={22} color={strength.ink} />
          </Pressable>
        </LinearGradient>
      </ImageBackground>

      {records && (
        <View style={styles.records}>
          <View style={styles.rowTitle}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Current PRs</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push("/predict")} style={styles.edit}>
              <Text style={styles.editText}>Update</Text>
              <Ionicons name="pencil-outline" size={15} color={strength.accent} />
            </Pressable>
          </View>
          <View style={styles.recordRow}>
            {(["squat", "bench", "deadlift"] as const).map((lift, index) => (
              <View key={lift} style={[styles.record, index > 0 && styles.recordBorder]}>
                <Text style={styles.toolDescription}>{labels[lift]}</Text>
                <Text style={styles.recordWeight}>{records[lift]} <Text style={styles.unit}>kg</Text></Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.tools}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Set a lifting goal"
          onPress={() => router.push({ pathname: "/predict", params: { mode: "plan" } })}
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
        >
          <View style={styles.toolHead}>
            <View style={styles.toolIcon}><Ionicons name="calendar-outline" size={21} color={strength.accent} /></View>
            <Ionicons name="arrow-up-outline" size={16} style={styles.diagonal} color={strength.muted} />
          </View>
          <Text style={styles.toolTitle}>Goal planner</Text>
          <Text style={styles.toolDescription}>Set targets and training days.</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Review bar path"
          onPress={() => router.push("/bar-review")}
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
        >
          <View style={styles.toolHead}>
            <View style={styles.toolIcon}><Ionicons name="videocam-outline" size={21} color={strength.accent} /></View>
            <Ionicons name="arrow-up-outline" size={16} style={styles.diagonal} color={strength.muted} />
          </View>
          <Text style={styles.toolTitle}>Bar path</Text>
          <Text style={styles.toolDescription}>Review a side-view clip in the browser.</Text>
        </Pressable>
      </View>
    </StrengthScreen>
  );
}

const styles = StyleSheet.create({
  hero: { justifyContent: "flex-end", borderWidth: 1, borderColor: strength.border, borderRadius: 22, overflow: "hidden" },
  heroImage: { borderRadius: 25 },
  heroContent: { padding: 20, paddingTop: 135, justifyContent: "flex-end" },
  title: { color: strength.text, fontSize: 48, lineHeight: 49, letterSpacing: -2.2, fontFamily: "Rubik-Bold" },
  intro: { color: "#DAE8F5", fontSize: 15, lineHeight: 21, marginTop: 10, marginBottom: 16, maxWidth: 300 },
  cta: { backgroundColor: strength.accent, borderRadius: 13, minHeight: 53, paddingHorizontal: 16, gap: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ctaText: { color: strength.ink, fontFamily: "Rubik-Bold", fontSize: 17, flexShrink: 1 },
  pressed: { opacity: 0.76 },
  tools: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tool: { flex: 1, flexBasis: 120, backgroundColor: strength.surface, borderColor: strength.border, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  toolHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  toolIcon: { width: 37, height: 37, borderRadius: 10, backgroundColor: strength.accentSoft, alignItems: "center", justifyContent: "center" },
  diagonal: { transform: [{ rotate: "45deg" }] },
  toolTitle: { color: strength.text, fontSize: 16, fontFamily: "Rubik-Medium" },
  toolDescription: { color: strength.muted, fontSize: 13, lineHeight: 18 },
  records: { backgroundColor: strength.surface, borderWidth: 1, borderColor: strength.border, paddingHorizontal: 13, paddingBottom: 13, borderRadius: 16 },
  rowTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { color: strength.text, fontFamily: "Rubik-Bold", fontSize: 17 },
  edit: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 4 },
  editText: { color: strength.accent, fontFamily: "Rubik-Medium", fontSize: 13 },
  recordRow: { flexDirection: "row" },
  record: { flex: 1, alignItems: "center", gap: 5, paddingHorizontal: 4 },
  recordBorder: { borderLeftWidth: 1, borderColor: strength.border },
  recordWeight: { color: strength.text, fontFamily: "Rubik-Bold", fontSize: 20, fontVariant: ["tabular-nums"], textAlign: "center" },
  unit: { color: strength.muted, fontSize: 11 },
});
