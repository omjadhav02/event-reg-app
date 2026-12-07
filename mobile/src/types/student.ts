export interface Student {
  id: string;
  serialNo: number | null;
  prn: string;
  name: string;
  courseName: string;
  mobileNo: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentsResponse {
  success: boolean;
  count: number;
  data: Student[];
}

export interface StudentResponse {
  success: boolean;
  data: Student;
}