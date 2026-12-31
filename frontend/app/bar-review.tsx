import React from "react";
import { ScrollView, Text, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import BarVideo from "@/components/BarVideo";
export default function BarReview() {
  const router = useRouter();
  return <SafeAreaView style={{ flex: 1, backgroundColor: "black" }}><ScrollView>
    <TouchableOpacity onPress={() => router.back()} style={{ padding: 20 }} accessibilityRole="button"><Text style={{ color: "white" }}>Back</Text></TouchableOpacity>
    <BarVideo />
  </ScrollView></SafeAreaView>;
}
