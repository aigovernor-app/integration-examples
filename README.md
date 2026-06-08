# AI Governor — Node.js Integration Example

> Drop-in governance for any OpenAI-compatible AI agent. One config change. Zero rewrites.

**[AI Governor](https://aigovernor.app)** is the enterprise control plane for AI agents — spend caps, approval gates, kill switch, and a WORM tamper-evident audit log, all enforced before any LLM call executes.

---

## Quick start

```bash
npm install openai
```

```js
import OpenAI from 'openai';

// Before: direct to OpenAI
// const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// After: routed through AI Governor (one line change)
const client = new OpenAI({
  baseURL: 'https://api.aigovernor.app/v1',
  apiKey: process.env.AIGOVERNOR_KEY,   // gv_live_... key from the dashboard
});

// Everything else stays exactly the same
const response = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Summarise the Q3 report.' }],
});
```

That's it. Every call now passes through the full governance pipeline:
spend check → DLP scan → policy engine → approval gate → kill-switch → execute → WORM audit.

---

## What AI Governor adds transparently

| Feature | What it does |
|---|---|
| **Spend management** | Atomic per-agent and per-department budget enforcement. Request denied before execution if over cap. |
| **Approval gates** | High-risk actions held for human sign-off. Returns HTTP 202; caller polls for decision. |
| **Kill switch** | Per-agent step, runtime, and cost ceilings. Terminate instantly from the dashboard. |
| **Model router** | Routes to cheapest model that meets the quality bar. Savings traced to audit rows. |
| **WORM audit log** | SHA-256 hash-chained, append-only record of every decision. Tamper-evident by construction. |
| **DLP / Guardrails** | PII, secret, and prompt injection detection before payload reaches the LLM. |
| **MCP gateway** | Tool calls (Salesforce, GitHub, Slack…) brokered through the same pipeline. |

---

## Examples

### With LangChain

```js
import { ChatOpenAI } from '@langchain/openai';

const llm = new ChatOpenAI({
  modelName: 'gpt-4o-mini',
  configuration: {
    baseURL: 'https://api.aigovernor.app/v1',
    apiKey: process.env.AIGOVERNOR_KEY,
  },
});
```

### With CrewAI (Python)

```python
from crewai import Agent
from langchain_openai import ChatOpenAI

governed_llm = ChatOpenAI(
    model="gpt-4o",
    openai_api_base="https://api.aigovernor.app/v1",
    openai_api_key=os.environ["AIGOVERNOR_KEY"],
)

researcher = Agent(
    role="Senior Research Analyst",
    goal="Uncover cutting-edge AI governance developments",
    llm=governed_llm,
)
```

### With Vercel AI SDK

```js
import { createOpenAI } from '@ai-sdk/openai';

const governor = createOpenAI({
  baseURL: 'https://api.aigovernor.app/v1',
  apiKey: process.env.AIGOVERNOR_KEY,
});

const result = await streamText({
  model: governor('gpt-4o'),
  prompt: 'Write a governance policy for our sales agent.',
});
```

### With AutoGen (Python)

```python
import autogen

config_list = [{
    "model": "gpt-4o",
    "base_url": "https://api.aigovernor.app/v1",
    "api_key": os.environ["AIGOVERNOR_KEY"],
}]

assistant = autogen.AssistantAgent(
    name="assistant",
    llm_config={"config_list": config_list},
)
```

---

## Handling approval gates

When a policy rule requires human approval, AI Governor returns **HTTP 202** immediately:

```json
{
  "approval_id": "appr_01J...",
  "status": "pending",
  "message": "This action requires approval. Poll GET /v1/approvals/{id} for the decision.",
  "blocked_by": "governor"
}
```

```js
// Detecting and polling for approval
try {
  const response = await client.chat.completions.create({ ... });
} catch (err) {
  if (err.status === 202) {
    const approvalId = err.error?.approval_id;
    // Poll until approved/rejected
    let decision;
    while (!decision || decision.status === 'pending') {
      await new Promise(r => setTimeout(r, 3000));
      decision = await fetch(
        `https://api.aigovernor.app/v1/approvals/${approvalId}`,
        { headers: { Authorization: `Bearer ${process.env.AIGOVERNOR_KEY}` } }
      ).then(r => r.json());
    }
    if (decision.status === 'approved') {
      // Re-submit the original call
    }
  }
}
```

---

## Environment variables

| Variable | Description |
|---|---|
| `AIGOVERNOR_KEY` | Agent key from the AI Governor dashboard (`gv_live_...`) |

Get your key at **[aigovernor.app](https://aigovernor.app)** → Connect → New agent key.

---

## Resources

- **Dashboard**: [aigovernor.app](https://aigovernor.app)
- **Docs**: [aigovernor.app/docs](https://aigovernor.app/docs)
- **Security**: [aigovernor.app/security](https://aigovernor.app/security)
- **Pricing**: [aigovernor.app/pricing](https://aigovernor.app/pricing)

---

## License

MIT
