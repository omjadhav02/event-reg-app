
import { api } from "./client";
import type {
  Student,
  StudentsResponse,
  StudentResponse,
} from "../types/student";

export const searchStudents = async (
  search: string
): Promise<Student[]> => {
  try {
    console.log("[STUDENTS] Searching:", search);

    const response = await api.get<StudentsResponse>("/students", {
      params: { search },
    });

    console.log(
      `[STUDENTS] Search completed. Found ${response.data.count} students.`
    );

    return response.data.data;
  } catch (error) {
    console.error("[STUDENTS] Search failed:", search, error);
    throw error;
  }
};

export const getStudentByPRN = async (
  prn: string
): Promise<Student> => {
  try {
    console.log("[STUDENTS] Fetching student:", prn);

    const response = await api.get<StudentResponse>(
      `/students/prn/${encodeURIComponent(prn)}`
    );

    console.log("[STUDENTS] Student fetched:", response.data.data.name);

    return response.data.data;
  } catch (error) {
    console.error("[STUDENTS] Fetch by PRN failed:", prn, error);
    throw error;
  }
};


export type CreateStudentInput = {
  prn: string;
  name: string;
  courseName: string;
  serialNo?: number;
  mobileNo?: string;
  address?: string;
};

export const createStudent = async (
  student: CreateStudentInput
): Promise<Student> => {
  try {
    console.log("[STUDENTS] Creating student:", student.prn);

    const response = await api.post<StudentResponse>(
      "/students",
      student
    );

    console.log(
      "[STUDENTS] Student created:",
      response.data.data.name
    );

    return response.data.data;
  } catch (error) {
    console.error(
      "[STUDENTS] Create student failed:",
      student.prn,
      error
    );
    throw error;
  }
};

export const getAllStudents = async (): Promise<Student[]> => {
  try {
    console.log("[STUDENTS] Fetching all students");

    const response = await api.get<StudentsResponse>("/students/all");

    console.log(
      `[STUDENTS] Retrieved ${response.data.count} students`
    );

    return response.data.data;
  } catch (error) {
    console.error("[STUDENTS] Fetch all failed:", error);
    throw error;
  }
};

export const deleteStudent = async (id: string): Promise<void> => {
  try {
    console.log("[STUDENTS] Deleting student:", id);

    await api.delete(`/students/${encodeURIComponent(id)}`);

    console.log("[STUDENTS] Student deleted:", id);
  } catch (error) {
    console.error("[STUDENTS] Delete failed:", id, error);
    throw error;
  }
};

export type BulkDeleteResponse = {
  success: boolean;
  message: string;
  summary: {
    requested: number;
    deleted: number;
    notFound: number;
  };
  data: Student[];
  notFoundIds: string[];
};

export const deleteStudentsBulk = async (
  ids: string[]
): Promise<BulkDeleteResponse> => {
  try {
    console.log("[STUDENTS] Bulk deleting:", ids.length);

    const response = await api.delete<BulkDeleteResponse>(
      "/students/bulk",
      { data: { ids } }
    );

    console.log(
      "[STUDENTS] Bulk delete completed:",
      response.data.summary
    );

    return response.data;
  } catch (error) {
    console.error("[STUDENTS] Bulk delete failed:", error);
    throw error;
  }
};


