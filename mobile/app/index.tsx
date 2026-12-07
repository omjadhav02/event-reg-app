
import { useEffect, useState } from "react";
import axios from "axios";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { searchStudents } from "../src/api/students";
import type { Student } from "../src/types/student";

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

export default function HomeScreen() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  const {
    data: students = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["students", debouncedSearch],
    queryFn: () => searchStudents(debouncedSearch),
    enabled: debouncedSearch.length > 0,
    retry: 1,
  });

  const renderStudent = ({ item }: { item: Student }) => (
    <Pressable
      style={styles.studentCard}
      onPress={() => {
        Keyboard.dismiss();
        console.log("[NAVIGATION] Opening student:", item.prn);
        router.push(`/student/${encodeURIComponent(item.prn)}`);
      }}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {item.name.charAt(0).toUpperCase()}
        </Text>
      </View>

      <View style={styles.studentInfo}>
        <Text style={styles.studentName}>{item.name}</Text>
        <Text style={styles.studentPRN}>PRN: {item.prn}</Text>
        <Text style={styles.course}>{item.courseName}</Text>
      </View>

      <Text style={styles.arrow}>›</Text>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>EVENT MANAGEMENT</Text>
          <Text style={styles.title}>Students</Text>
          <Text style={styles.subtitle}>
            Find and view student registrations.
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Text style={styles.headerIconText}>ER</Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>⌕</Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Search name or PRN..."
          placeholderTextColor="#929AA5"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />

        {search.length > 0 && (
          <Pressable
            onPress={() => {
              setSearch("");
              setDebouncedSearch("");
              Keyboard.dismiss();
            }}
            hitSlop={10}
          >
            <Text style={styles.clearButton}>×</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {debouncedSearch ? "SEARCH RESULTS" : "GETTING STARTED"}
        </Text>

        {debouncedSearch.length > 0 && !isError && (
          <Text style={styles.resultCount}>
            {students.length} found
          </Text>
        )}
      </View>

      {!debouncedSearch ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>⌕</Text>
          </View>

          <Text style={styles.emptyTitle}>Find a student</Text>
          <Text style={styles.emptyDescription}>
            Enter a student's name or PRN to search the registration database.
          </Text>
        </View>
      ) : isLoading || isFetching ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#256B57" />
          <Text style={styles.loadingText}>Searching students...</Text>
        </View>
      ) : isError ? (
        <View style={styles.emptyContainer}>
          <View style={styles.errorIcon}>
            <Text style={styles.errorIconText}>!</Text>
          </View>

          <Text style={styles.emptyTitle}>Search failed</Text>

          <Text style={styles.emptyDescription}>
            {getErrorMessage(error)}
          </Text>

          <Pressable
            style={styles.retryButton}
            onPress={() => {
              console.log("[RETRY] Retrying student search:", debouncedSearch);
              refetch();
            }}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : students.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>No students found</Text>
          <Text style={styles.emptyDescription}>
            Try searching with another name or PRN.
          </Text>
        </View>
      ) : (
        <FlatList
          data={students}
          renderItem={renderStudent}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    paddingHorizontal: 22,
    paddingTop: 65,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: "#256B57",
    marginBottom: 9,
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: "#17221F",
  },
  subtitle: {
    fontSize: 14,
    color: "#78827E",
    marginTop: 5,
  },
  headerIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#E1F0EA",
    justifyContent: "center",
    alignItems: "center",
  },
  headerIconText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#256B57",
  },
  searchContainer: {
    height: 56,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E6EAE8",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 30,
  },
  searchIcon: {
    fontSize: 27,
    color: "#78827E",
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#17221F",
  },
  clearButton: {
    fontSize: 25,
    color: "#89938F",
    paddingLeft: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: "#89938F",
  },
  resultCount: {
    fontSize: 12,
    color: "#78827E",
  },
  studentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#ECEFED",
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "#E7F1EC",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  avatarText: {
    fontSize: 19,
    fontWeight: "700",
    color: "#256B57",
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#17221F",
    marginBottom: 4,
  },
  studentPRN: {
    fontSize: 12,
    color: "#697570",
    marginBottom: 3,
  },
  course: {
    fontSize: 12,
    color: "#929C97",
  },
  arrow: {
    fontSize: 27,
    color: "#A1AAA5",
    marginLeft: 8,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
    paddingBottom: 100,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#E7F1EC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyIconText: {
    fontSize: 35,
    color: "#256B57",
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
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#17221F",
    marginBottom: 9,
  },
  emptyDescription: {
    fontSize: 13,
    lineHeight: 21,
    color: "#858F8A",
    textAlign: "center",
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 100,
  },
  loadingText: {
    fontSize: 13,
    color: "#78827E",
    marginTop: 14,
  },
  retryButton: {
    backgroundColor: "#256B57",
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 18,
  },
  retryText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 13,
  },
  listContent: {
    paddingBottom: 30,
  },
});
