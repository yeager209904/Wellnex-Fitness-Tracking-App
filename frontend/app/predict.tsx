import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import PredictionCard from "@/components/PredictionCard";
import { strength } from "@/lib/strength-theme";

export default function Predict() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to Wellnex" style={styles.back}
              onPress={() => router.canGoBack() ? router.back() : router.replace("/")}>
              <Ionicons name="arrow-back" size={23} color={strength.text} />
            </Pressable>
            <Text style={styles.brand}>Wellnex</Text>
          </View>
          <PredictionCard initialMode={mode === "plan" ? "plan" : "forecast"} />
          <Pressable accessibilityRole="button" onPress={() => router.push("/bar-review")} style={styles.video}>
            <Ionicons name="videocam-outline" size={21} color={strength.accent} />
            <Text style={styles.videoText}>Review a training video's bar path</Text>
            <Ionicons name="chevron-forward" size={18} color={strength.muted} />
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: strength.background },
  content: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 36, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  back: { alignItems: "center", justifyContent: "center", width: 46, height: 46, backgroundColor: strength.surface, borderColor: strength.border, borderWidth: 1, borderRadius: 13 },
  brand: { color: strength.text, fontFamily: "Rubik-Bold", fontSize: 18 },
  video: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: strength.surface, borderWidth: 1, borderColor: strength.border, borderRadius: 14, padding: 14, minHeight: 54 },
  videoText: { flex: 1, color: strength.text, fontFamily: "Rubik-Medium", fontSize: 14 },
});
