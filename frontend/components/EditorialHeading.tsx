import { Platform, StyleSheet, Text, View } from "react-native";
import { strength } from "@/lib/strength-theme";

export default function EditorialHeading({ title, accent, description }: {
  title: string;
  accent: string;
  description: string;
}) {
  return (
    <View style={styles.section}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.lines}>
        {[0, 1, 2, 3].map((line) => (
          <View key={line} style={[styles.ring, { width: 100 + line * 18, height: 77 + line * 14 }]} />
        ))}
      </View>
      <View accessibilityRole="header" accessibilityLabel={title + " " + accent}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.accent}>{accent}</Text>
      </View>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { position: "relative", overflow: "hidden", gap: 11, paddingTop: 14, paddingBottom: 16, borderBottomWidth: 1, borderColor: strength.border },
  title: { color: strength.text, fontFamily: "Rubik-ExtraBold", fontSize: 42, lineHeight: 44, letterSpacing: -2.5, textTransform: "uppercase" },
  accent: { color: strength.accent, fontFamily: Platform.select({ android: "serif", default: "Georgia" }), fontStyle: "italic", fontSize: 40, lineHeight: 46, letterSpacing: -1.9 },
  description: { color: strength.muted, fontFamily: "Rubik-Regular", fontSize: 14, lineHeight: 21, maxWidth: 307 },
  lines: { position: "absolute", right: -39, top: 15, width: 130, height: 145, transform: [{ rotate: "-38deg" }] },
  ring: { position: "absolute", top: 0, left: 0, borderRadius: 90, borderWidth: 1, borderColor: strength.border },
});
