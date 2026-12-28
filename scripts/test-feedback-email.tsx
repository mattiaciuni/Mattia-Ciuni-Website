// Regression checks for the feedback confirmation email header.
// Run: npx tsx scripts/test-feedback-email.tsx
import assert from "node:assert/strict";
import { render } from "@react-email/render";
import FeedbackReceivedEmail from "../emails/FeedbackReceivedEmail";

async function main() {
  const hostile = await render(
    <FeedbackReceivedEmail
      name={'"><img src=x onerror=alert(1)>'}
      feedbackUrl="javascript:alert(1)"
    />,
  );
  assert.ok(!hostile.includes("<img src=x"), "the name must not become markup");
  assert.ok(hostile.includes("&lt;img src=x"), "the name is escaped in the header");
  assert.ok(!hostile.includes("javascript:"), "javascript URLs are rejected");
  assert.ok(
    hostile.includes('href="https://mattiaciuni.com/feedback/"'),
    "a rejected URL falls back to the site feedback page",
  );

  const offsite = await render(
    <FeedbackReceivedEmail feedbackUrl="https://evil.example/feedback" />,
  );
  assert.ok(!offsite.includes("evil.example"), "off-site links are rejected");

  const template = await render(<FeedbackReceivedEmail name="{{NAME}}" />);
  assert.ok(template.includes("{{NAME}}"), "the template placeholder renders unchanged");

  console.log("PASS feedback email: name escaped, link pinned to https://mattiaciuni.com");
}

void main();
