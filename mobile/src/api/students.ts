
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
