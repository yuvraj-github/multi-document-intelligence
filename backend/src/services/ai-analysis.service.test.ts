import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeDocuments,
  buildMockAnalysis
} from "./ai-analysis.service";

test("buildMockAnalysis preserves document provenance", () => {
  const documents = [
    {
      id: "doc-1",
      filename: "employee_expenses.csv",
      extractedText: "Employee ID: EMP-101\nTravel Expense: INR 4200"
    }
  ];

  const parsed = JSON.parse(
    buildMockAnalysis(documents, "Extract key details")
  ) as {
    individualAnalysis: Array<{ documentId: string; sources: unknown[] }>;
    keyValueExtraction: Array<{ source: { filename: string } }>;
  };

  assert.equal(parsed.individualAnalysis[0].documentId, "doc-1");
  assert.equal(parsed.individualAnalysis[0].sources.length, 1);
  assert.equal(parsed.keyValueExtraction[0].source.filename, "employee_expenses.csv");
});

test("analyzeDocuments rejects an empty document list", async () => {
  await assert.rejects(
    analyzeDocuments([], "Summarize these documents"),
    /At least one document/
  );
});

test("analyzeDocuments rejects an empty prompt", async () => {
  await assert.rejects(
    analyzeDocuments(
      [{ id: "doc-1", filename: "notes.txt", extractedText: "Sample text" }],
      "   "
    ),
    /prompt is required/
  );
});
