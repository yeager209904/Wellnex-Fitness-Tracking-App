import React, { useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { strength } from "@/lib/strength-theme";
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View, StyleSheet } from "react-native";
import { LiftFields, Lifts, parsePRs, requestPrediction } from "@/lib/prediction";
import { readPRs, savePRs } from "@/lib/pr-storage";
import GoalPlanner from "@/components/GoalPlanner";
import EditorialHeading from "@/components/EditorialHeading";
import bundledForecast from "@/lib/bundled-forecast.json";
import { estimateWithPortableModel, liftKeys } from "@/lib/portable-forecast";
import type { LiftEvaluation, PortableForecast } from "@/lib/portable-forecast";

const empty: LiftFields = { squat: "", bench: "", deadlift: "" };
const names = { squat: "Squat", bench: "Bench press", deadlift: "Deadlift" };
const model = bundledForecast as unknown as PortableForecast | null;
const endpoint = process.env.EXPO_PUBLIC_FORECAST_API_URL;
const evaluatedMonths = model && !endpoint ? Object.keys(model.horizons).map(Number).sort((a, b) => a - b) : [];
const availableMonths = evaluatedMonths.length ? evaluatedMonths : [1, 2, 3, 4, 5, 6, 9, 12];

type Mode = "forecast" | "plan";

export default function PredictionCard({ ownerId = "guest", initialMode = "forecast", onModeChange }: {
  ownerId?: string;
  initialMode?: Mode;
  onModeChange?: (mode: Mode) => void;
}) {
  const [localMode, setLocalMode] = useState<Mode>(initialMode);
  const mode = onModeChange ? initialMode : localMode;
  function setMode(next: Mode) {
    if (onModeChange) onModeChange(next);
    else setLocalMode(next);
  }
  const [fields, setFields] = useState<LiftFields>(empty);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [months, setMonths] = useState(availableMonths.includes(12) ? 12 : availableMonths[0]);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [result, setResult] = useState<{ current: Lifts; predicted: Lifts; evaluation?: LiftEvaluation[] } | null>(null);
  const [planningPRs, setPlanningPRs] = useState<Lifts | null>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    let mounted = true;
    setReady(false);
    setBusy(false);
    setFields(empty);
    setResult(null);
    setPlanningPRs(null);
    setError("");
    setStorageError("");
    readPRs(ownerId).then((stored) => {
      if (!mounted || !stored) return;
      setFields({ squat: String(stored.squat), bench: String(stored.bench), deadlift: String(stored.deadlift) });
    }).catch(() => {
      if (mounted) setStorageError("Saved PRs could not be loaded. Enter them again below.");
    }).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; active.current?.abort(); active.current = null; };
  }, [ownerId]);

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
    try {
      const forecast = endpoint
        ? { predicted: await requestPrediction(current, { endpoint, months, signal: controller.signal }) }
        : model && estimateWithPortableModel(model, current, months);
      if (!forecast) throw new Error("Use the Wellnex browser preview with a bundled model, or configure a forecast API.");
      if (controller.signal.aborted) return;
      setResult({ current, ...forecast });
      try {
        await savePRs(ownerId, current);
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

  const startPlan = () => {
    setMode("plan");
    try {
      const lifts = parsePRs(fields);
      setPlanningPRs(lifts);
      setError("");
      void savePRs(ownerId, lifts).catch(() => setStorageError("Your PRs could not be saved on this device."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check your PRs.");
    }
  };

  const max = result ? Math.max(...Object.values(result.current), ...Object.values(result.predicted)) : 1;
  const showTotal = result?.evaluation?.every((entry) => entry.model !== "baseline");
  const referenceOnly = !endpoint && model?.horizons[months]?.lifts.every((entry) => entry.model === "baseline");
  return (
    <View style={styles.card}>
      {!onModeChange && <View style={styles.tabs}>
        {(["forecast", "plan"] as const).map((view) => (
          <TouchableOpacity key={view} accessibilityRole="button" accessibilityState={{ selected: mode === view }}
            disabled={busy} style={[styles.tab, mode === view && styles.tabSelected]}
            onPress={() => { setMode(view); setError(""); }}>
            <Ionicons name={view === "forecast" ? "trending-up-outline" : "calendar-outline"} size={18}
              color={mode === view ? strength.accent : strength.muted} />
            <Text style={[styles.tabText, mode === view && styles.tabTextSelected]}>{view === "forecast" ? "Forecast" : "Goal plan"}</Text>
          </TouchableOpacity>
        ))}
      </View>}

      {mode === "forecast" ? (
        <EditorialHeading title="Strength" accent="forecast." description="Compare your current records with a competition-based estimate." />
      ) : (
        <EditorialHeading title="Set a" accent="lifting goal." description="Pick a target weight, timeline, and weekly training schedule." />
      )}

      <View style={styles.inputPanel}>
        <View style={styles.inputHeading}>
          <Ionicons name="barbell-outline" size={20} color={strength.accent} />
          <Text style={styles.sectionTitle}>Current PRs</Text>
        </View>
        {liftKeys.map((key, index) => (
          <View key={key} style={[styles.inputRow, index > 0 && styles.divider]}>
            <Text style={styles.inputLabel}>{names[key]}</Text>
            <View style={styles.inputBox}>
              <TextInput accessibilityLabel={names[key] + " PR in kilograms"} style={styles.input} value={fields[key]}
                keyboardType="decimal-pad" placeholder="0.0" placeholderTextColor={strength.muted}
                editable={ready && !busy} onChangeText={(value) => {
                  setFields((prev) => ({ ...prev, [key]: value }));
                  setResult(null);
                  setPlanningPRs(null);
                  setError("");
                }} />
              <Text style={styles.unit}>kg</Text>
            </View>
          </View>
        ))}
      </View>

      {mode === "forecast" ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Forecast timeline</Text>
          <View style={styles.timeline}>
            {availableMonths.map((value) => (
              <TouchableOpacity key={value} disabled={busy} accessibilityRole="button"
                accessibilityState={{ selected: value === months }}
                style={[styles.chip, value === months && styles.chipSelected]}
                onPress={() => { setMonths(value); setResult(null); setError(""); }}>
                <Text style={[styles.chipText, value === months && styles.chipTextSelected]}>{value === 12 ? "1 year" : value + " mo"}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {referenceOnly && (
            <Text style={styles.note}>There’s no supported forecast at this timeline. You can view your current PRs as a reference or choose another timeline.</Text>
          )}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Get prediction" disabled={!ready || busy}
            onPress={predict} style={[styles.button, (!ready || busy) && styles.disabled]}>
            {busy ? <ActivityIndicator color={strength.ink} /> : (
              <>
                <Text style={styles.buttonText}>Get prediction</Text>
                <Ionicons name="arrow-forward" size={20} color={strength.ink} />
              </>
            )}
          </TouchableOpacity>
          {busy && endpoint && <Text style={styles.note}>Waiting for the prediction service.</Text>}
          {!model && !endpoint && <Text style={styles.note}>Forecasting needs a bundled model or a configured API. You can still build a goal plan.</Text>}
        </View>
      ) : (
        !planningPRs && (
          <TouchableOpacity accessibilityRole="button" onPress={startPlan} disabled={!ready}
            style={[styles.button, !ready && styles.disabled]}>
            <Text style={styles.buttonText}>Use these PRs</Text>
            <Ionicons name="arrow-forward" size={20} color={strength.ink} />
          </TouchableOpacity>
        )
      )}

      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {!!storageError && <Text style={styles.note}>{storageError}</Text>}
      {mode === "plan" && planningPRs && <GoalPlanner current={planningPRs} />}
      {mode === "forecast" && result && (
        <View style={styles.section}>
          <Text accessibilityRole="header" accessibilityLabel="Forecast results" style={styles.sectionTitle}>
            {referenceOnly ? "Current PR reference" : `${months}-month forecast`}
          </Text>
          {showTotal && (
            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>Estimated powerlifting total</Text>
              <Text style={styles.totalAmount}>{liftKeys.reduce((sum, key) => sum + result.predicted[key], 0).toFixed(1)} kg</Text>
              <Text style={styles.totalNote}>Current total {liftKeys.reduce((sum, key) => sum + result.current[key], 0).toFixed(1)} kg</Text>
            </View>
          )}
          {liftKeys.map((key, index) => {
            const evaluation = result.evaluation?.[index];
            const referenceOnly = evaluation?.model === "baseline";
            return (
              <View key={key} style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <Text style={styles.inputLabel}>{names[key]}</Text>
                  {!referenceOnly && <Text style={styles.delta}>{result.predicted[key] >= result.current[key] ? "+" : ""}{(result.predicted[key] - result.current[key]).toFixed(1)} kg</Text>}
                </View>
                <View style={styles.comparison}>
                  <Text style={styles.note}>Current PR</Text>
                  <Text style={styles.value}>{result.current[key].toFixed(1)} kg</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.bar, { width: (result.current[key] / max * 100 + "%") as `${number}%`, backgroundColor: strength.muted }]} />
                </View>
                {referenceOnly ? (
                  <Text style={styles.note}>Current PR used as the reference at this timeline.</Text>
                ) : (
                  <>
                    <View style={styles.comparison}>
                      <Text style={styles.note}>Model estimate</Text>
                      <Text style={[styles.value, styles.accent]}>{result.predicted[key].toFixed(1)} kg</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.bar, { width: (result.predicted[key] / max * 100 + "%") as `${number}%`, backgroundColor: strength.accent }]} />
                    </View>
                    {evaluation && <Text style={styles.note}>Average error in held-out meets was {evaluation.testMaeKg.toFixed(1)} kg.</Text>}
                  </>
                )}
              </View>
            );
          })}
          <Text style={styles.note}>These estimates use competition results. Individual gym progress can differ.</Text>
          <TouchableOpacity accessibilityRole="button" onPress={startPlan} style={styles.secondary}>
            <Text style={styles.secondaryText}>Plan my target lifts</Text>
            <Ionicons name="arrow-forward" size={18} color={strength.accent} />
          </TouchableOpacity>
        </View>
      )}
      {mode === "forecast" && !result && (
        <TouchableOpacity accessibilityRole="button" disabled={!ready || busy} onPress={startPlan} style={styles.secondary}>
          <Text style={styles.secondaryText}>Plan my target lifts</Text>
          <Ionicons name="arrow-forward" size={18} color={strength.accent} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  tabs: { flexDirection: "row", padding: 4, backgroundColor: strength.surface, borderRadius: 14, borderColor: strength.border, borderWidth: 1, gap: 4 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 44, borderRadius: 10, paddingHorizontal: 6 },
  tabSelected: { backgroundColor: strength.accentSoft },
  tabText: { color: strength.muted, fontFamily: "Rubik-Medium", flexShrink: 1 },
  tabTextSelected: { color: strength.accent },
  section: { gap: 11 },
  sectionTitle: { color: strength.text, fontFamily: "Rubik-Bold", fontSize: 18 },
  note: { color: strength.muted, fontSize: 13, lineHeight: 19 },
  inputPanel: { backgroundColor: strength.surface, borderColor: strength.border, borderWidth: 1, borderRadius: 6, paddingHorizontal: 13 },
  inputHeading: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 13 },
  inputRow: { minHeight: 65, paddingVertical: 9, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: strength.border },
  inputLabel: { color: strength.text, fontFamily: "Rubik-Medium", fontSize: 16, flexShrink: 1 },
  inputBox: { flexDirection: "row", alignItems: "center", flexBasis: 116, minHeight: 44, backgroundColor: strength.input, borderColor: strength.border, borderWidth: 1, borderRadius: 9, paddingRight: 10 },
  input: { flex: 1, paddingVertical: 8, paddingLeft: 9, minWidth: 48, color: strength.text, fontSize: 17, fontVariant: ["tabular-nums"], textAlign: "right" },
  unit: { color: strength.muted, fontSize: 13, marginLeft: 7 },
  timeline: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  chip: { minHeight: 44, paddingHorizontal: 11, justifyContent: "center", borderRadius: 5, backgroundColor: strength.surface, borderWidth: 1, borderColor: strength.border },
  chipSelected: { backgroundColor: strength.accentSoft, borderColor: strength.accent },
  chipText: { color: strength.text, fontSize: 14 },
  chipTextSelected: { color: strength.accent, fontFamily: "Rubik-Medium" },
  button: { backgroundColor: strength.accent, minHeight: 52, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 5, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
  buttonText: { color: strength.ink, fontFamily: "Rubik-Bold", fontSize: 16, flexShrink: 1 },
  secondary: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 48, paddingHorizontal: 14, borderColor: strength.border, borderWidth: 1, borderRadius: 12 },
  secondaryText: { color: strength.accent, fontFamily: "Rubik-Medium", fontSize: 15, flexShrink: 1 },
  disabled: { opacity: 0.55 },
  error: { color: strength.error, backgroundColor: strength.accentSoft, borderRadius: 10, padding: 10, fontSize: 14, lineHeight: 20 },
  resultCard: { backgroundColor: strength.surface, borderColor: strength.border, borderWidth: 1, borderRadius: 14, padding: 13, gap: 8 },
  totalCard: { backgroundColor: strength.paper, borderLeftWidth: 6, borderLeftColor: strength.accent, borderRadius: 6, padding: 15, gap: 6 },
  totalLabel: { color: strength.ink, fontSize: 14, fontFamily: "Rubik-Medium" },
  totalAmount: { color: strength.ink, fontSize: 46, lineHeight: 52, letterSpacing: -1.8, fontFamily: "Rubik-ExtraBold", fontVariant: ["tabular-nums"] },
  totalNote: { color: strength.paperMuted, fontSize: 13, lineHeight: 19 },
  resultHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 4 },
  comparison: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  value: { color: strength.text, fontFamily: "Rubik-Medium", fontVariant: ["tabular-nums"] },
  accent: { color: strength.accent },
  delta: { color: strength.accent, fontFamily: "Rubik-Medium", fontSize: 14 },
  track: { borderRadius: 4, height: 7, backgroundColor: strength.border, overflow: "hidden" },
  bar: { height: "100%", borderRadius: 4 },
});
