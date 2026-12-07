
import axios from "axios";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { getStudentByPRN } from "../../src/api/students";

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.response) {
      return `Server error (${error.response.status}): ${
        error.response.data?.message || "Request failed"
      }`;
    }

    if (error.request) {
      return "Cannot reach the server. Check your API URL, Wi-Fi and backend.";
    }

    return error.message;
  }

  return error instanceof Error ? error.message : "Unknown error";
}

export default function StudentDetailsScreen() {
  const { prn } = useLocalSearchParams<{ prn: string }>();

  const {
    data: student,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["student", prn],
    queryFn: () => getStudentByPRN(prn),
    enabled: !!prn,
    retry: 1,
  });

  if (isLoading || isFetching) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />

        <ActivityIndicator size="large" color="#256B57" />

        <Text style={styles.loadingText}>
          Loading student details...
        </Text>
      </View>
    );
  }

  if (isError || !student) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />

        <View style={styles.errorIcon}>
          <Text style={styles.errorIconText}>!</Text>
        </View>

        <Text style={styles.errorTitle}>
          {axios.isAxiosError(error) && error.response?.status === 404
            ? "Student not found"
            : "Unable to load student"}
        </Text>

        <Text style={styles.errorText}>
          {getErrorMessage(error)}
        </Text>

        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Go back</Text>
        </Pressable>

        <Pressable
          style={styles.retryButton}
          onPress={() => {
            console.log("[RETRY] Fetching student:", prn);
            refetch();
          }}
        >
          <Text style={styles.retryButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const initials = student.name
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          style={styles.back}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>‹  Back to students</Text>
        </Pressable>

        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>

          <Text style={styles.name}>{student.name}</Text>

          <Text style={styles.prn}>
            PRN: {student.prn}
          </Text>

          <View style={styles.status}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>Student found</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>
          STUDENT INFORMATION
        </Text>

        <View style={styles.detailsCard}>
          <Detail label="Full name" value={student.name} />
          <Detail label="PRN" value={student.prn} />
          <Detail label="Course" value={student.courseName} />
          <Detail label="Mobile number" value={student.mobileNo} />
          <Detail label="Address" value={student.address} last />
        </View>
      </ScrollView>
    </View>
  );
}

function Detail({
  label,
  value,
  last,
}: {
  label: string;
  value: string | null;
  last?: boolean;
}) {
  return (
    <View style={[styles.detailRow, last && styles.lastRow]}>
      <Text style={styles.detailLabel}>{label}</Text>

      <Text style={styles.detailValue}>
        {value || "Not available"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    paddingHorizontal: 22,
    paddingTop: 60,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  back: {
    paddingVertical: 12,
    marginBottom: 22,
  },
  backText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#256B57",
  },
  profile: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 26,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: "#ECEFED",
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: "#E1F0EA",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 25,
    fontWeight: "800",
    color: "#256B57",
  },
  name: {
    fontSize: 21,
    fontWeight: "700",
    color: "#17221F",
    textAlign: "center",
  },
  prn: {
    fontSize: 13,
    color: "#78827E",
    marginTop: 7,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EAF5EF",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 17,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#238B61",
    marginRight: 7,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#238B61",
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: "#89938F",
    marginBottom: 14,
  },
  detailsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: "#ECEFED",
    marginBottom: 30,
  },
  detailRow: {
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderBottomColor: "#EFF1EF",
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    fontSize: 12,
    color: "#89938F",
    marginBottom: 7,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#17221F",
  },
  center: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  loadingText: {
    marginTop: 14,
    color: "#78827E",
    fontSize: 13,
  },
  errorIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: "#FCEBEC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  errorIconText: {
    fontSize: 26,
    fontWeight: "700",
    color: "#D65C62",
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#17221F",
    textAlign: "center",
  },
  errorText: {
    color: "#78827E",
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
  backButton: {
    backgroundColor: "#256B57",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
  },
  backButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#256B57",
  },
  retryButtonText: {
    color: "#256B57",
    fontWeight: "600",
  },
});
