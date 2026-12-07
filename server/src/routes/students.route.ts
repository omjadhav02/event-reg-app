import { Router } from "express";

import {
  searchStudents,
  getStudentByPRN,
  createStudent
} from "../controllers/students.controller.js";

const router = Router();

router.get("/", searchStudents);
router.get("/prn/:prn", getStudentByPRN);
router.post("/", createStudent)

export default router;