import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ImageBackground, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import StrengthScreen from "@/components/StrengthScreen";
import { useGlobalContext } from "@/lib/global-provider";
import type { Lifts } from "@/lib/prediction";
import { readPRs } from "@/lib/pr-storage";
import { strength } from "@/lib/strength-theme";

const labels = { squat: "Squat", bench: "Bench", deadlift: "Deadlift" };

export default function Home() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 360;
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
      <View style={styles.editorial}>
        <View pointerEvents="none" style={styles.linework} importantForAccessibility="no-hide-descendants">
          {[0, 1, 2, 3, 4, 5].map((line) => (
            <View key={line} style={[styles.contour, { width: 155 + line * 21, height: 119 + line * 17 }]} />
          ))}
        </View>
        <View accessibilityRole="header" accessibilityLabel="Your next personal best" style={styles.headline}>
          <Text style={[styles.title, compact && styles.titleCompact]}>YOUR NEXT</Text>
          <Text style={[styles.subtitle, compact && styles.subtitleCompact]}>personal best.</Text>
        </View>
        <Text style={styles.intro}>Forecast your squat, bench, and deadlift from the PRs you already have.</Text>
      </View>

      <ImageBackground accessibilityIgnoresInvertColors source={require("@/assets/images/strength-hero.jpg")} style={styles.hero}>
        <LinearGradient colors={["transparent", "rgba(15, 18, 11, 0.82)"]} locations={[.3, 1]} style={styles.heroContent}>
          <Pressable accessibilityRole="button" onPress={() => router.push("/predict")}
            style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
            <Text style={styles.ctaText}>Forecast my lifts</Text>
            <View style={styles.ctaArrow}><Ionicons name="arrow-forward" size={19} color={strength.accent} /></View>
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
                <Text style={styles.recordLabel}>{labels[lift]}</Text>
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
            <Ionicons name="arrow-forward-outline" size={17} color={strength.paperMuted} />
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
            <Ionicons name="arrow-forward-outline" size={17} color={strength.paperMuted} />
          </View>
          <Text style={styles.toolTitle}>Bar path</Text>
          <Text style={styles.toolDescription}>Review a side-view clip in the browser.</Text>
        </Pressable>
      </View>
    </StrengthScreen>
  );
}

const styles = StyleSheet.create({
  editorial: { paddingTop: 13, paddingBottom: 13, position: "relative", overflow: "hidden", gap: 11 },
  headline: { alignSelf: "flex-start" },
  title: { color: strength.ink, fontSize: 55, lineHeight: 57, letterSpacing: -3.8, fontFamily: "Rubik-ExtraBold" },
  titleCompact: { fontSize: 43, lineHeight: 46, letterSpacing: -2.6 },
  subtitle: { color: strength.ink, fontSize: 45, lineHeight: 52, letterSpacing: -2, fontStyle: "italic", fontFamily: Platform.select({ android: "serif", default: "Georgia" }) },
  subtitleCompact: { fontSize: 36, lineHeight: 42 },
  linework: { position: "absolute", right: -104, top: 8, width: 220, height: 200, transform: [{ rotate: "-25deg" }] },
  contour: { position: "absolute", top: 14, left: 12, borderRadius: 150, borderWidth: 1, borderColor: "#CACDB9" },
  intro: { color: strength.paperMuted, fontFamily: "Rubik-Regular", fontSize: 15, lineHeight: 21, maxWidth: 295 },
  hero: { justifyContent: "flex-end", borderRadius: 7, overflow: "hidden", backgroundColor: strength.background, aspectRatio: 1.10 },
  heroContent: { padding: 12, flex: 1, justifyContent: "flex-end" },
  cta: { backgroundColor: strength.accent, borderRadius: 5, minHeight: 57, paddingLeft: 15, paddingRight: 9, gap: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ctaText: { color: strength.ink, fontFamily: "Rubik-Bold", fontSize: 17, flexShrink: 1 },
  ctaArrow: { backgroundColor: strength.ink, borderRadius: 4, width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.75 },
  tools: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tool: { flex: 1, flexBasis: 120, borderColor: strength.paperBorder, borderWidth: 1, borderRadius: 6, padding: 12, gap: 7 },
  toolHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  toolIcon: { width: 37, height: 37, borderRadius: 5, backgroundColor: strength.ink, alignItems: "center", justifyContent: "center" },
  toolTitle: { color: strength.ink, fontSize: 16, fontFamily: "Rubik-Medium" },
  toolDescription: { color: strength.paperMuted, fontSize: 13, lineHeight: 18 },
  records: { backgroundColor: strength.surface, borderWidth: 1, borderColor: strength.border, paddingHorizontal: 13, paddingBottom: 13, borderRadius: 6 },
  rowTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { color: strength.text, fontFamily: "Rubik-Bold", fontSize: 17 },
  edit: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 4 },
  editText: { color: strength.accent, fontFamily: "Rubik-Medium", fontSize: 13 },
  recordRow: { flexDirection: "row" },
  record: { flex: 1, alignItems: "center", gap: 5, paddingHorizontal: 4 },
  recordBorder: { borderLeftWidth: 1, borderColor: strength.border },
  recordLabel: { color: strength.muted, fontSize: 13, lineHeight: 18 },
  recordWeight: { color: strength.text, fontFamily: "Rubik-Bold", fontSize: 20, fontVariant: ["tabular-nums"], textAlign: "center" },
  unit: { color: strength.muted, fontSize: 11 },
});
