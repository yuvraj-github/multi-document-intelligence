import type { Request, Response } from "express";
import { prisma } from "../config/database";
import {
  analyzeDocuments,
  type AnalysisDocument
} from "../services/ai-analysis.service";

interface AnalysisResponse {
  summary: string;
  individualAnalysis: unknown[];
  comparison: unknown[];
  discrepancies: unknown[];
  missingInformation: unknown[];
  keyValueExtraction: unknown[];
  sources: unknown[];
}

type ControllerResponse =
  | {
      success: true;
      message: string;
      analysis: AnalysisResponse;
    }
  | {
      success: false;
      message: string;
      missingDocumentIds?: string[];
    };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isNonEmptyStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString);

const isAnalysisResponse = (value: unknown): value is AnalysisResponse =>
  isRecord(value) &&
  typeof value.summary === "string" &&
  Array.isArray(value.individualAnalysis) &&
  Array.isArray(value.comparison) &&
  Array.isArray(value.discrepancies) &&
  Array.isArray(value.missingInformation) &&
  Array.isArray(value.keyValueExtraction) &&
  Array.isArray(value.sources);

export const analyzeDocumentsController = async (
  req: Request,
  res: Response<ControllerResponse>
): Promise<void> => {
  const body: unknown = req.body;

  if (!isRecord(body) || !isNonEmptyStringArray(body.documentIds)) {
    res.status(400).json({
      success: false,
      message: "documentIds must be a non-empty array of non-empty strings."
    });
    return;
  }

  if (!isNonEmptyString(body.prompt)) {
    res.status(400).json({
      success: false,
      message: "prompt must be a non-empty string."
    });
    return;
  }

  const documentIds = body.documentIds;
  const userPrompt = body.prompt.trim();
  let documents: AnalysisDocument[];

  try {
    documents = await prisma.document.findMany({
      where: {
        id: {
          in: documentIds
        }
      },
      select: {
        id: true,
        filename: true,
        extractedText: true
      }
    });
  } catch (error: unknown) {
    console.error("Failed to fetch documents for analysis:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve documents from the database."
    });
    return;
  }

  const foundDocumentIds = new Set(documents.map((document) => document.id));
  const missingDocumentIds = documentIds.filter(
    (id) => !foundDocumentIds.has(id)
  );

  if (missingDocumentIds.length > 0) {
    res.status(404).json({
      success: false,
      message: "One or more requested documents were not found.",
      missingDocumentIds
    });
    return;
  }

  let analysisText: string;
  try {
    analysisText = await analyzeDocuments(documents, userPrompt);
  } catch (error: unknown) {
    console.error("Claude document analysis failed:", error);
    res.status(502).json({
      success: false,
      message: "Document analysis service is unavailable."
    });
    return;
  }

  let analysis: unknown;
  try {
    analysis = JSON.parse(analysisText) as unknown;
  } catch (error: unknown) {
    console.error("Claude returned invalid JSON:", error);
    res.status(502).json({
      success: false,
      message: "Document analysis service returned invalid JSON."
    });
    return;
  }

  if (!isAnalysisResponse(analysis)) {
    res.status(502).json({
      success: false,
      message: "Document analysis service returned an invalid response structure."
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Documents analyzed successfully.",
    analysis
  });
};
