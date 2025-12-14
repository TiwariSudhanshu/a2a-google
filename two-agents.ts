/**
 * Two Agents Communicating Example
 *
 * This example shows the core concept of A2A: agents talking to each other.
 *
 * Architecture:
 * - Agent A (Weather Agent): Provides weather information
 * - Agent B (Assistant Agent): Calls Agent A to get weather data
 * - User talks to Agent B, which delegates to Agent A
 *
 * This demonstrates:
 * - Agent-to-agent communication
 * - An agent acting as both server AND client
 * - Multi-agent orchestration
 */

import express, { Express } from 'express';
import { v4 as uuidv4 } from 'uuid';
import type { AgentCard, Message, MessageSendParams } from '@a2a-js/sdk';
import {
  AgentExecutor,
  RequestContext,
  ExecutionEventBus,
  DefaultRequestHandler,
  InMemoryTaskStore,
} from '@a2a-js/sdk/server';
import { A2AExpressApp } from '@a2a-js/sdk/server/express';
import { A2AClient } from '@a2a-js/sdk/client';
import type { SendMessageSuccessResponse } from '@a2a-js/sdk';

// ============================================
// AGENT A: Weather Agent (Port 3001)
// ============================================
// A simple agent that provides weather information

const weatherAgentCard: AgentCard = {
  name: 'Weather Agent',
  description: 'Provides weather information for cities',
  url: 'http://localhost:3001/',
  version: '1.0.0',
  protocolVersion: '0.3.0',
  capabilities: { streaming: false, pushNotifications: false },
  defaultInputModes: ['text'],
  defaultOutputModes: ['text'],
  skills: [
    {
      id: 'weather',
      name: 'Get Weather',
      description: 'Get weather for a city',
      tags: ['weather'],
    },
  ],
};

class WeatherAgentExecutor implements AgentExecutor {
  // Simple mock weather data
  private weatherData: Record<string, string> = {
    'new york': 'Sunny, 72°F (22°C)',
    'london': 'Cloudy, 59°F (15°C)',
    'tokyo': 'Rainy, 68°F (20°C)',
    'paris': 'Partly cloudy, 64°F (18°C)',
    'sydney': 'Clear, 77°F (25°C)',
  };

  async execute(ctx: RequestContext, eventBus: ExecutionEventBus): Promise<void> {
    const textPart = ctx.userMessage.parts.find((p) => p.kind === 'text');
    const query = textPart?.text?.toLowerCase() || '';

    console.log(`[WeatherAgent] Received query: "${query}"`);

    // Find weather for the city
    let weather = 'City not found. Try: New York, London, Tokyo, Paris, Sydney';
    for (const [city, data] of Object.entries(this.weatherData)) {
      if (query.includes(city)) {
        weather = `Weather in ${city.charAt(0).toUpperCase() + city.slice(1)}: ${data}`;
        break;
      }
    }

    const response: Message = {
      kind: 'message',
      messageId: uuidv4(),
      role: 'agent',
      parts: [{ kind: 'text', text: weather }],
      contextId: ctx.contextId,
    };

    eventBus.publish(response);
    eventBus.finished();
    console.log(`[WeatherAgent] Responded: "${weather}"`);
  }

  cancelTask = async (): Promise<void> => {};
}

// ============================================
// AGENT B: Assistant Agent (Port 3002)
// ============================================
// An agent that can call other agents (like Weather Agent)

const assistantAgentCard: AgentCard = {
  name: 'Assistant Agent',
  description: 'A helpful assistant that can get weather information',
  url: 'http://localhost:3002/',
  version: '1.0.0',
  protocolVersion: '0.3.0',
  capabilities: { streaming: false, pushNotifications: false },
  defaultInputModes: ['text'],
  defaultOutputModes: ['text'],
  skills: [
    {
      id: 'assist',
      name: 'General Assistant',
      description: 'Helps with various tasks including weather',
      tags: ['assistant'],
    },
  ],
};

class AssistantAgentExecutor implements AgentExecutor {
  private weatherClient: A2AClient | null = null;

  async execute(ctx: RequestContext, eventBus: ExecutionEventBus): Promise<void> {
    const textPart = ctx.userMessage.parts.find((p) => p.kind === 'text');
    const query = textPart?.text?.toLowerCase() || '';

    console.log(`[AssistantAgent] Received: "${query}"`);

    let responseText: string;

    // Check if the user is asking about weather
    if (query.includes('weather')) {
      console.log(`[AssistantAgent] Delegating to Weather Agent...`);

      // Connect to Weather Agent if not already connected
      if (!this.weatherClient) {
        this.weatherClient = await A2AClient.fromCardUrl(
          'http://localhost:3001/.well-known/agent-card.json'
        );
      }

      // Send message to Weather Agent
      const params: MessageSendParams = {
        message: {
          kind: 'message',
          messageId: uuidv4(),
          role: 'user',
          parts: [{ kind: 'text', text: query }],
        },
      };

      const weatherResponse = await this.weatherClient.sendMessage(params);

      if ('error' in weatherResponse) {
        responseText = `Sorry, I couldn't get the weather: ${weatherResponse.error.message}`;
      } else {
        const result = (weatherResponse as SendMessageSuccessResponse).result as Message;
        const weatherText = result.parts.find((p) => p.kind === 'text')?.text || 'No data';
        responseText = `I checked with my Weather Agent friend! ${weatherText}`;
      }
    } else {
      // Handle other queries
      responseText = `Hello! I'm your assistant. Ask me about the weather in cities like New York, London, or Tokyo!`;
    }

    const response: Message = {
      kind: 'message',
      messageId: uuidv4(),
      role: 'agent',
      parts: [{ kind: 'text', text: responseText }],
      contextId: ctx.contextId,
    };

    eventBus.publish(response);
    eventBus.finished();
    console.log(`[AssistantAgent] Responded: "${responseText}"`);
  }

  cancelTask = async (): Promise<void> => {};
}

// ============================================
// Start both agents and demonstrate communication
// ============================================

function createAgentServer(
  agentCard: AgentCard,
  executor: AgentExecutor,
  port: number
): Express {
  const taskStore = new InMemoryTaskStore();
  const requestHandler = new DefaultRequestHandler(agentCard, taskStore, executor);
  const appBuilder = new A2AExpressApp(requestHandler);
  return appBuilder.setupRoutes(express());
}

async function main() {
  console.log('========================================');
  console.log('  Two Agents Communication Example');
  console.log('========================================\n');

  // Start Weather Agent on port 3001
  const weatherApp = createAgentServer(
    weatherAgentCard,
    new WeatherAgentExecutor(),
    3001
  );

  await new Promise<void>((resolve) => {
    weatherApp.listen(3001, () => {
      console.log('[WeatherAgent] Started on http://localhost:3001');
      resolve();
    });
  });

  // Start Assistant Agent on port 3002
  const assistantApp = createAgentServer(
    assistantAgentCard,
    new AssistantAgentExecutor(),
    3002
  );

  await new Promise<void>((resolve) => {
    assistantApp.listen(3002, () => {
      console.log('[AssistantAgent] Started on http://localhost:3002');
      resolve();
    });
  });

  console.log('\n========================================');
  console.log('  Both agents running! Now testing...');
  console.log('========================================\n');

  // Wait a bit for servers to be ready
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Create a client to talk to the Assistant Agent
  const client = await A2AClient.fromCardUrl(
    'http://localhost:3002/.well-known/agent-card.json'
  );

  // Test 1: Simple greeting (handled by Assistant directly)
  console.log('\n--- Test 1: Simple greeting ---');
  await sendTestMessage(client, 'Hello!');

  // Test 2: Weather query (Assistant delegates to Weather Agent)
  console.log('\n--- Test 2: Weather query (agent-to-agent) ---');
  await sendTestMessage(client, "What's the weather in Tokyo?");

  // Test 3: Another weather query
  console.log('\n--- Test 3: Another weather query ---');
  await sendTestMessage(client, 'Tell me the weather in London');

  console.log('\n========================================');
  console.log('  Demo complete! Press Ctrl+C to exit');
  console.log('========================================');
}

async function sendTestMessage(client: A2AClient, text: string): Promise<void> {
  console.log(`\n[User] "${text}"`);

  const params: MessageSendParams = {
    message: {
      kind: 'message',
      messageId: uuidv4(),
      role: 'user',
      parts: [{ kind: 'text', text }],
    },
  };

  const response = await client.sendMessage(params);

  if ('error' in response) {
    console.log(`[Error] ${response.error.message}`);
  } else {
    const result = (response as SendMessageSuccessResponse).result as Message;
    const responseText = result.parts.find((p) => p.kind === 'text')?.text || 'No response';
    console.log(`[AssistantAgent -> User] "${responseText}"`);
  }
}

main().catch(console.error);
