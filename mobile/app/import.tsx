
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { File } from "expo-file-system";
import * as XLSX from "xlsx";
import axios from "axios";

import { api } from "../src/api/client";

type PreviewStudent = {
  prn: string;
  name: string;
  courseName: string;
  mobileNo: string;
};

type ImportSummary = {
  total: number;
  imported: number;
  duplicates: number;
  invalid: number;
};

type SelectedImportFile = {
  uri: string;
  name: string;
  size: number;
  mimeType: string;
};

type ImportFileType = {
  extension: "csv" | "xlsx" | "xls";
  mimeType: string;
};

const COLORS = {
  primary: "#256B57",
  background: "#F7F8FA",
  surface: "#FFFFFF",
  text: "#17201D",
  secondary: "#66736D",
  border: "#E1E7E3",
  success: "#238B73",
  error: "#D65C62",
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const MIME_TYPES: Record<string, ImportFileType> = {
  "text/csv": {
    extension: "csv",
    mimeType: "text/csv",
  },
  "application/csv": {
    extension: "csv",
    mimeType: "text/csv",
  },
  "application/vnd.ms-excel": {
    extension: "xls",
    mimeType: "application/vnd.ms-excel",
  },
  "application/msexcel": {
    extension: "xls",
    mimeType: "application/vnd.ms-excel",
  },
  "application/xls": {
    extension: "xls",
    mimeType: "application/vnd.ms-excel",
  },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    extension: "xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
};

export default function ImportScreen() {
  const [selectedFile, setSelectedFile] =
    useState<SelectedImportFile | null>(null);

  const [preview, setPreview] = useState<PreviewStudent[]>([]);
  const [totalRows, setTotalRows] = useState(0);

  const [isReading, setIsReading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [result, setResult] = useState<ImportSummary | null>(null);

  const normalizeKey = (key: string) =>
    key.toLowerCase().replace(/[^a-z0-9]/g, "");

  const getValue = (
    row: Record<string, unknown>,
    aliases: string[]
  ): string => {
    for (const [key, value] of Object.entries(row)) {
      if (aliases.includes(normalizeKey(key))) {
        return String(value ?? "").trim();
      }
    }

    return "";
  };

  const getFileTypeFromBytes = (
    data: ArrayBuffer
  ): ImportFileType | null => {
    const bytes = new Uint8Array(data);

    // XLSX files are ZIP containers.
    if (
      bytes.length >= 4 &&
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      bytes[2] === 0x03 &&
      bytes[3] === 0x04
    ) {
      return {
        extension: "xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    }

    // Older XLS files use the OLE Compound File signature.
    if (
      bytes.length >= 8 &&
      bytes[0] === 0xd0 &&
      bytes[1] === 0xcf &&
      bytes[2] === 0x11 &&
      bytes[3] === 0xe0 &&
      bytes[4] === 0xa1 &&
      bytes[5] === 0xb1 &&
      bytes[6] === 0x1a &&
      bytes[7] === 0xe1
    ) {
      return {
        extension: "xls",
        mimeType: "application/vnd.ms-excel",
      };
    }

    // Otherwise, check whether the file looks like text/CSV.
    if (bytes.length > 0) {
      const sample = bytes.slice(0, Math.min(bytes.length, 4096));

      let printableCharacters = 0;

      for (const byte of sample) {
        if (
          byte === 9 ||
          byte === 10 ||
          byte === 13 ||
          (byte >= 32 && byte <= 126) ||
          byte >= 128
        ) {
          printableCharacters++;
        }
      }

      const printableRatio =
        printableCharacters / sample.length;

      if (printableRatio > 0.85) {
        return {
          extension: "csv",
          mimeType: "text/csv",
        };
      }
    }

    return null;
  };

  const detectFileType = (
    fileName: string,
    mimeType: string,
    fileData: ArrayBuffer
  ): ImportFileType | null => {
    const normalizedMime = mimeType
      .split(";")[0]
      .trim()
      .toLowerCase();

    const normalizedName = fileName.toLowerCase();

    // First, trust a recognized filename extension.
    if (normalizedName.endsWith(".xlsx")) {
      return {
        extension: "xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    }

    if (normalizedName.endsWith(".xls")) {
      return {
        extension: "xls",
        mimeType: "application/vnd.ms-excel",
      };
    }

    if (normalizedName.endsWith(".csv")) {
      return {
        extension: "csv",
        mimeType: "text/csv",
      };
    }

    // Next, try the MIME type.
    if (MIME_TYPES[normalizedMime]) {
      return MIME_TYPES[normalizedMime];
    }

    // Finally, inspect the actual file contents.
    return getFileTypeFromBytes(fileData);
  };

  const getSafeFileName = (
    originalName: string,
    fileType: ImportFileType
  ) => {
    const hasValidExtension = /\.(csv|xls|xlsx)$/i.test(originalName);

    if (hasValidExtension) {
      return originalName;
    }

    return `student_import.${fileType.extension}`;
  };

  const pickFile = async () => {
    try {
      setResult(null);

      console.log("[IMPORT] Opening native file picker...");

      const pickerResult = await File.pickFileAsync({
        mimeTypes: ["*/*"],
        multipleFiles: false,
      });

      if (pickerResult.canceled) {
        console.log("[IMPORT] File selection cancelled.");
        return;
      }

      const pickedFile = pickerResult.result;

      if (!pickedFile) {
        throw new Error("No file was selected.");
      }

      console.log("[IMPORT] Selected file metadata:", {
        name: pickedFile.name,
        uri: pickedFile.uri,
        type: pickedFile.type,
        extension: pickedFile.extension,
        size: pickedFile.size,
      });

      setIsReading(true);
      setSelectedFile(null);
      setPreview([]);
      setTotalRows(0);

      if (pickedFile.size > MAX_FILE_SIZE) {
        throw new Error("File size must not exceed 10 MB.");
      }

      console.log("[IMPORT] Reading selected file...");

      // Read directly from the native Expo File object.
      const fileData = await pickedFile.arrayBuffer();

      if (fileData.byteLength === 0) {
        throw new Error("The selected file is empty.");
      }

      console.log("[IMPORT] File read successfully:", {
        size: fileData.byteLength,
      });

      const detectedType = detectFileType(
        pickedFile.name,
        pickedFile.type,
        fileData
      );

      if (!detectedType) {
        throw new Error(
          `Unable to identify this file format.

Name: ${pickedFile.name}
MIME type: ${pickedFile.type || "Unknown"}

Please select a CSV, XLS, or XLSX file.`
        );
      }

      const safeFileName = getSafeFileName(
        pickedFile.name,
        detectedType
      );

      console.log("[IMPORT] Detected file format:", {
        originalName: pickedFile.name,
        safeFileName,
        extension: detectedType.extension,
        mimeType: detectedType.mimeType,
      });

      const workbook = XLSX.read(fileData, {
        type: "array",
      });

      const firstSheetName = workbook.SheetNames[0];

      if (!firstSheetName) {
        throw new Error("The file contains no worksheets.");
      }

      const worksheet = workbook.Sheets[firstSheetName];

      if (!worksheet) {
        throw new Error("Unable to read the worksheet.");
      }

      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        worksheet,
        {
          defval: "",
          raw: false,
        }
      );

      if (rows.length === 0) {
        throw new Error("No student records found in this file.");
      }

      const previewRows: PreviewStudent[] = rows
        .slice(0, 5)
        .map((row) => ({
          prn: getValue(row, [
            "prn",
            "prnnumber",
            "registrationnumber",
          ]),
          name: getValue(row, [
            "name",
            "studentname",
            "fullname",
          ]),
          courseName: getValue(row, [
            "coursename",
            "course",
            "program",
            "programme",
          ]),
          mobileNo: getValue(row, [
            "mobileno",
            "mobile",
            "phonenumber",
            "contact",
          ]),
        }));

      setSelectedFile({
        uri: pickedFile.uri,
        name: safeFileName,
        size: fileData.byteLength,
        mimeType: detectedType.mimeType,
      });

      setPreview(previewRows);
      setTotalRows(rows.length);

      console.log("[IMPORT] Preview ready:", {
        totalRows: rows.length,
        previewRows: previewRows.length,
      });
    } catch (error) {
      console.error("[IMPORT] File reading error:", error);

      setSelectedFile(null);
      setPreview([]);
      setTotalRows(0);

      Alert.alert(
        "File error",
        error instanceof Error
          ? error.message
          : "Unable to read the selected file."
      );
    } finally {
      setIsReading(false);
    }
  };

  const uploadFile = async () => {
    if (!selectedFile) {
      Alert.alert("No file selected", "Please select a file first.");
      return;
    }

    try {
      setIsUploading(true);

      console.log("[IMPORT] Starting upload:", {
        name: selectedFile.name,
        uri: selectedFile.uri,
        mimeType: selectedFile.mimeType,
      });

      const formData = new FormData();

      formData.append(
        "file",
        {
          uri: selectedFile.uri,
          name: selectedFile.name,
          type: selectedFile.mimeType,
        } as any
      );

      const response = await api.post(
        "/students/import",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
          timeout: 120000,
        }
      );

      const summary: ImportSummary = response.data.summary;

      console.log("[IMPORT] Upload successful:", summary);

      setResult(summary);

      Alert.alert(
        "Import completed",
        `${summary.imported} students imported successfully.`
      );
    } catch (error) {
      console.error("[IMPORT] Upload failed:", error);

      let message =
        "Something went wrong while importing students.";

      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.message ??
          (error.response
            ? `Server error: ${error.response.status}`
            : "Unable to connect to the server. Check your network.");
      }

      Alert.alert("Import failed", message);
    } finally {
      setIsUploading(false);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    setPreview([]);
    setTotalRows(0);
    setResult(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar style="dark" />

      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Text style={styles.backText}>‹</Text>
          </Pressable>

          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Import Students</Text>
            <Text style={styles.headerSubtitle}>
              Upload CSV or Excel data
            </Text>
          </View>
        </View>

        {/* Main content */}
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>
              Student data import
            </Text>

            <Text style={styles.infoDescription}>
              Select a spreadsheet containing student details.
              Review the preview and save the records to your database.
            </Text>

            <Text style={styles.supportedText}>
              Supported formats: CSV, XLS, XLSX
            </Text>

            <Text style={styles.supportedText}>
              Maximum file size: 10 MB
            </Text>
          </View>

          {!selectedFile && (
            <Pressable
              style={({ pressed }) => [
                styles.pickButton,
                pressed && styles.pressedButton,
              ]}
              onPress={pickFile}
              disabled={isReading}
            >
              {isReading ? (
                <ActivityIndicator color={COLORS.primary} />
              ) : (
                <>
                  <Text style={styles.pickIcon}>＋</Text>

                  <Text style={styles.pickTitle}>
                    Choose a file
                  </Text>

                  <Text style={styles.pickSubtitle}>
                    Browse files on your device
                  </Text>
                </>
              )}
            </Pressable>
          )}

          {selectedFile && (
            <View style={styles.fileCard}>
              <View style={styles.fileIcon}>
                <Text style={styles.fileIconText}>
                  {selectedFile.name.split(".").pop()?.toUpperCase()}
                </Text>
              </View>

              <View style={styles.fileInfo}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {selectedFile.name}
                </Text>

                <Text style={styles.fileSize}>
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </Text>
              </View>

              <Pressable onPress={removeFile}>
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            </View>
          )}

          {isReading && (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.loadingText}>
                Reading spreadsheet...
              </Text>
            </View>
          )}

          {selectedFile && !isReading && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>File preview</Text>

                <Text style={styles.rowCount}>
                  {totalRows} records
                </Text>
              </View>

              <View style={styles.previewCard}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.columnText, styles.prnColumn]}>
                    PRN
                  </Text>

                  <Text style={[styles.columnText, styles.nameColumn]}>
                    Student
                  </Text>

                  <Text style={[styles.columnText, styles.courseColumn]}>
                    Course
                  </Text>
                </View>

                {preview.map((student, index) => (
                  <View
                    key={`${student.prn}-${index}`}
                    style={styles.tableRow}
                  >
                    <Text
                      style={[styles.cellText, styles.prnColumn]}
                      numberOfLines={1}
                    >
                      {student.prn || "—"}
                    </Text>

                    <Text
                      style={[styles.cellText, styles.nameColumn]}
                      numberOfLines={1}
                    >
                      {student.name || "—"}
                    </Text>

                    <Text
                      style={[styles.cellText, styles.courseColumn]}
                      numberOfLines={1}
                    >
                      {student.courseName || "—"}
                    </Text>
                  </View>
                ))}

                {totalRows > 5 && (
                  <Text style={styles.moreText}>
                    And {totalRows - 5} more records...
                  </Text>
                )}
              </View>

              <Text style={styles.note}>
                Required columns: PRN, Name, Course Name.
                Existing PRNs will be skipped.
              </Text>

              <Pressable
                style={[
                  styles.saveButton,
                  isUploading && styles.disabledButton,
                ]}
                onPress={uploadFile}
                disabled={isUploading}
              >
                {isUploading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    Save Students
                  </Text>
                )}
              </Pressable>

              <Pressable
                style={styles.changeButton}
                onPress={pickFile}
                disabled={isUploading}
              >
                <Text style={styles.changeButtonText}>
                  Choose another file
                </Text>
              </Pressable>
            </>
          )}

          {result && (
            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>
                Import summary
              </Text>

              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Total records</Text>
                <Text style={styles.resultValue}>
                  {result.total}
                </Text>
              </View>

              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Imported</Text>
                <Text style={[styles.resultValue, styles.successText]}>
                  {result.imported}
                </Text>
              </View>

              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Duplicates</Text>
                <Text style={styles.resultValue}>
                  {result.duplicates}
                </Text>
              </View>

              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Invalid</Text>
                <Text style={[styles.resultValue, styles.errorText]}>
                  {result.invalid}
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },

  backText: {
    fontSize: 32,
    color: COLORS.text,
    lineHeight: 36,
    marginTop: -4,
  },

  headerContent: {
    flex: 1,
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.text,
  },

  headerSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 3,
  },

  content: {
    padding: 20,
    paddingBottom: 40,
  },

  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  infoTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 8,
  },

  infoDescription: {
    fontSize: 13,
    color: COLORS.secondary,
    lineHeight: 20,
  },

  supportedText: {
    fontSize: 12,
    color: COLORS.primary,
    marginTop: 8,
    fontWeight: "600",
  },

  pickButton: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.primary,
    borderRadius: 18,
    minHeight: 175,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  pressedButton: {
    opacity: 0.75,
  },

  pickIcon: {
    fontSize: 34,
    color: COLORS.primary,
    marginBottom: 8,
  },

  pickTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.primary,
  },

  pickSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 6,
  },

  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  fileIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#E8F3EF",
    justifyContent: "center",
    alignItems: "center",
  },

  fileIconText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  fileInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },

  fileName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },

  fileSize: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 5,
  },

  removeText: {
    color: COLORS.error,
    fontSize: 12,
    fontWeight: "600",
  },

  loadingCard: {
    padding: 24,
    alignItems: "center",
  },

  loadingText: {
    marginTop: 10,
    color: COLORS.secondary,
    fontSize: 13,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 24,
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },

  rowCount: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: "600",
  },

  previewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },

  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#EFF3F0",
    paddingVertical: 12,
    paddingHorizontal: 12,
  },

  tableRow: {
    flexDirection: "row",
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  columnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.secondary,
  },

  cellText: {
    fontSize: 11,
    color: COLORS.text,
  },

  prnColumn: {
    flex: 1.1,
  },

  nameColumn: {
    flex: 1.5,
  },

  courseColumn: {
    flex: 1,
  },

  moreText: {
    fontSize: 11,
    color: COLORS.secondary,
    padding: 12,
    textAlign: "center",
  },

  note: {
    fontSize: 12,
    color: COLORS.secondary,
    lineHeight: 19,
    marginTop: 12,
    marginBottom: 18,
  },

  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },

  disabledButton: {
    opacity: 0.65,
  },

  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  changeButton: {
    alignItems: "center",
    paddingVertical: 15,
  },

  changeButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "600",
  },

  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    marginTop: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  resultTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 14,
  },

  resultRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  resultLabel: {
    fontSize: 13,
    color: COLORS.secondary,
  },

  resultValue: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "700",
  },

  successText: {
    color: COLORS.success,
  },

  errorText: {
    color: COLORS.error,
  },
});
