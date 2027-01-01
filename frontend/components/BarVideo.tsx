import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { strength } from "@/lib/strength-theme";

export default function BarVideo() {
  return (
    <View style={styles.card}>
      <View style={styles.icon}><Ionicons name="videocam-outline" size={28} color={strength.accent} /></View>
      <Text accessibilityRole="header" style={styles.heading}>Review a clip in your browser</Text>
      <Text style={styles.copy}>Open the Wellnex browser preview to select a training clip, trace the bar, and estimate bar speed with a known scale.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, borderRadius: 6, borderWidth: 1, backgroundColor: strength.surface, borderColor: strength.border, gap: 11 },
  icon: { width: 51, height: 51, borderRadius: 13, backgroundColor: strength.accentSoft, alignItems: "center", justifyContent: "center" },
  heading: { color: strength.text, fontFamily: "Rubik-Bold", fontSize: 25 },
  copy: { color: strength.muted, fontSize: 15, lineHeight: 22 },
});
