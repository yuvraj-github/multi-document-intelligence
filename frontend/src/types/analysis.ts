export interface SourceReference {
  id: string;
  filename: string;
}

export interface CitedFinding {
  finding: string;
  sources: SourceReference[];
}

export interface IndividualDocumentAnalysis {
  documentId: string;
  filename: string;
  analysis: string;
  sources: SourceReference[];
}

export interface DocumentDiscrepancy {
  issue: string;
  details: string;
  sources: SourceReference[];
}

export interface KeyValueExtraction {
  field: string;
  value: string;
  source: SourceReference;
}

export interface DocumentAnalysis {
  summary: string;
  individualAnalysis: IndividualDocumentAnalysis[];
  comparison: CitedFinding[];
  discrepancies: DocumentDiscrepancy[];
  missingInformation: CitedFinding[];
  keyValueExtraction: KeyValueExtraction[];
  sources: SourceReference[];
}

export interface AnalyzeDocumentsResponse {
  success: true;
  message: string;
  analysis: DocumentAnalysis;
}
