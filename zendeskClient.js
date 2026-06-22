async function postZendeskComment({ subdomain, email, apiToken, ticketId, body }) {
  const url = `https://${subdomain}.zendesk.com/api/v2/tickets/${ticketId}.json`;
  const auth = Buffer.from(`${email}/token:${apiToken}`).toString("base64");

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ticket: {
        comment: {
          body,
          public: false, // internal note
        },
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Zendesk comment update failed: ${res.status} ${text}`);
  }

  return res.json();
}

module.exports = { postZendeskComment };
