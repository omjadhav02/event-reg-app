import type { Request, Response } from "express";
import { ilike, or, eq } from "drizzle-orm";

import { db } from "../db/index.js";
import { students } from "../db/schema/students.js";
import { randomBytes } from "node:crypto";

// GET /api/students?search=om
export const searchStudents = async (
  req: Request,
  res: Response
) => {
  try {
    const search = String(req.query.search || "").trim();

    if (!search) {
      return res.status(400).json({
        success: false,
        message: "Search query is required",
      });
    }

    const result = await db
    .select({
      id: students.id,
      serialNo: students.serialNo,
      prn: students.prn,
      name: students.name,
      courseName: students.courseName,
      mobileNo: students.mobileNo,
      address: students.address,
      createdAt: students.createdAt,
      updatedAt: students.updatedAt,
    })
    .from(students)
    .where(
      or(
        ilike(students.name, `%${search}%`),
        ilike(students.prn, `%${search}%`)
      )
    )
    .limit(30);

    return res.status(200).json({
      success: true,
      count: result.length,
      data: result,
    });
  } catch (error) {
    console.error("Search students error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search students",
    });
  }
};

// GET /api/students/prn/:prn
export const getStudentByPRN = async (
  req: Request,
  res: Response
) => {
  try {
    const prn = req.params.prn;

    if (!prn || typeof prn !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid PRN",
      });
    }

    const [student] = await db
      .select({
        id: students.id,
        serialNo: students.serialNo,
        prn: students.prn,
        name: students.name,
        courseName: students.courseName,
        mobileNo: students.mobileNo,
        address: students.address,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      })
      .from(students)
      .where(eq(students.prn, prn))
      .limit(1);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: student,
    });
  } catch (error) {
    console.error("Get student error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch student",
    });
  }
};

// POST /api/students
export const createStudent = async (
  req: Request,
  res: Response
) => {
  try {
    const {
      serialNo,
      prn,
      name,
      courseName,
      mobileNo,
      address,
    } = req.body;

    // Validate required fields
    if (
      typeof prn !== "string" ||
      !prn.trim() ||
      typeof name !== "string" ||
      !name.trim() ||
      typeof courseName !== "string" ||
      !courseName.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "PRN, name and course name are required",
      });
    }

    // Validate optional fields
    if (
      serialNo !== undefined &&
      serialNo !== null &&
      (!Number.isInteger(serialNo) || serialNo < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Serial number must be a valid non-negative integer",
      });
    }

    if (
      mobileNo !== undefined &&
      mobileNo !== null &&
      typeof mobileNo !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile number",
      });
    }

    if (
      address !== undefined &&
      address !== null &&
      typeof address !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid address",
      });
    }

    const [student] = await db
      .insert(students)
      .values({
        serialNo: serialNo ?? null,
        prn: prn.trim(),
        name: name.trim(),
        courseName: courseName.trim(),
        mobileNo: mobileNo?.trim() || null,
        address: address?.trim() || null,
        qrToken: randomBytes(32).toString("hex"),
      })
      .returning({
        id: students.id,
        serialNo: students.serialNo,
        prn: students.prn,
        name: students.name,
        courseName: students.courseName,
        mobileNo: students.mobileNo,
        address: students.address,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      });

    return res.status(201).json({
      success: true,
      message: "Student created successfully",
      data: student,
    });
  } catch (error: unknown) {
    console.error("Create student error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return res.status(409).json({
        success: false,
        message: "A student with this PRN already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create student",
    });
  }
};