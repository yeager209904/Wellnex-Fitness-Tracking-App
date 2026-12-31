import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View, StyleSheet } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LiftFields, Lifts, parsePRs, requestPrediction } from "@/lib/prediction";
import GoalPlanner from "@/components/GoalPlanner";

const empty: LiftFields = { squat: "", bench: "", deadlift: "" };
const names = { squat: "Squat", bench: "Bench press", deadlift: "Deadlift" };

export default function PredictionCard({ ownerId = "guest" }: { ownerId?: string }) {
  const [fields, setFields] = useState<LiftFields>(empty);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [months, setMonths] = useState(3);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [result, setResult] = useState<{ current: Lifts; predicted: Lifts } | null>(null);
  const [planningPRs, setPlanningPRs] = useState<Lifts | null>(null);
  const active = useRef<AbortController | null>(null);
  const storageKey = `wellnex:prs:${ownerId}`;

  useEffect(() => {
    let mounted = true;
    setReady(false);
    setBusy(false);
    setFields(empty);
    setResult(null);
    setPlanningPRs(null);
    setError("");
    setStorageError("");
    AsyncStorage.getItem(storageKey).then((stored) => {
      if (!mounted || !stored) return;
      const saved = JSON.parse(stored);
      parsePRs(saved);
      setFields(saved);
    }).catch(() => {
      if (mounted) setStorageError("Saved PRs could not be loaded. Enter them again below.");
    }).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; active.current?.abort(); active.current = null; };
  }, [storageKey]);

  const predict = async () => {
    if (!ready || active.current) return;
    setError("");
    setResult(null);
    let current: Lifts;
    try { current = parsePRs(fields); } catch (err) {
      setError(err instanceof Error ? err.message : "Check your PRs.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    const saved = { squat: String(current.squat), bench: String(current.bench), deadlift: String(current.deadlift) };
    try {
      const endpoint = process.env.EXPO_PUBLIC_FORECAST_API_URL;
      if (!endpoint) throw new Error("The new forecast model has not been deployed yet. You can plan your target lifts below while training and evaluation are pending.");
      const predicted = await requestPrediction(current, {
        endpoint,
        months,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setResult({ current, predicted });
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(saved));
        if (!controller.signal.aborted) setStorageError("");
      } catch {
        if (!controller.signal.aborted) setStorageError("Prediction is available, but your PRs could not be saved on this device.");
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Prediction failed. Try again.");
    } finally {
      if (active.current === controller) { active.current = null; setBusy(false); }
    }
  };

  const max = result ? Math.max(...Object.values(result.current), ...Object.values(result.predicted)) : 1;
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Strength prediction</Text>
      <Text style={styles.note}>Enter your current personal records in kilograms.</Text>
      {(["squat", "bench", "deadlift"] as const).map((key) => (
        <View key={key} style={styles.field}>
          <Text style={styles.text}>{names[key]} PR (kg)</Text>
          <TextInput accessibilityLabel={`${names[key]} PR in kilograms`} style={styles.input}
            value={fields[key]} keyboardType="decimal-pad" placeholder="Enter PR" placeholderTextColor="#888"
            editable={ready && !busy} onChangeText={(value) => {
              setFields((prev) => ({ ...prev, [key]: value })); setResult(null); setPlanningPRs(null); setError("");
            }} />
        </View>
      ))}
      <Text style={styles.text}>How far ahead would you like to estimate?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {[1, 2, 3, 4, 5, 6, 9, 12].map((value) => <TouchableOpacity key={value} disabled={busy}
          accessibilityRole="button" accessibilityState={{ selected: value === months }}
          style={{ padding: 10, borderRadius: 8, backgroundColor: value === months ? "#b91c1c" : "#333" }}
          onPress={() => { setMonths(value); setResult(null); setError(""); }}>
          <Text style={styles.text}>{value === 12 ? "1 year" : `${value} mo`}</Text>
        </TouchableOpacity>)}
      </View>
      <TouchableOpacity accessibilityRole="button" disabled={!ready || busy} onPress={predict}
        style={[styles.button, (!ready || busy) && styles.disabled]}>
        {busy ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>Get prediction</Text>}
      </TouchableOpacity>
      {busy && <Text style={styles.note}>Waiting for the model. The service may need a moment to start.</Text>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {!!storageError && <Text style={styles.note}>{storageError}</Text>}
      <TouchableOpacity accessibilityRole="button" style={[styles.button, { marginTop: 12, backgroundColor: "#333" }]}
        disabled={!ready || busy} onPress={() => {
          try { setPlanningPRs(parsePRs(fields)); setError(""); }
          catch (err) { setError(err instanceof Error ? err.message : "Check your PRs."); }
        }}><Text style={styles.buttonText}>Plan my target lifts</Text></TouchableOpacity>
      {planningPRs && <GoalPlanner current={planningPRs} />}
      {result && (
        <View style={styles.results}>
          <Text style={styles.heading}>Experimental {months}-month estimates</Text>
          <Text style={styles.note}>Gray shows your current PR. Red shows the model estimate.</Text>
          {(["squat", "bench", "deadlift"] as const).map((key) => (
            <View key={key} style={styles.field}>
              <Text style={styles.text}>{names[key]}</Text>
              <Text style={styles.text}>Current {result.current[key].toFixed(2)} kg</Text>
              <View style={[styles.bar, { width: `${result.current[key] / max * 100}%`, backgroundColor: "#777" }]} />
              <Text style={styles.text}>Estimate {result.predicted[key].toFixed(2)} kg</Text>
              <View style={[styles.bar, { width: `${result.predicted[key] / max * 100}%`, backgroundColor: "#dc2626" }]} />
              <Text style={styles.note}>Difference {(result.predicted[key] - result.current[key]).toFixed(2)} kg</Text>
            </View>
          ))}
          <Text style={styles.note}>These are unmodified estimates from competition data. They are not validated gym PRs or guaranteed future lifts.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: "#555", borderRadius: 12, padding: 16 },
  heading: { color: "white", fontSize: 21, fontWeight: "bold", marginBottom: 10 },
  text: { color: "white", fontSize: 16, marginBottom: 6 },
  note: { color: "#bbb", fontSize: 14, lineHeight: 21, marginBottom: 10 },
  field: { marginBottom: 16 },
  input: { backgroundColor: "#222", color: "white", padding: 12, borderRadius: 8, marginTop: 4 },
  button: { backgroundColor: "#dc2626", padding: 14, borderRadius: 8, alignItems: "center" },
  buttonText: { color: "white", fontWeight: "bold", fontSize: 16 },
  disabled: { opacity: 0.5 },
  error: { color: "#ff8585", marginTop: 12, fontSize: 15 },
  results: { marginTop: 24 },
  bar: { height: 10, borderRadius: 3, marginBottom: 8 },
});
