
import { useMemo, useState } from "react";
import axios from "axios";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";

import {
  getAllStudents,
  deleteStudent,
  deleteStudentsBulk,
} from "../src/api/students";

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
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Fetch all students
  const {
    data: allStudents = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["students"],
    queryFn: getAllStudents,
    retry: 1,
  });

  // Local search
  const students = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return allStudents;

    return allStudents.filter(
      (student) =>
        student.name.toLowerCase().includes(value) ||
        student.prn.toLowerCase().includes(value) ||
        student.courseName.toLowerCase().includes(value)
    );
  }, [allStudents, search]);

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 1) {
        await deleteStudent(ids[0]!);
        return { deleted: 1 };
      }

      const response = await deleteStudentsBulk(ids);

      return {
        deleted: response.summary.deleted,
      };
    },

    onSuccess: async (result) => {
      console.log("[DELETE] Completed:", result);

      setSelectedIds([]);
      setSelectionMode(false);

      await queryClient.invalidateQueries({
        queryKey: ["students"],
      });

      Alert.alert(
        "Deletion Successful",
        `${result.deleted} student(s) deleted successfully.`
      );
    },

    onError: (error) => {
      console.error("[DELETE] Failed:", error);

      Alert.alert(
        "Delete Failed",
        getErrorMessage(error)
      );
    },
  });

  // Navigation
  const openImportScreen = () => {
    Keyboard.dismiss();
    console.log("[NAVIGATION] Opening import screen");
    router.push("/import");
  };

  const openAddStudentScreen = () => {
    Keyboard.dismiss();
    console.log("[NAVIGATION] Opening add student screen");
    router.push("/add-student");
  };

  // Selection
  const toggleSelection = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  const startSelection = (id?: string) => {
    setSelectionMode(true);

    if (id) {
      setSelectedIds([id]);
    }
  };

  const cancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const toggleSelectAll = () => {
    const visibleIds = students.map((student) => student.id);

    const allVisibleSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedIds.includes(id));

    if (allVisibleSelected) {
      setSelectedIds((current) =>
        current.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedIds((current) =>
        Array.from(new Set([...current, ...visibleIds]))
      );
    }
  };

  // Delete confirmation
  const confirmDelete = (ids: string[]) => {
    if (ids.length === 0 || deleteMutation.isPending) return;

    Alert.alert(
      ids.length === 1 ? "Delete Student?" : "Delete Students?",
      ids.length === 1
        ? "This student will be permanently deleted. This action cannot be undone."
        : `Are you sure you want to permanently delete ${ids.length} students? This action cannot be undone.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteMutation.mutate(ids),
        },
      ]
    );
  };

  // Student card
  const renderStudent = ({ item }: { item: Student }) => {
    const selected = selectedIds.includes(item.id);

    return (
      <Pressable
        style={[
          styles.studentCard,
          selected && styles.selectedStudentCard,
        ]}
        onPress={() => {
          if (selectionMode) {
            toggleSelection(item.id);
            return;
          }

          Keyboard.dismiss();

          console.log("[NAVIGATION] Opening student:", item.prn);

          router.push(
            `/student/${encodeURIComponent(item.prn)}`
          );
        }}
        onLongPress={() => {
          if (!selectionMode) {
            console.log("[SELECTION] Selecting student:", item.id);
            startSelection(item.id);
          }
        }}
        delayLongPress={450}
      >
        {selectionMode && (
          <View
            style={[
              styles.selectionCircle,
              selected && styles.selectionCircleActive,
            ]}
          >
            {selected && (
              <Text style={styles.selectionCheck}>✓</Text>
            )}
          </View>
        )}

        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {item.name.charAt(0).toUpperCase()}
          </Text>
        </View>

        <View style={styles.studentInfo}>
          <Text style={styles.studentName}>{item.name}</Text>
          <Text style={styles.studentPRN}>
            PRN: {item.prn}
          </Text>
          <Text style={styles.course}>
            {item.courseName}
          </Text>
        </View>

        {!selectionMode && (
          <Text style={styles.arrow}>›</Text>
        )}
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.eyebrow}>EVENT MANAGEMENT</Text>

          <Text style={styles.title}>Students</Text>

          <Text style={styles.subtitle}>
            Manage your student registrations.
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Text style={styles.headerIconText}>ER</Text>
        </View>
      </View>

      {/* Add Student */}
      <Pressable
        style={({ pressed }) => [
          styles.actionButton,
          pressed && styles.actionButtonPressed,
        ]}
        onPress={openAddStudentScreen}
      >
        <View style={styles.actionIcon}>
          <Text style={styles.actionIconText}>+</Text>
        </View>

        <View style={styles.actionContent}>
          <Text style={styles.importTitle}>Add Student</Text>
          <Text style={styles.importSubtitle}>
            Register a student manually
          </Text>
        </View>

        <Text style={styles.importArrow}>›</Text>
      </Pressable>

      {/* Import Students */}
      <Pressable
        style={({ pressed }) => [
          styles.actionButton,
          styles.importActionButton,
          pressed && styles.actionButtonPressed,
        ]}
        onPress={openImportScreen}
      >
        <View style={styles.actionIcon}>
          <Text style={styles.importIcon}>↑</Text>
        </View>

        <View style={styles.actionContent}>
          <Text style={styles.importTitle}>Import Students</Text>
          <Text style={styles.importSubtitle}>
            Upload CSV or Excel spreadsheet
          </Text>
        </View>

        <Text style={styles.importArrow}>›</Text>
      </Pressable>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>⌕</Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Search name, PRN or course..."
          placeholderTextColor="#929AA5"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>

      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            ALL STUDENTS
          </Text>

          <Text style={styles.totalCount}>
            {students.length} of {allStudents.length} students
          </Text>
        </View>

        {!selectionMode ? (
          <Pressable
            style={styles.selectButton}
            onPress={() => startSelection()}
            disabled={students.length === 0}
          >
            <Text style={styles.selectButtonText}>Select</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={cancelSelection}
            style={styles.cancelSelectButton}
          >
            <Text style={styles.cancelSelectText}>Cancel</Text>
          </Pressable>
        )}
      </View>

      {/* Loading */}
      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator
            size="large"
            color="#256B57"
          />

          <Text style={styles.loadingText}>
            Loading students...
          </Text>
        </View>
      ) : isError ? (
        <View style={styles.emptyContainer}>
          <View style={styles.errorIcon}>
            <Text style={styles.errorIconText}>!</Text>
          </View>

          <Text style={styles.emptyTitle}>
            Unable to load students
          </Text>

          <Text style={styles.emptyDescription}>
            {getErrorMessage(error)}
          </Text>

          <Pressable
            style={styles.retryButton}
            onPress={() => refetch()}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : students.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>⌕</Text>
          </View>

          <Text style={styles.emptyTitle}>
            {search ? "No students found" : "No students yet"}
          </Text>

          <Text style={styles.emptyDescription}>
            {search
              ? "Try searching with another name, PRN or course."
              : "Add a student manually or import a spreadsheet to get started."}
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
          extraData={{ selectionMode, selectedIds }}
        />
      )}

      {/* Bulk Delete Bar */}
      {selectionMode && !isLoading && !isError && (
        <View style={styles.deleteBar}>
          <View style={styles.deleteBarInfo}>
            <Text style={styles.selectedCount}>
              {selectedIds.length} selected
            </Text>

            <Pressable onPress={toggleSelectAll}>
              <Text style={styles.selectAllText}>
                {students.length > 0 &&
                students.every((student) =>
                  selectedIds.includes(student.id)
                )
                  ? "Deselect all"
                  : "Select all"}
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={[
              styles.deleteButton,
              (selectedIds.length === 0 ||
                deleteMutation.isPending) &&
                styles.deleteButtonDisabled,
            ]}
            disabled={
              selectedIds.length === 0 ||
              deleteMutation.isPending
            }
            onPress={() => confirmDelete(selectedIds)}
          >
            {deleteMutation.isPending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.deleteButtonText}>
                Delete ({selectedIds.length})
              </Text>
            )}
          </Pressable>
        </View>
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

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 22,
  },
  headerContent: {
    flex: 1,
    paddingRight: 12,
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

  // Action Buttons
  actionButton: {
    width: "100%",
    minHeight: 72,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E1EAE5",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 11,
    marginBottom: 11,
  },
  actionButtonPressed: {
    backgroundColor: "#F0F6F3",
    opacity: 0.9,
  },
  importActionButton: {
    marginBottom: 18,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: "#E7F1EC",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  actionIconText: {
    fontSize: 28,
    fontWeight: "500",
    color: "#256B57",
  },
  actionContent: {
    flex: 1,
    justifyContent: "center",
  },
  importIcon: {
    fontSize: 27,
    lineHeight: 32,
    fontWeight: "600",
    color: "#256B57",
  },
  importTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#17221F",
  },
  importSubtitle: {
    fontSize: 11,
    color: "#858F8A",
    marginTop: 5,
  },
  importArrow: {
    fontSize: 24,
    color: "#256B57",
    lineHeight: 27,
    marginTop: -2,
  },

  // Search
  searchContainer: {
    height: 56,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E6EAE8",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 22,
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

  // Section Header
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
  totalCount: {
    fontSize: 11,
    color: "#929C97",
    marginTop: 4,
  },

  // Student Cards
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
  selectedStudentCard: {
    borderColor: "#256B57",
    backgroundColor: "#F0F7F3",
  },
  selectionCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "#B7C4BD",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  selectionCircleActive: {
    backgroundColor: "#256B57",
    borderColor: "#256B57",
  },
  selectionCheck: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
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

  // Empty States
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

  // Loading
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

  // Retry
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

  // Selection
  selectButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: "#E7F1EC",
  },
  selectButtonText: {
    color: "#256B57",
    fontSize: 12,
    fontWeight: "700",
  },
  cancelSelectButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cancelSelectText: {
    color: "#78827E",
    fontSize: 12,
    fontWeight: "600",
  },

  // Delete Bar
  deleteBar: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5EAE7",
    paddingHorizontal: 15,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: -22,
  },
  deleteBarInfo: {
    flex: 1,
  },
  selectedCount: {
    color: "#17221F",
    fontSize: 14,
    fontWeight: "700",
  },
  selectAllText: {
    color: "#256B57",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 4,
  },
  deleteButton: {
    backgroundColor: "#D65C62",
    paddingHorizontal: 20,
    minWidth: 115,
    height: 43,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteButtonDisabled: {
    opacity: 0.45,
  },
  deleteButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  listContent: {
    paddingBottom: 30,
  },
});
