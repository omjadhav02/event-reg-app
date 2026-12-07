import type { Request, Response } from "express";
import { ilike, or, eq, inArray } from "drizzle-orm";

import { db } from "../db/index.js";
import { students } from "../db/schema/students.js";
import { randomBytes } from "node:crypto";
import * as XLSX from "xlsx";



// GET /api/students/all
export const getAllStudents = async (
  req: Request,
  res: Response
) => {
  try {
    console.log("[STUDENTS] Fetching all students");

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
      .orderBy(students.name);

    console.log(
      `[STUDENTS] Retrieved ${result.length} students`
    );

    return res.status(200).json({
      success: true,
      count: result.length,
      data: result,
    });
  } catch (error) {
    console.error("[STUDENTS] Fetch all error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch students",
    });
  }
};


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

export const importStudents = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    console.log("[STUDENT IMPORT] Import request received");

    if (!req.file) {
      res.status(400).json({
        success: false,
        message: "Please select a CSV or Excel file.",
      });
      return;
    }

    console.log("[STUDENT IMPORT] File:", req.file.originalname);
    console.log("[STUDENT IMPORT] Size:", req.file.size);

    // Read uploaded Excel/CSV file
    const workbook = XLSX.read(req.file.buffer, {
      type: "buffer",
    });

    const firstSheetName = workbook.SheetNames[0];

    if (!firstSheetName) {
      res.status(400).json({
        success: false,
        message: "The uploaded file contains no worksheets.",
      });
      return;
    }

    const worksheet = workbook.Sheets[firstSheetName];

    if (!worksheet) {
      res.status(400).json({
        success: false,
        message: "Unable to read the first worksheet.",
      });
      return;
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      worksheet,
      {
        defval: "",
        raw: false,
      }
    );

    if (rows.length === 0) {
      res.status(400).json({
        success: false,
        message: "The uploaded file contains no student records.",
      });
      return;
    }

    // Normalize column names
    const normalizeKey = (key: string): string =>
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

    // Valid students ready for insertion
    const validStudents: Array<{
      serialNo: number | null;
      prn: string;
      name: string;
      courseName: string;
      mobileNo: string | null;
      address: string | null;
      qrToken: string;
    }> = [];

    // Invalid rows with reasons
    const invalidRows: Array<{
      row: number;
      errors: string[];
    }> = [];

    const seenPRNs = new Set<string>();
    let duplicatesInFile = 0;

    // Validate spreadsheet rows
    rows.forEach((row, index) => {
      const spreadsheetRow = index + 2;
      const errors: string[] = [];

      const prn = getValue(row, [
        "prn",
        "prnnumber",
        "registrationnumber",
      ]);

      const name = getValue(row, [
        "name",
        "studentname",
        "fullname",
      ]);

      const courseName = getValue(row, [
        "coursename",
        "course",
        "program",
        "programme",
      ]);

      const serialValue = getValue(row, [
        "serialno",
        "serialnumber",
        "srno",
        "srnumber",
      ]);

      const mobileNo = getValue(row, [
        "mobileno",
        "mobile",
        "phonenumber",
        "contact",
      ]);

      const address = getValue(row, ["address"]);

      // Required field validation
      if (!prn) errors.push("PRN is required.");
      if (!name) errors.push("Student name is required.");
      if (!courseName) errors.push("Course name is required.");

      // Duplicate check within uploaded file
      if (prn && seenPRNs.has(prn)) {
        duplicatesInFile++;
        return;
      }

      if (prn) {
        seenPRNs.add(prn);
      }

      // Serial number validation
      let serialNo: number | null = null;

      if (serialValue) {
        const parsedSerial = Number(serialValue);

        if (
          !Number.isInteger(parsedSerial) ||
          parsedSerial < 0
        ) {
          errors.push(
            "Serial number must be a non-negative integer."
          );
        } else {
          serialNo = parsedSerial;
        }
      }

      // Store invalid rows
      if (errors.length > 0) {
        invalidRows.push({
          row: spreadsheetRow,
          errors,
        });

        return;
      }

      // Prepare valid student record
      validStudents.push({
        serialNo,
        prn,
        name,
        courseName,
        mobileNo: mobileNo || null,
        address: address || null,
        qrToken: randomBytes(32).toString("hex"),
      });
    });

    // Database insertion
    // Neon HTTP driver does not support db.transaction()
    let imported = 0;
    let databaseDuplicates = 0;

    console.log("[STUDENT IMPORT] Starting database insertion");

    const batchSize = 200;

    for (
      let i = 0;
      i < validStudents.length;
      i += batchSize
    ) {
      const batch = validStudents.slice(i, i + batchSize);

      console.log(
        `[STUDENT IMPORT] Inserting batch ${
          Math.floor(i / batchSize) + 1
        }`
      );

      const insertedRows = await db
        .insert(students)
        .values(batch)
        .onConflictDoNothing({
          target: students.prn,
        })
        .returning({
          prn: students.prn,
        });

      imported += insertedRows.length;

      databaseDuplicates +=
        batch.length - insertedRows.length;
    }

    // Final summary
    const duplicates =
      duplicatesInFile + databaseDuplicates;

    const invalid = invalidRows.length;

    console.log("[STUDENT IMPORT] Completed", {
      total: rows.length,
      imported,
      duplicates,
      invalid,
    });

    res.status(200).json({
      success: true,
      message: "Student import completed.",
      summary: {
        total: rows.length,
        imported,
        duplicates,
        invalid,
      },
      invalidRows,
    });
  } catch (error) {
    console.error("[STUDENT IMPORT ERROR]", error);

    res.status(500).json({
      success: false,
      message: "Failed to import students. Please try again.",
    });
  }
};


const isValidUUID = (value: string): boolean => {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
};

// DELETE /api/students/:id
export const deleteStudent = async (
  req: Request,
  res: Response
) => {
  try {
    const { id } = req.params;

    console.log("[STUDENT DELETE] Request received:", id);

    if (!id || typeof id !== "string" || !isValidUUID(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID",
      });
    }

    const [deletedStudent] = await db
      .delete(students)
      .where(eq(students.id, id))
      .returning({
        id: students.id,
        prn: students.prn,
        name: students.name,
      });

    if (!deletedStudent) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    console.log("[STUDENT DELETE] Deleted:", deletedStudent);

    return res.status(200).json({
      success: true,
      message: "Student deleted successfully",
      data: deletedStudent,
    });
  } catch (error) {
    console.error("[STUDENT DELETE ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete student",
    });
  }
};

// DELETE /api/students/bulk
export const deleteStudentsBulk = async (
  req: Request,
  res: Response
) => {
  try {
    const { ids } = req.body;

    console.log("[STUDENT BULK DELETE] Request received");

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one student ID",
      });
    }

    // Limit bulk deletion to avoid excessively large requests
    if (ids.length > 500) {
      return res.status(400).json({
        success: false,
        message: "You can delete a maximum of 500 students at once",
      });
    }

    // Validate IDs
    if (
      !ids.every(
        (id): id is string =>
          typeof id === "string" && isValidUUID(id)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "One or more student IDs are invalid",
      });
    }

    // Remove duplicate IDs from the request
    const uniqueIds = [...new Set(ids)];

    const deletedStudents = await db
      .delete(students)
      .where(inArray(students.id, uniqueIds))
      .returning({
        id: students.id,
        prn: students.prn,
        name: students.name,
      });

    const deletedIds = new Set(
      deletedStudents.map((student) => student.id)
    );

    const notFoundIds = uniqueIds.filter(
      (id) => !deletedIds.has(id)
    );

    console.log("[STUDENT BULK DELETE] Completed:", {
      requested: uniqueIds.length,
      deleted: deletedStudents.length,
      notFound: notFoundIds.length,
    });

    return res.status(200).json({
      success: true,
      message: "Bulk deletion completed",
      summary: {
        requested: uniqueIds.length,
        deleted: deletedStudents.length,
        notFound: notFoundIds.length,
      },
      data: deletedStudents,
      notFoundIds,
    });
  } catch (error) {
    console.error("[STUDENT BULK DELETE ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete students",
    });
  }
};
