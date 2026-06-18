// pipeline.ts
import Anthropic from '@anthropic-ai/sdk';

// ==========================================
// 1. TYPE DEFINITIONS
// ==========================================
export interface LineItem {
  description: string;
  amount: number;
}

export interface Financials {
  line_items: LineItem[];
  subtotal: number;
  tax: number;
  total: number;
}

export interface DocumentDates {
  effective_date: string | null;  // Expected format: YYYY-MM-DD
  expiration_date: string | null; // Expected format: YYYY-MM-DD
}

export interface ConfidenceScores {
  document_type: number;
  financials: number;
  dates: number;
}

export interface SourceEvidence {
  financials_evidence: string;
  dates_evidence: string;
}

export interface ExtractedDocumentPayload {
  document_type: 'invoice' | 'contract' | 'purchase_order' | 'other';
  other_document_type_detail: string | null;
  vendor_name: string;
  financials: Financials | null;
  dates: DocumentDates | null;
  payment_terms: string | null;
  confidence_scores: ConfidenceScores;
  source_evidence: SourceEvidence;
}

export interface PipelineOutput {
  status: string;
  data: ExtractedDocumentPayload | null;
  retriesUsed: number;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

// ==========================================
// 2. ANTHROPIC TOOL SCHEMA DEFINITION
// ==========================================
export const EXTRACT_DOCUMENT_TOOL: Anthropic.Tool = {
  name: "extract_document_fields",
  description: "Extract structured semantic fields from invoices, contracts, or purchase orders. Do not invent or assume values.",
  input_schema: {
    type: "object",
    properties: {
      document_type: {
        type: "string",
        enum: ["invoice", "contract", "purchase_order", "other"],
        description: "The primary classification of the document."
      },
      other_document_type_detail: {
        type: ["string", "null"],
        description: "Mandatory detail string if document_type is 'other'. Otherwise must be null."
      },
      vendor_name: {
        type: "string",
        description: "Name of the issuing vendor or contract entity."
      },
      financials: {
        type: ["object", "null"],
        properties: {
          line_items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                description: { type: "string" },
                amount: { type: "number" }
              },
              required: ["description", "amount"]
            }
          },
          subtotal: { type: "number" },
          tax: { type: "number" },
          total: { type: "number" }
        },
        required: ["line_items", "subtotal", "tax", "total"]
      },
      dates: {
        type: ["object", "null"],
        properties: {
          effective_date: { type: ["string", "null"], format: "date" },
          expiration_date: { type: ["string", "null"], format: "date" }
        }
      },
      payment_terms: {
        type: ["string", "null"],
        description: "Net terms (e.g., 'Net 30'). Explicitly pass null if not clearly mentioned in the text."
      },
      confidence_scores: {
        type: "object",
        properties: {
          document_type: { type: "number", minimum: 0.0, maximum: 1.0 },
          financials: { type: "number", minimum: 0.0, maximum: 1.0 },
          dates: { type: "number", minimum: 0.0, maximum: 1.0 }
        },
        required: ["document_type", "financials", "dates"]
      },
      source_evidence: {
        type: "object",
        properties: {
          financials_evidence: { type: "string", description: "Exact text snippet matching the totals/subtotals." },
          dates_evidence: { type: "string", description: "Exact text snippet matching the dates documented." }
        },
        required: ["financials_evidence", "dates_evidence"]
      }
    },
    required: ["document_type", "vendor_name", "confidence_scores", "source_evidence"]
  }
};

// ==========================================
// 3. SEMANTIC VALIDATION ENGINE
// ==========================================
export function validateExtractedData(data: ExtractedDocumentPayload): ValidationResult {
  const errors: string[] = [];

  // Rule 1: 'other' type detail check
  if (data.document_type === "other" && !data.other_document_type_detail) {
    errors.push("When 'document_type' is 'other', 'other_document_type_detail' cannot be null or empty.");
  }

  // Rule 2: Financial Math Checks
  if (data.financials) {
    const { line_items, subtotal, tax, total } = data.financials;
    
    const calculatedSubtotal = line_items.reduce((sum, item) => sum + item.amount, 0);
    
    // Check line items against subtotal (using 0.01 tolerance for floating point calculations)
    if (Math.abs(calculatedSubtotal - subtotal) > 0.01) {
      errors.push(`Subtotal mismatch: Line items sum to ${calculatedSubtotal.toFixed(2)}, but subtotal states ${subtotal.toFixed(2)}.`);
    }

    // Check subtotal + tax against total
    const expectedTotal = subtotal + tax;
    if (Math.abs(expectedTotal - total) > 0.01) {
      errors.push(`Total mismatch: Subtotal + Tax = ${expectedTotal.toFixed(2)}, but total states ${total.toFixed(2)}.`);
    }

    // Evidence validation
    if (!data.source_evidence?.financials_evidence) {
      errors.push("Financial data was extracted, but mandatory 'financials_evidence' snippet is missing.");
    }
  }

  // Rule 3: Date Chronology Checks
  if (data.dates && data.dates.effective_date && data.dates.expiration_date) {
    const effTime = Date.parse(data.dates.effective_date);
    const expTime = Date.parse(data.dates.expiration_date);

    if (isNaN(effTime) || isNaN(expTime)) {
      errors.push("Date formats must follow valid ISO YYYY-MM-DD parsing formatting.");
    } else if (effTime >= expTime) {
      errors.push(`Chronology Error: Effective date (${data.dates.effective_date}) must be before Expiration date (${data.dates.expiration_date}).`);
    }

    // Evidence validation
    if (!data.source_evidence?.dates_evidence) {
      errors.push("Date fields were extracted, but mandatory 'dates_evidence' snippet is missing.");
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

// ==========================================
// 4. ROUTING EVALUATOR (Human Review Logic)
// ==========================================
export function determineRouting(data: ExtractedDocumentPayload, errors: string[]): string {
  if (errors.length > 0) {
    return "HUMAN_REVIEW_FAILED_VALIDATION";
  }

  const CRITICAL_THRESHOLD = 0.85;
  const scores = data.confidence_scores;

  if (scores.document_type < CRITICAL_THRESHOLD) return "HUMAN_REVIEW_LOW_CONFIDENCE_DOCUMENT_TYPE";
  if (data.financials && scores.financials < CRITICAL_THRESHOLD) return "HUMAN_REVIEW_LOW_CONFIDENCE_FINANCIALS";
  if (data.dates && scores.dates < CRITICAL_THRESHOLD) return "HUMAN_REVIEW_LOW_CONFIDENCE_DATES";

  return "AUTOMATED_PROCESSING_SUCCESS";
}

// ==========================================
// 5. CORE EXTRACTION PIPELINE RUN-LOOP
// ==========================================
export async function runExtractionPipeline(
  anthropic: Anthropic,
  documentText: string
): Promise<PipelineOutput> {
  
  // System context rules with embedded Few-Shot variations
  const systemPrompt = `You are an expert document extraction system. Extracted fields must be grounded in raw evidence snippets.
If a field is completely missing from the document text, return it as \`null\`. NEVER invent or assume placeholder values.

--- FEW-SHOT EXAMPLE 1 (Missing Fields/Nullable) ---
Input text: "Purchase Order PO-992. Vendor: Acme Industrial. Items: Widgets - $100."
Output Tool Call Input: 
{
  "document_type": "purchase_order",
  "other_document_type_detail": null,
  "vendor_name": "Acme Industrial",
  "payment_terms": null,
  "financials": {
    "line_items": [{"description": "Widgets", "amount": 100.0}],
    "subtotal": 100.0,
    "tax": 0.0,
    "total": 100.0
  },
  "dates": null,
  "confidence_scores": {"document_type": 1.0, "financials": 0.95, "dates": 1.0},
  "source_evidence": {"financials_evidence": "Items: Widgets - $100.", "dates_evidence": "N/A"}
}`;

  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: `Extract fields from this document:\n\n${documentText}` }
  ];
  
  const maxRetries = 2;
  let attempt = 0;

  while (attempt <= maxRetries) {
    console.log(`\n--- Calling Claude API (Attempt ${attempt + 1}/${maxRetries + 1}) ---`);

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4000,
      system: systemPrompt,
      messages: messages,
      tools: [EXTRACT_DOCUMENT_TOOL],
      // Force tool use to guarantee a structured output payload
      tool_choice: { type: "tool", name: "extract_document_fields" }
    });

    // Locate the tool block safely
    const toolBlock = response.content.find(block => block.type === "tool_use") as Anthropic.ToolUseBlock | undefined;
    
    if (!toolBlock) {
      throw new Error("Critical Configuration Failure: Forced tool execution didn't produce a valid ToolUse Block.");
    }

    const extractedData = toolBlock.input as ExtractedDocumentPayload;
    
    // Execute semantic assertions
    const { isValid, errors } = validateExtractedData(extractedData);

    if (isValid) {
      const routingStatus = determineRouting(extractedData, errors);
      return { status: routingStatus, data: extractedData, retriesUsed: attempt };
    }

    console.warn(`⚠️ Validation failed on attempt ${attempt + 1}:`, errors);
    attempt++;

    if (attempt <= maxRetries) {
      // 1. Save Claude's tool execution response to the history
      messages.push({ role: "assistant", content: response.content });

      // 2. Build a type-safe tool_result message indicating the validation failure
      messages.push({
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: toolBlock.id, // Links directly to the matching block ID
            content: `CRITICAL VALIDATION FAILURE DETECTED:\n${JSON.stringify(errors, null, 2)}`
          },
          {
            type: "text",
            text: "Please evaluate the original source material. Correct ONLY the invalid fields highlighted in the tool error. If the document truly lacks structural information to resolve calculations natively, preserve structural consistency or lower your confidence metrics to trigger downstream manual human review routing."
          }
        ]
      });
    } else {
      return { status: "HUMAN_REVIEW_FAILED_VALIDATION", data: extractedData, retriesUsed: maxRetries };
    }
  }

  return { status: "HUMAN_REVIEW_FAILED_VALIDATION", data: null, retriesUsed: maxRetries };
}