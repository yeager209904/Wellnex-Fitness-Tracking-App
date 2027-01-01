import React, { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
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
    <Text style={styles.heading}>Target weights</Text>
    <Text style={styles.note}>Keep any lift you don’t want to change at its current PR.</Text>
    {(["squat", "bench", "deadlift"] as const).map((key) => <View key={key} style={styles.targetRow}>
      <View style={styles.targetCopy}>
        <Text style={styles.text}>{key === "bench" ? "Bench press" : key[0].toUpperCase() + key.slice(1)}</Text>
        <Text style={styles.previous}>PR {current[key]} kg</Text>
      </View>
      <TextInput accessibilityLabel={`${key} target in kilograms`} style={styles.input} value={target[key]} keyboardType="decimal-pad"
        onChangeText={(value) => { setTarget((prev) => ({ ...prev, [key]: value })); update(); }} />
      <Text style={styles.previous}>kg</Text>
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
    }}>
      <Text style={styles.ctaText}>Build target schedule</Text>
      <Ionicons name="arrow-forward" size={19} color={strength.ink} />
    </TouchableOpacity>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {plan && <View>
      <View style={styles.schedule}>
        <Text accessibilityRole="header" style={styles.scheduleTitle}>Your target schedule</Text>
        <Text style={styles.scheduleNote}>{plan.months} {plan.months === 1 ? "month" : "months"} · {plan.daysPerWeek} training days per week</Text>
        {plan.milestones.map(({ month, lifts }) => (
          <View key={month} style={styles.milestone}>
            <Text style={styles.milestoneMonth}>Month {month}</Text>
            <View style={styles.lifts}>
              {(["squat", "bench", "deadlift"] as const).map((lift) => (
                <View style={styles.lift} key={lift}>
                  <Text style={styles.scheduleNote}>{lift[0].toUpperCase() + lift.slice(1)}</Text>
                  <Text style={styles.milestoneWeight}>{lifts[lift]} <Text style={styles.scheduleNote}>kg</Text></Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
      <Text style={styles.heading}>Weekly training structure</Text>
      {plan.sessions.map((session) => <Text key={session.name} style={styles.text}>{session.name} — {session.lifts.join(" and ")}</Text>)}
      <Text style={styles.note}>Space sessions around recovery. Record the load, reps, sets, and effort for each lift. Review progress every week before changing the plan.</Text>
      <Text style={styles.note}>Training history, experience, recovery, and available equipment are still needed to prescribe personalized loads and progression.</Text>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  section: { backgroundColor: strength.surface, borderWidth: 1, borderColor: strength.border, borderRadius: 6, padding: 14 },
  heading: { color: strength.text, fontSize: 19, fontFamily: "Rubik-Bold", marginVertical: 10 },
  text: { color: strength.text, fontSize: 15, marginBottom: 4 },
  note: { color: strength.muted, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  targetRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 8, borderTopWidth: 1, borderColor: strength.border },
  targetCopy: { flex: 1 },
  previous: { color: strength.muted, fontSize: 12 },
  input: { color: strength.text, backgroundColor: strength.input, borderColor: strength.border, borderWidth: 1, minHeight: 46, width: 84, padding: 9, borderRadius: 5, textAlign: "right", fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  option: { minHeight: 44, justifyContent: "center", paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, borderColor: strength.border },
  selected: { borderColor: strength.accent, backgroundColor: strength.accentSoft },
  cta: { backgroundColor: strength.accent, borderRadius: 5, minHeight: 49, padding: 10, gap: 8, flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 14 },
  ctaText: { color: strength.ink, fontSize: 16, fontFamily: "Rubik-Bold", textAlign: "center" },
  error: { color: strength.error, marginVertical: 10 },
  schedule: { marginTop: 16, backgroundColor: strength.paper, borderRadius: 5, borderLeftWidth: 5, borderLeftColor: strength.accent, padding: 12, gap: 6 },
  scheduleTitle: { color: strength.ink, fontFamily: "Rubik-Bold", fontSize: 20 },
  scheduleNote: { color: strength.paperMuted, fontSize: 12, lineHeight: 17 },
  milestone: { borderTopWidth: 1, borderColor: strength.paperBorder, paddingVertical: 9, gap: 5 },
  milestoneMonth: { color: strength.ink, fontFamily: "Rubik-Medium", fontSize: 14 },
  lifts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  lift: { flex: 1, minWidth: 63 },
  milestoneWeight: { color: strength.ink, fontFamily: "Rubik-Bold", fontSize: 17, fontVariant: ["tabular-nums"] },
});
