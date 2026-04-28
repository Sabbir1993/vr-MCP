import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import { registerTools } from "./tools/index.js";

async function main() {
  const server = new McpServer({
    name: "vr-gateway-mcp",
    version: "1.0.0",
  });

  registerTools(server);

  // Set the port you want the server to listen on
  const PORT = process.env.PORT || 3000;

  const app = express();
  
  // Create an SSE transport variable
  let transport: SSEServerTransport;

  // Endpoint to establish the SSE connection
  app.get("/sse", async (req, res) => {
    if (transport) {
      try {
        await server.close();
      } catch (error) {
        console.error("Error closing previous transport:", error);
      }
    }
    transport = new SSEServerTransport("/messages", res);
    await server.connect(transport);
    console.log("Client connected via SSE");
  });

  // Endpoint to receive messages from the client
  app.post("/messages", async (req, res) => {
    if (transport) {
      await transport.handlePostMessage(req, res);
    } else {
      res.status(400).send("No active SSE connection");
    }
  });

  app.listen(PORT, () => {
    console.log(`VR Gateway MCP Server running on port ${PORT}`);
    console.log(`Connect clients using SSE URL: http://localhost:${PORT}/sse`);
  });
}

main().catch(console.error);
