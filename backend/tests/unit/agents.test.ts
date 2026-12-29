import { describe, expect, it } from "vitest";
import { agentList, detectAgent } from "../../src/services/agents/orchestrator.service.js";

describe("agent intent routing", () => {
  it.each([
    ["Find the latest research sources", "research"],
    ["Automate opening an app", "automation"],
    ["Remember my preferences", "memory"],
    ["Create a logo for my project", "creator"],
    ["Translate this sentence to Telugu", "translator"],
    ["Plan my tasks for the week", "planner"],
    ["How should I price my product?", "business"],
    ["Help me secure my account", "security"],
    ["Analyze this dataset", "analyst"],
    ["Explain how arrays work", "tutor"],
    ["Draft an email to my team", "communicator"],
    ["Transcribe this audio recording", "audio"],
    ["Summarize the attached PDF", "documents"],
    ["Design a workflow for onboarding", "workflow"],
    ["Show me directions to the airport", "navigator"],
    ["Check my computer status", "system"],
    ["Write a phone call script", "call"],
    ["Hello there", "orchestrator"]
  ])("routes %s to %s", (prompt, expectedAgent) => {
    expect(detectAgent(prompt)).toBe(expectedAgent);
  });

  it("does not mistake code generation, plans, or business design for media creation", () => {
    expect(detectAgent("Generate Python code to parse a file")).toBe("tutor");
    expect(detectAgent("Start a plan for the week")).toBe("planner");
    expect(detectAgent("Design a pricing strategy")).toBe("business");
  });

  it("keeps all 18 agent IDs unique", () => {
    const ids = agentList.map((agent) => agent.id);
    expect(ids).toHaveLength(18);
    expect(new Set(ids).size).toBe(ids.length);
  });
});