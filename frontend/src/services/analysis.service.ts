import type {
  AnalyzeDocumentsResponse,
  CitedFinding,
  DocumentAnalysis,
  DocumentDiscrepancy,
  IndividualDocumentAnalysis,
  KeyValueExtraction,
  SourceReference
} from "../types/analysis";
import { API_ENDPOINTS } from "./api";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSourceReference = (value: unknown): value is SourceReference =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.filename === "string";

const isCitedFinding = (value: unknown): value is CitedFinding =>
  isRecord(value) &&
  typeof value.finding === "string" &&
  Array.isArray(value.sources) &&
  value.sources.every(isSourceReference);

const isIndividualAnalysis = (
  value: unknown
): value is IndividualDocumentAnalysis =>
  isRecord(value) &&
  typeof value.documentId === "string" &&
  typeof value.filename === "string" &&
  typeof value.analysis === "string" &&
  Array.isArray(value.sources) &&
  value.sources.every(isSourceReference);

const isDiscrepancy = (value: unknown): value is DocumentDiscrepancy =>
  isRecord(value) &&
  typeof value.issue === "string" &&
  typeof value.details === "string" &&
  Array.isArray(value.sources) &&
  value.sources.every(isSourceReference);

const isKeyValueExtraction = (value: unknown): value is KeyValueExtraction =>
  isRecord(value) &&
  typeof value.field === "string" &&
  typeof value.value === "string" &&
  isSourceReference(value.source);

const isDocumentAnalysis = (value: unknown): value is DocumentAnalysis =>
  isRecord(value) &&
  typeof value.summary === "string" &&
  Array.isArray(value.individualAnalysis) &&
  value.individualAnalysis.every(isIndividualAnalysis) &&
  Array.isArray(value.comparison) &&
  value.comparison.every(isCitedFinding) &&
  Array.isArray(value.discrepancies) &&
  value.discrepancies.every(isDiscrepancy) &&
  Array.isArray(value.missingInformation) &&
  value.missingInformation.every(isCitedFinding) &&
  Array.isArray(value.keyValueExtraction) &&
  value.keyValueExtraction.every(isKeyValueExtraction) &&
  Array.isArray(value.sources) &&
  value.sources.every(isSourceReference);

const isAnalyzeDocumentsResponse = (
  value: unknown
): value is AnalyzeDocumentsResponse =>
  isRecord(value) &&
  value.success === true &&
  typeof value.message === "string" &&
  isDocumentAnalysis(value.analysis);

const getResponseMessage = (value: unknown): string | undefined =>
  isRecord(value) && typeof value.message === "string"
    ? value.message
    : undefined;

export const analyzeDocuments = async (
  documentIds: string[],
  prompt: string
): Promise<DocumentAnalysis> => {
  const response = await fetch(API_ENDPOINTS.documentAnalysis, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ documentIds, prompt })
  });

  let responseBody: unknown = null;
  try {
    responseBody = await response.json();
  } catch {
    if (response.ok) {
      throw new Error("The analysis service returned an invalid JSON response.");
    }
  }

  if (!response.ok) {
    throw new Error(
      getResponseMessage(responseBody) ??
        `Analysis failed with HTTP ${response.status}.`
    );
  }

  if (!isAnalyzeDocumentsResponse(responseBody)) {
    throw new Error("The analysis service returned an invalid response.");
  }

  return responseBody.analysis;
};
