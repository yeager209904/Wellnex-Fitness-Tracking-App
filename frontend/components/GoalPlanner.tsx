import React, { useState } from "react";
import { Text, TextInput, TouchableOpacity, View, StyleSheet } from "react-native";
import { Lifts, LiftFields, parsePRs } from "@/lib/prediction";
import { buildGoalPlan, GoalPlan } from "@/lib/training-plan";
import { strength } from "@/lib/strength-theme";

export default function GoalPlanner({ current }: { current: Lifts }) {
  const [target, setTarget] = useState<LiftFields>({ squat: String(current.squat), bench: String(current.bench), deadlift: String(current.deadlift) });
  const [months, setMonths] = useState(3);
  const [days, setDays] = useState(3);
  const [plan, setPlan] = useState<GoalPlan | null>(null);
  const [error, setError] = useState("");
  const update = () => { setPlan(null); setError(""); };
  return <View style={styles.section}>
    <Text style={styles.heading}>What would you like to lift?</Text>
    <Text style={styles.note}>Set a target for each lift you want to improve. Keep the other lifts at your current PRs.</Text>
    {(["squat", "bench", "deadlift"] as const).map((key) => <View key={key}>
      <Text style={styles.text}>{key[0].toUpperCase() + key.slice(1)} target (kg)</Text>
      <TextInput accessibilityLabel={`${key} target in kilograms`} style={styles.input} value={target[key]} keyboardType="decimal-pad"
        onChangeText={(value) => { setTarget((prev) => ({ ...prev, [key]: value })); update(); }} />
    </View>)}
    <Text style={styles.heading}>In how many months?</Text>
    <View style={styles.row}>{[1, 2, 3, 4, 5, 6, 9, 12].map((value) => <TouchableOpacity key={value} accessibilityRole="button"
      accessibilityState={{ selected: months === value }} onPress={() => { setMonths(value); update(); }}
      style={[styles.option, months === value && styles.selected]}><Text style={styles.text}>{value === 12 ? "1 year" : `${value} mo`}</Text></TouchableOpacity>)}</View>
    <Text style={styles.heading}>Training days per week</Text>
    <View style={styles.row}>{[2, 3, 4].map((value) => <TouchableOpacity key={value} accessibilityRole="button"
      accessibilityState={{ selected: days === value }} onPress={() => { setDays(value); update(); }}
      style={[styles.option, days === value && styles.selected]}><Text style={styles.text}>{value} days</Text></TouchableOpacity>)}</View>
    <TouchableOpacity accessibilityRole="button" style={styles.cta} onPress={() => {
      try { setPlan(buildGoalPlan(current, parsePRs(target), months, days)); setError(""); }
      catch (err) { setError(err instanceof Error ? err.message : "Check your targets."); }
    }}><Text style={styles.ctaText}>Build target schedule</Text></TouchableOpacity>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {plan && <View>
      <Text style={styles.heading}>Your target schedule</Text>
      <Text style={styles.note}>Use these milestones to check in on the goals you chose.</Text>
      {plan.milestones.map(({ month, lifts }) => <View key={month} style={styles.milestone}>
        <Text style={styles.text}>Month {month}</Text>
        <Text style={styles.note}>Squat {lifts.squat} · Bench {lifts.bench} · Deadlift {lifts.deadlift} kg</Text>
      </View>)}
      <Text style={styles.heading}>Weekly training structure</Text>
      {plan.sessions.map((session) => <Text key={session.name} style={styles.text}>{session.name} — {session.lifts.join(" and ")}</Text>)}
      <Text style={styles.note}>Space sessions around recovery. Record the load, reps, sets, and effort for each lift. Review progress every week before changing the plan.</Text>
      <Text style={styles.note}>Training history, experience, recovery, and available equipment are still needed to prescribe personalized loads and progression.</Text>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  section: { backgroundColor: strength.surface, borderWidth: 1, borderColor: strength.border, borderRadius: 15, padding: 14 },
  heading: { color: strength.text, fontSize: 19, fontFamily: "Rubik-Bold", marginVertical: 10 },
  text: { color: strength.text, fontSize: 15, marginBottom: 4 },
  note: { color: strength.muted, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  input: { color: strength.text, backgroundColor: strength.input, borderColor: strength.border, borderWidth: 1, minHeight: 46, padding: 11, borderRadius: 10, marginBottom: 12, fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  option: { minHeight: 44, justifyContent: "center", paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, borderColor: strength.border },
  selected: { borderColor: strength.accent, backgroundColor: strength.accentSoft },
  cta: { backgroundColor: strength.accent, borderRadius: 11, minHeight: 49, padding: 10, justifyContent: "center", alignItems: "center", marginTop: 14 },
  ctaText: { color: strength.ink, fontSize: 16, fontFamily: "Rubik-Bold", textAlign: "center" },
  error: { color: strength.error, marginVertical: 10 },
  milestone: { borderBottomWidth: 1, borderColor: strength.border, paddingTop: 8 },
});
