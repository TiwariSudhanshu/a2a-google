/**
 * Simple A2A Client
 *
 * This client demonstrates how to:
 * 1. Connect to an A2A agent by its Agent Card URL
 * 2. Send messages to the agent
 * 3. Receive and process responses
 *
 * The A2A protocol uses JSON-RPC 2.0 over HTTP for communication.
 */

import { A2AClient } from '@a2a-js/sdk/client';
import type { Message, MessageSendParams, SendMessageSuccessResponse } from '@a2a-js/sdk';
import { v4 as uuidv4 } from 'uuid';

// ============================================
// STEP 1: Connect to the Agent
// ============================================

async function main() {
  console.log('========================================');
  console.log('       A2A Client - Connecting');
  console.log('========================================');

  // Create a client by pointing to the agent's Agent Card URL
  // The client automatically fetches the agent card to learn
  // the agent's capabilities and endpoint
  const client = await A2AClient.fromCardUrl(
    'http://localhost:3000/.well-known/agent-card.json'
  );

  console.log('Connected to agent!');
  console.log('');

  // ============================================
  // STEP 2: Send messages to the agent
  // ============================================

  // Example 1: Send a simple greeting
  await sendMessage(client, 'Hello, Agent!');

  // Example 2: Send another message
  await sendMessage(client, 'How are you today?');

  // Example 3: Send a farewell
  await sendMessage(client, 'Goodbye!');

  console.log('========================================');
  console.log('       All messages sent!');
  console.log('========================================');
}

// ============================================
// Helper function to send a message
// ============================================

async function sendMessage(client: A2AClient, text: string): Promise<void> {
  console.log(`[Client] Sending: "${text}"`);

  // Create the message parameters
  const sendParams: MessageSendParams = {
    message: {
      kind: 'message',
      messageId: uuidv4(),
      role: 'user',
      parts: [{ kind: 'text', text }],
    },
  };

  // Send the message and wait for a response
  const response = await client.sendMessage(sendParams);

  // Handle the response
  if ('error' in response) {
    console.error(`[Client] Error: ${response.error.message}`);
  } else {
    const result = (response as SendMessageSuccessResponse).result;

    // The result can be either a Message (direct response) or a Task
    if (result.kind === 'message') {
      const message = result as Message;
      const textPart = message.parts.find((p) => p.kind === 'text');
      console.log(`[Agent] Response: "${textPart?.text}"`);
    } else if (result.kind === 'task') {
      // For task-based responses (long-running operations)
      console.log(`[Agent] Task created: ${result.id}, Status: ${result.status.state}`);
    }
  }

  console.log('');
}

// Run the client
main().catch(console.error);
