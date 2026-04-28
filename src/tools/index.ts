import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { searchKnowledge, knowledgeBase } from "../knowledge/searcher.js";

export function registerTools(server: McpServer) {
  // ── Tool 1: General Knowledge Query (Legacy but useful) ──────────────────────
  server.tool(
    "ask_vr_docs",
    "Ask a general question about the SSL Wireless VR API. Output is truncated to save tokens. For methods or status codes, use specific tools.",
    {
      question: z.string().describe("Your question about the VR API")
    },
    async ({ question }) => {
      const results = searchKnowledge(question, 3);
      if (results.length === 0) {
        return { content: [{ type: "text", text: "No relevant information found." }] };
      }
      const contextText = results.map((r, i) => `--- Result ${i + 1} ---\n${r.content}`).join('\n\n');
      return { content: [{ type: "text", text: `Based on VR API Docs:\n\n${contextText}` }] };
    }
  );

  // ── Tool 2: Metadata Overview ──────────────────────────────────────────────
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

  // ── Tool 3: Get Specific Method Info ───────────────────────────────────────
  server.tool(
    "get_method_info",
    "Get specific information about a VR Gateway SOAP method (e.g., 'InitRecharge', 'CreateRecharge'). It returns the exact SOAP method details.",
    {
      methodName: z.string().describe("The name of the SOAP method, e.g., 'CreateRecharge'")
    },
    async ({ methodName }) => {
      // Heavily weigh the search to find the exact method definition
      const results = searchKnowledge(`method ${methodName} input parameters output`, 2);
      
      const header = `## SOAP Method: ${methodName}\nHere is the documentation extracted for this method:\n\n`;
      const contextText = results.map(r => r.content).join('\n\n---\n\n');
      
      return { content: [{ type: "text", text: header + contextText }] };
    }
  );

  // ── Tool 4: Status Code Lookup ─────────────────────────────────────────────
  server.tool(
    "get_status_code",
    "Quickly lookup the exact meaning of a VR Gateway status code (e.g., 200, 304, 101).",
    {
      code: z.string().describe("The status code number, e.g., '304'")
    },
    async ({ code }) => {
      // Find the specific chunk that contains the response codes
      const results = searchKnowledge("RECHARGE RESPONSE STATUS CODES", 1);
      const text = results[0]?.content || "";
      
      // Look for the code specifically in the text block
      const regex = new RegExp(`\\b${code}\\b[^\\n]+`, 'g');
      const matches = text.match(regex);

      let response = `## Status Code: ${code}\n\n`;
      if (matches && matches.length > 0) {
        response += `Found mentions:\n- ${matches.join('\n- ')}\n\n*(Full context usually required for deep debugging, use ask_vr_docs if this is insufficient)*`;
      } else {
        response += `Status code ${code} specifically was not found in the immediate status code table. It might be a generic HTTP error.`;
      }
      return { content: [{ type: "text", text: response }] };
    }
  );

  // ── Tool 5: Get Code Snippets ──────────────────────────────────────────────
  server.tool(
    "get_code_snippet",
    "Get a ready-to-use PHP code snippet from the VR Gateway API documentation.",
    {
      snippetType: z.enum([
        "create_recharge", 
        "init_recharge", 
        "query_recharge", 
        "balance_enquiry", 
        "verify_msisdn"
      ]).describe("The type of snippet needed.")
    },
    async ({ snippetType }) => {
      // Map enum to the actual search query
      const queryMap: Record<string, string> = {
        "create_recharge": "create_recharge_request.php",
        "init_recharge": "init_recharge_request.php",
        "query_recharge": "query_recharge_request.php",
        "balance_enquiry": "balance_enquiry.php",
        "verify_msisdn": "verify_msisdn.php"
      };

      const results = searchKnowledge(queryMap[snippetType], 1);
      const content = results[0]?.content || "Snippet not found.";
      
      return {
        content: [{
          type: "text",
          text: `## PHP Snippet: ${snippetType}\n\n\`\`\`php\n${content}\n\`\`\``
        }]
      };
    }
  );

  // ── Tool 6: VR Architecture & Rules ────────────────────────────────────────
  server.tool(
    "get_vr_architecture_rules",
    "MUST CALL THIS BEFORE WRITING IMPLEMENTATION PLANS. Returns the absolute requirements for implementing the VR Gateway correctly (WSDL, Callbacks, Status Codes).",
    {},
    async () => {
      const rules = `### Critical VR Gateway Architecture Rules

**1. Authentication:**
- 3-Factor: \`client_id\`, \`client_pass\`, AND **IP Whitelisting**.
- IP must be whitelisted for both Test and Live environments separately.

**2. Two-Step Recharge Process:**
- **Step 1:** \`CreateRecharge()\` - Validates limits, number, and registers the attempt. Returns a GUID.
- **Step 2:** \`InitRecharge()\` - Actually pushes the recharge to the telecom operator.
- *You MUST NOT take money from a user until CreateRecharge is successful.*

**3. Callbacks (IPN):**
- VR Gateway uses HTTP GET for callbacks to your \`success_url\`.
- Your callback endpoint MUST return HTTP status 200 and print "OK" in the body.
- Callbacks are NOT enabled by default. Must be requested via email to SSL Wireless.
- *In Test Environment:* Callbacks do not fire. Status 200 on InitRecharge = Success.

**4. WSDL & SOAP:**
- All API calls are strictly SOAP-based.
- Do NOT cache the WSDL (\`soap.wsdl_cache_enabled = 0\`).

**5. Common Edge Cases:**
- Status 304: Trigger amount disabled (e.g. user tried to recharge an exact amount that triggers a data pack, which is blocked by default).
- Operator 13 (Skitto) MUST use \`connection_type = prepaid\`.`;

      return { content: [{ type: "text", text: rules }] };
    }
  );

  // ── Tool 7: Standard Test Cases ────────────────────────────────────────────
  server.tool(
    "get_vr_test_cases",
    "Get standard test cases for validating the VR Gateway implementation.",
    {},
    async () => {
      const testCases = `### VR Gateway Standard Test Cases

**1. Basic Successful Prepaid Recharge**
- Action: Create and Init a prepaid recharge for 50 BDT on Grameenphone (Operator ID 1).
- Expected: InitRecharge returns status 200 (Success).

**2. Amount Below Minimum Limit**
- Action: Attempt to recharge 5 BDT.
- Expected: API fails validation before InitRecharge.

**3. Skitto Connection Type Validation**
- Action: Recharge 20 BDT using Operator ID 13 (Skitto).
- Expected: Must explicitly use "prepaid".

**4. Consecutive Recharge Time Limit (Duplicate Check)**
- Action: Recharge 20 BDT to 01711000000. Immediately recharge 20 BDT to the SAME number.
- Expected: Second recharge fails due to interval limits.

**5. Callback Validation (Live Only)**
- Action: Simulate an IPN HTTP GET request to your success_url.
- Expected: System updates DB and returns HTTP 200 with "OK".`;

      return { content: [{ type: "text", text: testCases }] };
    }
  );
}
