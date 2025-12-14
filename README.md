# Simple A2A Agent Communication Examples

This folder contains the simplest implementations of the A2A (Agent2Agent) protocol to help you understand how agents communicate.

## What is A2A?

A2A (Agent2Agent) is an open protocol that enables AI agents to communicate with each other using:
- **JSON-RPC 2.0** for request/response messaging
- **HTTP** as the transport layer
- **Agent Cards** for capability discovery

## Setup

```bash
cd examples/simple-agent-communication
npm install
```

---

## Example 1: Basic Client-Server Communication

The simplest A2A interaction: a client sends a message to an agent server.

### Files
- `server.ts` - Echo Agent that responds to messages
- `client.ts` - Client that sends messages to the agent

### Run It

**Terminal 1 - Start the server:**
```bash
npx tsx server.ts
```

**Terminal 2 - Run the client:**
```bash
npx tsx client.ts
```

### What Happens
```
[User] -> "Hello, Agent!" -> [Echo Agent] -> "Hello! You said: Hello, Agent!" -> [User]
```

---

## Example 2: Agent-to-Agent Communication

The core concept of A2A: agents talking to each other.

### Files
- `two-agents.ts` - Runs two agents that communicate

### Architecture
```
[User] --> [Assistant Agent] --> [Weather Agent]
                  |                    |
                  |                    v
                  |              (gets weather data)
                  |                    |
                  <--------------------+
                  |
                  v
              [User gets response]
```

### Run It

```bash
npx tsx two-agents.ts
```

### What Happens

1. Weather Agent starts on port 3001 (knows weather data)
2. Assistant Agent starts on port 3002 (can call Weather Agent)
3. User asks Assistant about weather
4. Assistant calls Weather Agent via A2A protocol
5. Weather Agent responds to Assistant
6. Assistant formats response and sends to User

---

## Key Concepts

### 1. Agent Card
Every A2A agent exposes an "Agent Card" at `/.well-known/agent-card.json` that describes:
- Name and description
- Supported capabilities (streaming, push notifications)
- Skills the agent can perform
- Input/output formats

```typescript
const agentCard: AgentCard = {
  name: 'My Agent',
  description: 'What my agent does',
  url: 'http://localhost:3000/',
  protocolVersion: '0.3.0',
  version: '1.0.0',
  capabilities: { streaming: false },
  skills: [{ id: 'skill1', name: 'My Skill', description: '...' }],
  defaultInputModes: ['text'],
  defaultOutputModes: ['text'],
};
```

### 2. Agent Executor
The executor contains your agent's logic:

```typescript
class MyAgentExecutor implements AgentExecutor {
  async execute(ctx: RequestContext, eventBus: ExecutionEventBus): Promise<void> {
    // Get user message
    const userText = ctx.userMessage.parts.find(p => p.kind === 'text')?.text;

    // Create response
    const response: Message = {
      kind: 'message',
      messageId: uuidv4(),
      role: 'agent',
      parts: [{ kind: 'text', text: `You said: ${userText}` }],
      contextId: ctx.contextId,
    };

    // Send response
    eventBus.publish(response);
    eventBus.finished();
  }

  cancelTask = async (): Promise<void> => {};
}
```

### 3. A2A Client
Connect to any A2A agent:

```typescript
// Connect using Agent Card URL
const client = await A2AClient.fromCardUrl(
  'http://localhost:3000/.well-known/agent-card.json'
);

// Send a message
const response = await client.sendMessage({
  message: {
    kind: 'message',
    messageId: uuidv4(),
    role: 'user',
    parts: [{ kind: 'text', text: 'Hello!' }],
  },
});
```

### 4. Server Setup
Wrap your executor in an Express app:

```typescript
const taskStore = new InMemoryTaskStore();
const executor = new MyAgentExecutor();
const handler = new DefaultRequestHandler(agentCard, taskStore, executor);
const app = new A2AExpressApp(handler).setupRoutes(express());

app.listen(3000);
```

---

## Communication Flow

```
┌─────────────┐                           ┌─────────────┐
│   Client    │                           │   Agent     │
│  (A2AClient)│                           │   Server    │
└──────┬──────┘                            └──────┬──────┘
       │                                         │
       │  1. GET /.well-known/agent-card.json    │
       │────────────────────────────────────────>│
       │<────────────────────────────────────────│
       │         AgentCard (capabilities)        │
       │                                         │
       │  2. POST / (JSON-RPC: message/send)     │
        │────────────────────────────────────────>│
       │                                         │ AgentExecutor.execute()
       │                                         │
       │<────────────────────────────────────────│
       │         Message response                │
       │                                         │
```

---

## Next Steps

1. **Add streaming** - See the main README for SSE streaming examples
2. **Add authentication** - Check `src/samples/authentication/`
3. **Add tasks** - For long-running operations with status updates
4. **Add push notifications** - For async updates via webhooks
