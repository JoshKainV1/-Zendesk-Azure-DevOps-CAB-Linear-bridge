const { app } = require("@azure/functions");

const { verifyZendeskSignature } = require("../verifySignature");
const { buildCabWorkItemPatch, buildLinearIssueInput } = require("../templates");
const { createCabWorkItem } = require("../azureDevOpsClient");
const { createLinearIssue } = require("../linearClient");
const { postZendeskComment } = require("../zendeskClient");

app.http("zendeskWebhook", {
  methods: ["POST"],
  authLevel: "function", // requires the function key in the URL as an extra layer, on top of signature verification
  handler: async (request, context) => {
    const rawBody = await request.text();

    // 1. Verify the request genuinely came from Zendesk
    const signatureHeader = request.headers.get("x-zendesk-webhook-signature");
    const timestampHeader = request.headers.get("x-zendesk-webhook-signature-timestamp");

    const isValid = verifyZendeskSignature({
      rawBody,
      signatureHeader,
      timestampHeader,
      signingSecret: process.env.ZENDESK_WEBHOOK_SECRET,
    });

    if (!isValid) {
      context.warn("Rejected webhook: invalid Zendesk signature");
      return { status: 401, body: "Invalid signature" };
    }

    let ticket;
    try {
      ticket = JSON.parse(rawBody);
    } catch (err) {
      context.warn("Rejected webhook: invalid JSON body");
      return { status: 400, body: "Invalid JSON" };
    }

    context.log(`Processing Zendesk ticket #${ticket.ticket_id}`);

    try {
      // 2. Create the CAB work item in Azure DevOps
      const cabPatch = buildCabWorkItemPatch(ticket);
      const cabWorkItem = await createCabWorkItem({
        orgUrl: process.env.ADO_ORG_URL,
        project: process.env.ADO_PROJECT,
        pat: process.env.ADO_PAT,
        workItemType: process.env.ADO_CAB_WORKITEM_TYPE,
        patchDocument: cabPatch,
      });
      context.log(`Created CAB work item: ${cabWorkItem.url}`);

      // 3. Create the linked Linear ticket
      const linearInput = buildLinearIssueInput({
        ticket,
        teamId: process.env.LINEAR_TEAM_ID,
        cabWorkItemUrl: cabWorkItem.url,
      });
      const linearIssue = await createLinearIssue({
        apiKey: process.env.LINEAR_API_KEY,
        input: linearInput,
      });
      context.log(`Created Linear issue: ${linearIssue.url}`);

      // 4. Write both IDs back onto the Zendesk ticket as an internal note
      await postZendeskComment({
        subdomain: process.env.ZENDESK_SUBDOMAIN,
        email: process.env.ZENDESK_EMAIL,
        apiToken: process.env.ZENDESK_API_TOKEN,
        ticketId: ticket.ticket_id,
        body: `CAB request created: ${cabWorkItem.url}\nLinear ticket created: ${linearIssue.url}`,
      });

      return {
        status: 200,
        jsonBody: {
          cabWorkItemUrl: cabWorkItem.url,
          linearIssueUrl: linearIssue.url,
        },
      };
    } catch (err) {
      // Logged to Application Insights automatically via context.error
      context.error(`Failed processing ticket #${ticket.ticket_id}: ${err.message}`);
      return { status: 500, body: "Internal error processing ticket" };
    }
  },
});
