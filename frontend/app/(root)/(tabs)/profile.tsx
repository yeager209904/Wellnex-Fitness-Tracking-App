import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGlobalContext } from "@/lib/global-provider";
import { useRouter } from "expo-router";
import icons from "@/constants/icons";
import { Routine } from "@/lib/global-provider";
import PredictionCard from "@/components/PredictionCard";
import "../../global.css";
import { Ionicons } from '@expo/vector-icons';

const Profile = () => {
  const { user, logout, routines } = useGlobalContext();
  const router = useRouter();
  const [profileImage, setProfileImage] = useState(user?.avatar);

  useEffect(() => {
    const loadImage = async () => {
      const savedImage = await AsyncStorage.getItem("profileImage");
      if (savedImage) setProfileImage(savedImage);
    };
    loadImage();
  }, []);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission Denied", "You need to allow access to your gallery.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (!result.canceled) {
      const newImage = result.assets[0].uri;
      setProfileImage(newImage);
      await AsyncStorage.setItem("profileImage", newImage);
    }
  };

  const handleLogout = () => {
    logout();
  };

  const calculateExerciseStats = (routines: Routine[]) => {
    const exerciseStats: { [key: string]: { volume: number; reps: number } } = {};
    routines.forEach((routine) => {
      routine.exercises.forEach((exercise) => {
        if (!exerciseStats[exercise.name]) {
          exerciseStats[exercise.name] = { volume: 0, reps: 0 };
        }
        exerciseStats[exercise.name].volume += exercise.sets * exercise.reps;
        exerciseStats[exercise.name].reps += exercise.reps;
      });
    });
    return exerciseStats;
  };

  const exerciseStats = calculateExerciseStats(routines);

  const navigateToExerciseStats = (type: "volume" | "reps") => {
    router.push({
      pathname: "/exercise-stats",
      params: { type, exerciseStats: JSON.stringify(exerciseStats) },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-black">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
      {/* Header and Profile (static) */}
      <View className="px-7">
        <View className="flex-row items-center justify-between mt-5">
          <Text className="text-xl font-rubik-bold text-white">Profile</Text>
          <Image source={icons.bell} className="size-5" style={{ tintColor: "white" }} />
        </View>

        <View className="flex-row items-center mt-7">
          <View className="relative">
            <Image
              source={{ uri: profileImage || "https://via.placeholder.com/150" }}
              style={{ width: 54, height: 54, borderRadius: 100 }}
            />
            <TouchableOpacity className="absolute bottom-0 right-0 p-2" onPress={pickImage}>
              <Image source={icons.edit} className="size-5" style={{ tintColor: "white" }} />
            </TouchableOpacity>
          </View>
          <View className="ml-4">
            <Text className="text-2xl font-rubik-bold text-white">{user?.name || "User"}</Text>
            <Text className="text-lg text-gray-400">Workouts</Text>
          </View>
        </View>
      </View>

      <View className="mt-5 px-5">
        <PredictionCard key={user?.$id || "guest"} ownerId={user?.$id} />
      </View>

      {/* Dashboard Section (static) */}
      <View className="mt-6 px-7">
        <View className="flex-row justify-between">
          <TouchableOpacity
            className="border border-gray-600 p-4 rounded-lg w-[48%]"
            onPress={() => navigateToExerciseStats("volume")}
          >
            <Text className="text-lg text-center font-rubik-bold text-white">Volume</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="border border-gray-600 p-4 rounded-lg w-[48%]"
            onPress={() => navigateToExerciseStats("reps")}
          >
            <Text className="text-lg text-center font-rubik-bold text-white">Reps</Text>
          </TouchableOpacity>
        </View>

        <View className="mt-12">
          <Text className="text-3xl font-rubik-bold text-white mb-6">Dashboard</Text>
          <View className="flex-row flex-wrap justify-between">
          <TouchableOpacity
            className="w-1/2 flex-row items-center mb-6"
            onPress={() => router.push("/(root)/info")} >
            <Ionicons name="information-circle-outline" size={24} color="white" className="mr-4" />
            <Text className="text-xl font-rubik-bold text-white">Info</Text>
            </TouchableOpacity>
            <TouchableOpacity className="w-1/2 flex-row items-center mb-6"
            onPress={() => router.push("/(root)/exercise")}>
              <Image source={icons.exercise} className="size-6 mr-4" style={{ tintColor: "white" }} />
              <Text className="text-xl font-rubik-bold text-white">Exercise</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="w-1/2 flex-row items-center"
              onPress={() => router.push("/(root)/measure")}
            >
              <Image source={icons.measure} className="size-6 mr-4" style={{ tintColor: "white" }} />
              <Text className="text-xl font-rubik-bold text-white">Measure</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="w-1/2 flex-row items-center"
              onPress={() => router.push("/calendar")}
            >
              <Image source={icons.calendar} className="size-6 mr-4" style={{ tintColor: "white" }} />
              <Text className="text-xl font-rubik-bold text-white">Calendar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Logout Button (static at the bottom) */}
      <View className="mt-12 px-7 items-center">
        <TouchableOpacity onPress={handleLogout} className="bg-red-600 p-4 rounded-lg w-full items-center">
          <Text className="text-lg font-rubik-bold text-white">Logout</Text>
        </TouchableOpacity>
      </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Profile;
