import type { Request, Response } from "express";
import { prisma } from "../config/database";
import { extractDocumentText } from "../services/document-parser.service";

export const uploadDocumentsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  const files = req.files;

  if (!Array.isArray(files) || files.length === 0) {
    res.status(400).json({
      success: false,
      message: "No files were uploaded."
    });
    return;
  }

  try {
    const documentData = await Promise.all(
      files.map(async (file) => ({
        filename: file.originalname,
        fileType: file.mimetype,
        fileSize: file.size,
        extractedText: await extractDocumentText(file),
        status: "PROCESSED"
      }))
    );

    const documents = await prisma.$transaction(
      documentData.map((data) => prisma.document.create({ data }))
    );

    res.status(201).json({
      success: true,
      documents
    });
  } catch (error: unknown) {
    console.error("Document upload failed:", error);

    res.status(422).json({
      success: false,
      message:
        error instanceof Error
          ? `Failed to process uploaded documents: ${error.message}`
          : "Failed to process uploaded documents."
    });
  }
};
