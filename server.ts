/**
 * Simple A2A Agent Server
 *
 * This is the simplest possible A2A agent that:
 * 1. Receives messages from clients
 * 2. Responds with a simple greeting
 *
 * The A2A protocol flow:
 * - Client discovers agent via /.well-known/agent-card.json
 * - Client sends JSON-RPC message to agent
 * - Agent processes and responds
 */

import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import type { AgentCard, Message } from '@a2a-js/sdk';
import {
  AgentExecutor,
  RequestContext,
  ExecutionEventBus,
  DefaultRequestHandler,
  InMemoryTaskStore,
} from '@a2a-js/sdk/server';
import { A2AExpressApp } from '@a2a-js/sdk/server/express';

// ============================================
// STEP 1: Define your Agent Card
// ============================================
// The Agent Card describes your agent's capabilities
// and how to interact with it.

const echoAgentCard: AgentCard = {
  name: 'Echo Agent',
  description: 'A simple agent that echoes back your messages with a greeting.',
  url: 'http://localhost:3000/',
  version: '1.0.0',
  protocolVersion: '0.3.0',
  capabilities: {
    streaming: false,
    pushNotifications: false,
  },
  defaultInputModes: ['text'],
  defaultOutputModes: ['text'],
  skills: [
    {
      id: 'echo',
      name: 'Echo',
      description: 'Echoes back user messages',
      tags: ['echo', 'chat'],
    },
  ],
};

// ============================================
// STEP 2: Implement the Agent Executor
// ============================================
// This is where your agent's logic lives.
// The executor receives messages and publishes responses.

class EchoAgentExecutor implements AgentExecutor {
  async execute(
    requestContext: RequestContext,
    eventBus: ExecutionEventBus
  ): Promise<void> {
    // Get the user's message
    const userMessage = requestContext.userMessage;
    const textPart = userMessage.parts.find((part) => part.kind === 'text');
    const userText = textPart?.text || 'No message provided';

    console.log(`[EchoAgent] Received: "${userText}"`);

    // Create the response message
    const responseMessage: Message = {
      kind: 'message',
      messageId: uuidv4(),
      role: 'agent',
      parts: [
        {
          kind: 'text',
          text: `Hello! You said: "${userText}". Nice to meet you!`,
        },
      ],
      contextId: requestContext.contextId,
    };

    // Publish the response and signal completion
    eventBus.publish(responseMessage);
    eventBus.finished();

    console.log(`[EchoAgent] Responded successfully`);
  }

  // Required method for task cancellation (not used in this simple example)
  cancelTask = async (): Promise<void> => {};
}

// ============================================
// STEP 3: Set up and start the server
// ============================================

async function main() {
  // Create the components
  const taskStore = new InMemoryTaskStore();
  const agentExecutor = new EchoAgentExecutor();
  const requestHandler = new DefaultRequestHandler(
    echoAgentCard,
    taskStore,
    agentExecutor
  );

  // Create the Express app with A2A routes
  const appBuilder = new A2AExpressApp(requestHandler);
  const app = appBuilder.setupRoutes(express());

  // Start the server
  const PORT = 3000;
  app.listen(PORT, () => {
    console.log('========================================');
    console.log('       Echo Agent Server Started');
    console.log('========================================');
    console.log(`Server URL:    http://localhost:${PORT}`);
    console.log(`Agent Card:    http://localhost:${PORT}/.well-known/agent-card.json`);
    console.log('');
    console.log('Ready to receive messages!');
    console.log('Press Ctrl+C to stop');
    console.log('========================================');
  });
}

main().catch(console.error);
