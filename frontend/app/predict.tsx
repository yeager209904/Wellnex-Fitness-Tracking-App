import React from "react";
import { ScrollView, Text, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import PredictionCard from "@/components/PredictionCard";

export default function Predict() {
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "black" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} style={{ paddingVertical: 16 }}>
          <Text style={{ color: "white", fontSize: 18 }}>Back</Text>
        </TouchableOpacity>
        <PredictionCard />
        <TouchableOpacity accessibilityRole="button" onPress={() => router.push("/bar-review")} style={{ paddingVertical: 20 }}>
          <Text style={{ color: "white", fontSize: 18 }}>Review a training video's bar path</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
