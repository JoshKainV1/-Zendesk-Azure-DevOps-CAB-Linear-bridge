const crypto = require("crypto");

/**
 * Verifies a Zendesk webhook request using the signing secret.
 * Zendesk sends:
 *   X-Zendesk-Webhook-Signature: base64 HMAC-SHA256 of the raw body
 *   X-Zendesk-Webhook-Signature-Timestamp: timestamp used in the signature
 *
 * Docs: https://developer.zendesk.com/documentation/webhooks/verifying/
 */
function verifyZendeskSignature({ rawBody, signatureHeader, timestampHeader, signingSecret }) {
  if (!signatureHeader || !timestampHeader) {
    return false;
  }

  const hmac = crypto.createHmac("sha256", signingSecret);
  hmac.update(timestampHeader + rawBody);
  const expectedSignature = hmac.digest("base64");

  const provided = Buffer.from(signatureHeader);
  const expected = Buffer.from(expectedSignature);

  if (provided.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(provided, expected);
}

module.exports = { verifyZendeskSignature };
