import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { strength } from "@/lib/strength-theme";

type Destination = "home" | "forecast" | "plan" | "video";
type Icon = ComponentProps<typeof Ionicons>["name"];
const destinations: { id: Destination; label: string; icon: Icon }[] = [
  { id: "home", label: "Home", icon: "home-outline" },
  { id: "forecast", label: "Forecast", icon: "trending-up-outline" },
  { id: "plan", label: "Plan", icon: "calendar-outline" },
  { id: "video", label: "Video", icon: "videocam-outline" },
];

export default function StrengthScreen({ active, account, children }: {
  active: Destination;
  account: string;
  children: ReactNode;
}) {
  const router = useRouter();
  function open(id: Destination) {
    if (id === active) return;
    if (id === "home") router.navigate("/");
    else if (id === "video") router.navigate("/bar-review");
    else if (active === "forecast" || active === "plan") router.setParams({ mode: id });
    else router.navigate({ pathname: "/predict", params: { mode: id } });
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Wellnex home" style={styles.brand} onPress={() => open("home")}>
          <View style={styles.mark}><Ionicons name="barbell" size={20} color={strength.ink} /></View>
          <Text style={styles.wordmark}>Wellnex</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(account === "Profile" ? "/profile" : "/signup")}
          style={({ pressed }) => [styles.account, pressed && styles.pressed]}
        >
          <Ionicons name="person-circle-outline" size={20} color={strength.text} />
          <Text style={styles.accountText}>{account}</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={styles.dock}>
        <View style={styles.nav}>
          {destinations.map(({ id, label, icon }) => {
            const selected = id === active;
            const color = selected ? strength.accent : strength.muted;
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                onPress={() => open(id)}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              >
                <View style={[styles.icon, selected && styles.current]}>
                  <Ionicons name={icon} size={22} color={color} />
                </View>
                <Text style={[styles.navLabel, { color }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: strength.background },
  top: { width: "100%", maxWidth: 600, alignSelf: "center", flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 65, gap: 8, paddingHorizontal: 20 },
  brand: { flexDirection: "row", alignItems: "center", gap: 9, minHeight: 48 },
  mark: { width: 35, height: 35, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: strength.accent },
  wordmark: { fontFamily: "Rubik-Bold", fontSize: 23, letterSpacing: -.6, color: strength.text },
  account: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, minHeight: 44, borderRadius: 12, backgroundColor: strength.surface },
  accountText: { color: strength.text, fontFamily: "Rubik-Medium", fontSize: 13 },
  content: { width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 20, paddingTop: 5, paddingBottom: 26, gap: 16 },
  dock: { borderTopWidth: 1, borderColor: strength.border, backgroundColor: strength.background },
  nav: { width: "100%", maxWidth: 600, alignSelf: "center", flexDirection: "row", paddingHorizontal: 10, paddingVertical: 5, gap: 3 },
  item: { flex: 1, minHeight: 57, alignItems: "center", justifyContent: "center", gap: 4 },
  icon: { paddingHorizontal: 15, paddingVertical: 4, borderRadius: 11 },
  current: { backgroundColor: strength.accentSoft },
  navLabel: { fontSize: 11, fontFamily: "Rubik-Medium" },
  pressed: { opacity: .68 },
});
