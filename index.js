// index.ts
import 'dotenv/config';
import Anthropic from '@anthropic-ai/sdk';
import { runExtractionPipeline } from './pipeline.js'; // Ensure the .js extension is kept for NodeNext resolution
// Initialize the Anthropic client
const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
});
// A mock invoice string with a subtle mathematical error to test the validation loop
const mockInvoice = `
INVOICE #INV-2026-001
Vendor: Global Tech Solutions Ltd
Date: 2026-06-01

Line Items:
1. Cloud Server Hosting - $500.00
2. Database Managed Services - $300.00

Subtotal: $800.00
Tax (10%): $80.00
Total: $850.00 
`;
async function main() {
    try {
        console.log("Starting document extraction pipeline...");
        const result = await runExtractionPipeline(anthropic, mockInvoice);
        console.log("\n================ PIPELINE RESULT ================");
        console.log(`Final Status: ${result.status}`);
        console.log(`Retries Used: ${result.retriesUsed}`);
        console.log("Extracted Data Structure:", JSON.stringify(result.data, null, 2));
    }
    catch (error) {
        console.error("Pipeline crashed with error:", error);
    }
}
main();
