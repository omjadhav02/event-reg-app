
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import {
  createStudent,
  type CreateStudentInput,
} from "../src/api/students";

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  required?: boolean;
  keyboardType?: "default" | "numeric" | "phone-pad";
  multiline?: boolean;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
};

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  required = false,
  keyboardType = "default",
  multiline = false,
  autoCapitalize = "sentences",
}: FieldProps) {
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>

      <TextInput
        style={[
          styles.input,
          multiline && styles.multilineInput,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A0AAA5"
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
      />
    </View>
  );
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.response) {
      return (
        error.response.data?.message ||
        `Server error (${error.response.status})`
      );
    }

    if (error.request) {
      return "Cannot reach the server. Check your Wi-Fi and backend.";
    }

    return error.message;
  }

  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function AddStudentScreen() {
  const queryClient = useQueryClient();

  const [prn, setPrn] = useState("");
  const [name, setName] = useState("");
  const [courseName, setCourseName] = useState("");
  const [serialNo, setSerialNo] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [address, setAddress] = useState("");

  const mutation = useMutation({
    mutationFn: (student: CreateStudentInput) =>
      createStudent(student),

    onSuccess: async (student) => {
      console.log("[ADD STUDENT] Student saved successfully:", student.prn);

      await queryClient.invalidateQueries({
        queryKey: ["students"],
      });

      Alert.alert(
        "Student Added",
        `${student.name} has been added successfully.`,
        [
          {
            text: "Done",
            onPress: () => router.back(),
          },
        ]
      );
    },

    onError: (error) => {
      console.error("[ADD STUDENT] Save failed:", error);

      Alert.alert("Unable to Add Student", getErrorMessage(error));
    },
  });

  const handleSave = () => {
    const cleanPRN = prn.trim();
    const cleanName = name.trim();
    const cleanCourse = courseName.trim();
    const cleanSerial = serialNo.trim();
    const cleanMobile = mobileNo.trim();
    const cleanAddress = address.trim();

    if (!cleanPRN || !cleanName || !cleanCourse) {
      Alert.alert(
        "Required Fields",
        "Please enter PRN, student name and course name."
      );
      return;
    }

    if (cleanSerial && !/^\d+$/.test(cleanSerial)) {
      Alert.alert(
        "Invalid Serial Number",
        "Serial number must be a valid whole number."
      );
      return;
    }

    if (cleanMobile && !/^[0-9+\-\s()]{7,20}$/.test(cleanMobile)) {
      Alert.alert(
        "Invalid Mobile Number",
        "Please enter a valid mobile number."
      );
      return;
    }

    const student: CreateStudentInput = {
      prn: cleanPRN,
      name: cleanName,
      courseName: cleanCourse,
      ...(cleanSerial ? { serialNo: Number(cleanSerial) } : {}),
      ...(cleanMobile ? { mobileNo: cleanMobile } : {}),
      ...(cleanAddress ? { address: cleanAddress } : {}),
    };

    console.log("[ADD STUDENT] Submitting student:", cleanPRN);
    mutation.mutate(student);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            hitSlop={10}
          >
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>STUDENT MANAGEMENT</Text>
            <Text style={styles.title}>Add Student</Text>
            <Text style={styles.subtitle}>
              Enter the student's registration details.
            </Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Required Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>BASIC INFORMATION</Text>

            <FormField
              label="PRN"
              value={prn}
              onChangeText={setPrn}
              placeholder="Enter registration number"
              required
              autoCapitalize="characters"
            />

            <FormField
              label="Student Name"
              value={name}
              onChangeText={setName}
              placeholder="Enter full name"
              required
            />

            <FormField
              label="Course Name"
              value={courseName}
              onChangeText={setCourseName}
              placeholder="e.g. MCA, BCA, MBA"
              required
            />
          </View>

          {/* Optional Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ADDITIONAL INFORMATION</Text>

            <FormField
              label="Serial Number"
              value={serialNo}
              onChangeText={setSerialNo}
              placeholder="Enter serial number"
              keyboardType="numeric"
              autoCapitalize="none"
            />

            <FormField
              label="Mobile Number"
              value={mobileNo}
              onChangeText={setMobileNo}
              placeholder="Enter mobile number"
              keyboardType="phone-pad"
              autoCapitalize="none"
            />

            <FormField
              label="Address"
              value={address}
              onChangeText={setAddress}
              placeholder="Enter residential address"
              multiline
            />
          </View>

          <Text style={styles.note}>
            Fields marked with * are required.
          </Text>

          {/* Save */}
          <Pressable
            style={({ pressed }) => [
              styles.saveButton,
              pressed && !mutation.isPending && styles.saveButtonPressed,
              mutation.isPending && styles.saveButtonDisabled,
            ]}
            onPress={handleSave}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <>
                <ActivityIndicator color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Saving Student...</Text>
              </>
            ) : (
              <Text style={styles.saveButtonText}>Save Student</Text>
            )}
          </Pressable>

          <Pressable
            style={styles.cancelButton}
            onPress={() => router.back()}
            disabled={mutation.isPending}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F7F8FA",
  },
  container: {
    flex: 1,
    paddingHorizontal: 22,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    marginBottom: 26,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E6EAE8",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  backIcon: {
    fontSize: 32,
    lineHeight: 36,
    color: "#256B57",
    marginTop: -3,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.3,
    color: "#256B57",
    marginBottom: 5,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#17221F",
  },
  subtitle: {
    fontSize: 12,
    color: "#78827E",
    marginTop: 4,
  },
  scrollContent: {
    paddingBottom: 35,
  },
  section: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 17,
    borderWidth: 1,
    borderColor: "#E9EEEB",
    marginBottom: 17,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: "#89938F",
    marginBottom: 18,
  },
  fieldContainer: {
    marginBottom: 17,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#34413B",
    marginBottom: 8,
  },
  required: {
    color: "#D65C62",
  },
  input: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: "#E4EAE6",
    borderRadius: 11,
    paddingHorizontal: 13,
    fontSize: 14,
    color: "#17221F",
    backgroundColor: "#FBFCFB",
  },
  multilineInput: {
    minHeight: 90,
    paddingTop: 13,
  },
  note: {
    fontSize: 12,
    color: "#89938F",
    marginBottom: 17,
  },
  saveButton: {
    minHeight: 54,
    borderRadius: 13,
    backgroundColor: "#256B57",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  saveButtonPressed: {
    opacity: 0.85,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  cancelButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#78827E",
  },
});
