
import multer from "multer";
import path from "path";

const allowedExtensions = [".pdf", ".txt", ".csv"];

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB per file
    files: 5, // Maximum 5 files
  },

  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (allowedExtensions.includes(extension)) {
      callback(null, true);
    } else {
      callback(
        new Error("Only PDF, TXT and CSV files are allowed.")
      );
    }
  },
});

export const uploadDocuments = upload.array("documents", 5);
