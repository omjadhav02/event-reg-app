
import { Router } from "express";

import {
  searchStudents,
  getStudentByPRN,
  createStudent,
  importStudents,
  deleteStudent,
  deleteStudentsBulk,
  getAllStudents,
} from "../controllers/students.controller.js";

import { uploadStudentFile } from "../middleware/upload.middleware.js";

const router = Router();

router.post("/import", uploadStudentFile, importStudents);

// Bulk deletion
router.delete("/bulk", deleteStudentsBulk);

// Get all students
router.get("/all", getAllStudents);

// Existing routes
router.get("/", searchStudents);
router.get("/prn/:prn", getStudentByPRN);
router.post("/", createStudent);
router.delete("/:id", deleteStudent);

export default router;
