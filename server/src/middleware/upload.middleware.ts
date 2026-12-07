import multer from "multer";
import type { Request, Response, NextFunction, RequestHandler } from "express";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (_req, file, callback) => {
    const allowedExtensions = [".csv", ".xlsx", ".xls"];
    const extension = file.originalname
      .toLowerCase()
      .slice(file.originalname.lastIndexOf("."));

    if (!allowedExtensions.includes(extension)) {
      callback(new Error("Only CSV, XLS, and XLSX files are allowed."));
      return;
    }

    callback(null, true);
  },
}).single("file");

export const uploadStudentFile: RequestHandler = (req, res, next) => {
  upload(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const statusCode =
        error.code === "LIMIT_FILE_SIZE" ? 413 : 400;

      res.status(statusCode).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "File size must not exceed 10 MB."
            : error.message,
      });
      return;
    }

    if (error) {
      res.status(400).json({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "File upload failed.",
      });
      return;
    }

    next();
  });
};