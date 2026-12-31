import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useGlobalContext } from "@/lib/global-provider";
import { strength } from "@/lib/strength-theme";

export default function Home() {
  const router = useRouter();
  const { isLogged } = useGlobalContext();
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.mark}><Ionicons name="barbell" size={20} color={strength.ink} /></View>
            <Text style={styles.wordmark}>Wellnex</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            style={styles.account}
            onPress={() => router.push(isLogged ? "/profile" : "/signup")}
          >
            <Ionicons name="person-circle-outline" size={21} color={strength.muted} />
            <Text style={styles.accountText}>{isLogged ? "Profile" : "Sign in"}</Text>
          </Pressable>
        </View>
        <ImageBackground source={require("@/assets/images/strength-hero.jpg")} style={styles.hero} imageStyle={styles.heroImage}>
          <LinearGradient colors={["transparent", "rgba(17, 18, 19, 0.36)", strength.background]} locations={[0.22, 0.56, 1]} style={styles.heroContent}>
            <Text accessibilityRole="header" style={styles.title}>Plan your{"\n"}next PR.</Text>
            <Text style={styles.intro}>See where your squat, bench press, and deadlift could go from your current bests.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/predict")}
              style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
            >
              <Text style={styles.ctaText}>Forecast my lifts</Text>
              <Ionicons name="arrow-forward" size={22} color={strength.ink} />
            </Pressable>
          </LinearGradient>
        </ImageBackground>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: "/predict", params: { mode: "plan" } })}
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
        >
          <View style={styles.toolIcon}><Ionicons name="calendar-outline" size={23} color={strength.accent} /></View>
          <View style={styles.toolCopy}>
            <Text style={styles.toolTitle}>Set a lifting goal</Text>
            <Text style={styles.toolDescription}>Choose target weights and build a schedule around your timeline.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={strength.muted} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/bar-review")}
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
        >
          <View style={styles.toolIcon}><Ionicons name="videocam-outline" size={23} color={strength.accent} /></View>
          <View style={styles.toolCopy}>
            <Text style={styles.toolTitle}>Review bar path</Text>
            <Text style={styles.toolDescription}>Track the bar through a side-view training clip in the browser.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={strength.muted} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: strength.background },
  content: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 36, gap: 12 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 52, gap: 8 },
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  mark: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: strength.accent },
  wordmark: { fontFamily: "Rubik-Bold", fontSize: 23, color: strength.text },
  account: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, minHeight: 44 },
  accountText: { color: strength.muted, fontFamily: "Rubik-Medium", fontSize: 14 },
  hero: { minHeight: 420, justifyContent: "flex-end", borderWidth: 1, borderColor: strength.border, borderRadius: 24, overflow: "hidden" },
  heroImage: { borderRadius: 24 },
  heroContent: { padding: 20, paddingTop: 115, justifyContent: "flex-end" },
  title: { color: strength.text, fontSize: 47, lineHeight: 48, letterSpacing: -2.1, fontFamily: "Rubik-Bold" },
  intro: { color: "#e6ded7", fontSize: 15, lineHeight: 22, marginTop: 10, marginBottom: 22, maxWidth: 340 },
  cta: { backgroundColor: strength.accent, borderRadius: 13, minHeight: 54, paddingHorizontal: 16, gap: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ctaText: { color: strength.ink, fontFamily: "Rubik-Bold", fontSize: 17, flexShrink: 1 },
  pressed: { opacity: 0.76 },
  tool: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: strength.surface, borderColor: strength.border, borderWidth: 1, borderRadius: 16, padding: 13, minHeight: 78 },
  toolIcon: { width: 42, height: 42, borderRadius: 11, backgroundColor: strength.accentSoft, alignItems: "center", justifyContent: "center" },
  toolCopy: { flex: 1, minWidth: 0 },
  toolTitle: { color: strength.text, fontSize: 16, fontFamily: "Rubik-Medium", marginBottom: 4 },
  toolDescription: { color: strength.muted, fontSize: 13, lineHeight: 18 },
});
