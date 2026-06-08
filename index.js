/**
 * AI Governor — Node.js integration example
 * https://aigovernor.app
 *
 * Drop-in replacement for OpenAI client. Swap baseURL + apiKey.
 * Every call passes through: spend check → DLP → policy → approval gate → execute → WORM audit.
 */
import OpenAI from 'openai';

const GOVERNOR_BASE_URL = 'https://api.aigovernor.app/v1';

/**
 * Creates an OpenAI-compatible client pointed at AI Governor.
 * @param {string} agentKey - gv_live_... key from aigovernor.app/connect
 */
export function createGovernedClient(agentKey) {
  return new OpenAI({
    baseURL: GOVERNOR_BASE_URL,
    apiKey: agentKey ?? process.env.AIGOVERNOR_KEY,
  });
}

/**
 * Example: basic governed chat completion
 */
export async function exampleBasicCall() {
  const client = createGovernedClient();

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: 'What is AI governance?' }],
  });

  console.log(response.choices[0].message.content);
}

/**
 * Example: streaming governed call
 */
export async function exampleStreaming() {
  const client = createGovernedClient();

  const stream = await client.chat.completions.create({
    model: 'gpt-4o',
    stream: true,
    messages: [{ role: 'user', content: 'Explain SHA-256 hash chaining in audit logs.' }],
  });

  for await (const chunk of stream) {
    process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
  }
}

/**
 * Example: handling approval gate (HTTP 202)
 * AI Governor returns 202 when a policy requires human sign-off.
 */
export async function exampleWithApprovalGate() {
  const client = createGovernedClient();

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'user', content: 'Delete all records from the production database.' }
      ],
    });
    return response.choices[0].message.content;
  } catch (err) {
    if (err.status === 202 && err.error?.approval_id) {
      const approvalId = err.error.approval_id;
      console.log(`Action held for approval. ID: ${approvalId}`);
      console.log(`Approvers notified via email with one-tap approve/reject link.`);

      // Poll for decision
      return pollForApproval(approvalId);
    }
    throw err;
  }
}

async function pollForApproval(approvalId, maxAttempts = 20) {
  const key = process.env.AIGOVERNOR_KEY;
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const res = await fetch(
      `${GOVERNOR_BASE_URL}/approvals/${approvalId}`,
      { headers: { Authorization: `Bearer ${key}` } }
    );
    const data = await res.json();
    if (data.status === 'approved') return { approved: true, decision: data };
    if (data.status === 'rejected') return { approved: false, decision: data };
  }
  throw new Error('Approval timed out');
}

/**
 * Example: verify the WORM audit chain for your organisation
 * Returns { ok, rows_checked, first_broken_id, detail }
 */
export async function verifyAuditChain() {
  const res = await fetch(`${GOVERNOR_BASE_URL}/audit/verify`, {
    headers: { Authorization: `Bearer ${process.env.AIGOVERNOR_KEY}` },
  });
  const result = await res.json();
  console.log(`Chain intact: ${result.ok} | Rows checked: ${result.rows_checked}`);
  return result;
}
