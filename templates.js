/**
 * All your "template" logic lives here. Edit this file when the CAB
 * or Linear ticket format needs to change - nothing else should need touching.
 */

const PRIORITY_TO_RISK = {
  urgent: "High",
  high: "High",
  normal: "Medium",
  low: "Low",
};

/**
 * Builds the Azure DevOps work item fields (as JSON Patch operations)
 * for a CAB / Change Request from a Zendesk ticket payload.
 */
function buildCabWorkItemPatch(ticket) {
  const risk = PRIORITY_TO_RISK[ticket.priority] || "Medium";

  return [
    {
      op: "add",
      path: "/fields/System.Title",
      value: `CAB: ${ticket.subject}`,
    },
    {
      op: "add",
      path: "/fields/System.Description",
      value: `
        <b>Source:</b> Zendesk ticket #${ticket.ticket_id}<br/>
        <b>Requester:</b> ${ticket.requester_email}<br/>
        <b>Risk:</b> ${risk}<br/>
        <br/>
        <b>Implementation Plan:</b><br/>
        ${ticket.description || "(see Zendesk ticket for details)"}<br/>
        <br/>
        <b>Backout Plan:</b><br/>
        TBD - update before CAB review.
      `,
    },
    {
      op: "add",
      path: "/fields/Microsoft.VSTS.Common.Risk",
      value: risk,
    },
    {
      op: "add",
      path: "/fields/Custom.ZendeskTicketId",
      value: String(ticket.ticket_id),
    },
  ];
}

/**
 * Builds the Linear issue input for graphql-request's issueCreate mutation.
 * linkUrl should be the Azure DevOps work item URL once it's been created.
 */
function buildLinearIssueInput({ ticket, teamId, cabWorkItemUrl }) {
  return {
    teamId,
    title: `[CAB] ${ticket.subject}`,
    description: [
      `Linked CAB request: ${cabWorkItemUrl}`,
      `Zendesk ticket: #${ticket.ticket_id} (${ticket.requester_email})`,
      "",
      ticket.description || "(see linked CAB request for details)",
    ].join("\n"),
    priority: zendeskPriorityToLinearPriority(ticket.priority),
  };
}

// Linear priority: 0 = No priority, 1 = Urgent, 2 = High, 3 = Medium, 4 = Low
function zendeskPriorityToLinearPriority(priority) {
  switch (priority) {
    case "urgent":
      return 1;
    case "high":
      return 2;
    case "normal":
      return 3;
    case "low":
      return 4;
    default:
      return 0;
  }
}

module.exports = { buildCabWorkItemPatch, buildLinearIssueInput };
