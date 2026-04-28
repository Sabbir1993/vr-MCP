import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { searchKnowledge, knowledgeBase } from "../knowledge/searcher.js";

export function registerTools(server: McpServer) {
  server.tool(
    "ask_vr_docs",
    "Ask any question about the SSL Wireless VR Gateway API. Returns relevant documentation sections.",
    {
      question: z.string().describe("Your question about the VR API (e.g., 'What are the limits for Grameenphone?', 'What is status code 304?')")
    },
    async ({ question }) => {
      const results = searchKnowledge(question, 3);
      
      if (results.length === 0) {
        return {
          content: [{ type: "text", text: "No relevant information found in the documentation." }]
        };
      }

      const contextText = results.map((r, i) => `--- Result ${i + 1} ---\n${r.content}`).join('\n\n');
      
      return {
        content: [{ 
          type: "text", 
          text: `Based on the VR Gateway Specification v1.8:\n\n${contextText}` 
        }]
      };
    }
  );

  server.tool(
    "get_vr_docs_overview",
    "Get a general overview and metadata of the loaded VR Gateway knowledge base.",
    {},
    async () => {
      return {
        content: [{
          type: "text",
          text: `VR Gateway Knowledge Base (Version ${knowledgeBase.version})\nGenerated: ${knowledgeBase.generatedAt}\nTotal Document Chunks: ${knowledgeBase.chunks.length}`
        }]
      };
    }
  );
  server.tool(
    "get_vr_test_cases",
    "Get standard test cases for validating the VR Gateway implementation. Useful for testing edge cases like limits, operator types, and connection validations.",
    {},
    async () => {
      const testCases = `### VR Gateway Standard Test Cases

These test cases should be run to validate your VR Gateway API integration:

**1. Basic Successful Prepaid Recharge**
- **Action**: Create and Init a prepaid recharge for 50 BDT on Grameenphone (Operator ID 1).
- **Expected Result**: CreateRecharge should return a GUID. InitRecharge should return status 200 (Success).

**2. Amount Below Minimum Limit**
- **Action**: Attempt to recharge 5 BDT on any operator.
- **Expected Result**: Should fail validation before calling InitRecharge, or the API should return an error status (Minimum is usually 10 BDT).

**3. Skitto Connection Type Validation**
- **Action**: Recharge 20 BDT using Operator ID 13 (Skitto).
- **Expected Result**: Connection type MUST be "prepaid". The API should accept it. If you pass "postpaid", it should fail.

**4. Consecutive Recharge Time Limit (Duplicate Check)**
- **Action**: Recharge 20 BDT to a number (e.g., 01711000000). Immediately recharge 20 BDT to the SAME number.
- **Expected Result**: The second recharge should fail due to the time interval limit (e.g., must wait 10 minutes for Grameenphone).

**5. Callback Validation (Live Environment Only)**
- **Action**: Simulate an IPN/Callback HTTP GET request to your success_url containing \`guid\`, \`vr_guid\`, \`recharge_status\`, and \`recharge_time\`.
- **Expected Result**: Your system should update the local database status correctly and return an HTTP 200 with "OK" in the body and status code 900.

*Note: In the Test Environment, no actual callback fires. Receiving status code 200 from InitRecharge() is considered a successful test.*`;

      return {
        content: [{
          type: "text",
          text: testCases
        }]
      };
    }
  );
}
