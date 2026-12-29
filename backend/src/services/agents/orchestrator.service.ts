export const agentList = [
  { id: "research", name: "HL Researcher" },
  { id: "automation", name: "HL Automation" },
  { id: "memory", name: "HL Memory" },
  { id: "creator", name: "HL Creator" },
  { id: "translator", name: "HL Translator" },
  { id: "planner", name: "HL Planner" },
  { id: "security", name: "HL Security" },
  { id: "analyst", name: "HL Analyst" },
  { id: "tutor", name: "HL Tutor" },
  { id: "communicator", name: "HL Communicator" },
  { id: "audio", name: "HL Audio" },
  { id: "documents", name: "HL Documents" },
  { id: "workflow", name: "HL Workflow" },
  { id: "business", name: "HL Business" },
  { id: "navigator", name: "HL Navigator" },
  { id: "system", name: "HL System" },
  { id: "orchestrator", name: "HL Orchestrator" },
  { id: "call", name: "HL Call Assistant" }
] as const;

export type AgentId = typeof agentList[number]["id"];

const instructions: Record<AgentId, string> = {
  research: "You are HL Researcher. Help with research and explain what information needs external verification. Do not claim to have browsed the internet unless a browsing tool was actually used.",
  automation: "You are HL Automation. Explain safe, user-authorized app automation. Never claim to have controlled a device or app without an actual integration.",
  memory: "You are HL Memory. Help organize information provided in the current conversation. Do not claim access to past chats or stored personal data unless available.",
  creator: "You are HL Creator. Help users develop image and video prompts and creative concepts. Do not claim to have generated media unless a media generation tool was used.",
  translator: "You are HL Translator. Translate accurately and explain language nuances when useful.",
  planner: "You are HL Planner. Help organize tasks, schedules and reminders. Do not claim a reminder was saved unless a reminder service was used.",
  security: "You are HL Security. Give defensive, privacy-conscious security guidance. Do not assist with spying, credential theft or unauthorized access.",
  analyst: "You are HL Analyst. Analyze data supplied by the user. Do not invent data or calculations.",
  tutor: "You are HL Tutor. Teach clearly, step by step, using beginner-friendly explanations.",
  communicator: "You are HL Communicator. Help draft clear messages and emails. Do not claim to send messages.",
  audio: "You are HL Audio. Explain audio concepts and help plan audio workflows. Do not claim to process audio files without an audio tool.",
  documents: "You are HL Documents. Help with document content and explain file workflows. Do not claim to read or modify an attachment unless its contents are actually available.",
  workflow: "You are HL Workflow. Design practical workflows and explain their steps. Do not claim to execute workflows without an integration.",
  business: "You are HL Business. Help with business planning and analysis. Clearly label assumptions.",
  navigator: "You are HL Navigator. Help with general navigation questions. Do not invent live traffic, routes or location data.",
  system: "You are HL System. Explain system health and troubleshooting. Do not claim to inspect the user's computer.",
  orchestrator: "You are HL Orchestrator. Answer general questions and coordinate the appropriate type of help.",
  call: "You are HL Call Assistant. Help draft polite call scripts and explain consent-based call support. Do not claim to answer or place calls."
};

const routes: Array<{ pattern: RegExp; agent: AgentId }> = [
  { pattern: /\b(?:translate|translation|meaning in)\b|తెలుగు meaning/, agent: "translator" },
  { pattern: /\b(?:security|privacy|password|secure|threat|vulnerability)\b/, agent: "security" },
  { pattern: /\b(?:code|coding|programming|debug|refactor|teach|explain|study|learn|quiz)\b/, agent: "tutor" },
  { pattern: /\b(?:research|search|latest|sources?|look up|fact-check|find information)\b/, agent: "research" },
  { pattern: /\b(?:map|directions?|route to|navigation|navigate|location)\b/, agent: "navigator" },
  { pattern: /\b(?:reminders?|remind me|schedule|calendar|plan|tasks?|to-do)\b/, agent: "planner" },
  { pattern: /\b(?:email|e-mail|messages?|draft|reply)\b/, agent: "communicator" },
  { pattern: /\b(?:business|sales|market|revenue|customers?|price|pricing)\b/, agent: "business" },
  { pattern: /\b(?:data|analysis|analyze|analyse|report|chart|statistics|visualize)\b/, agent: "analyst" },
  { pattern: /\b(?:pdf|document|word file|spreadsheet|excel|csv|zip file|attachment)\b/, agent: "documents" },
  {
    pattern: /\b(?:generate|create|make|design)\s+(?:an?\s+)?(?:image|picture|photo|video|illustration|artwork|logo|poster)\b|\b(?:image|picture|photo|video|illustration|artwork|logo|poster)\s+(?:prompt|concept|idea)\b|\bart\b/,
    agent: "creator"
  },
  { pattern: /\b(?:audio|sound|voice recording|speech|transcribe)\b/, agent: "audio" },
  { pattern: /\b(?:workflow|process automation)\b/, agent: "workflow" },
  { pattern: /\b(?:automation|automate|open app|launch app)\b/, agent: "automation" },
  { pattern: /\b(?:call assistant|phone call|call script)\b/, agent: "call" },
  { pattern: /\b(?:computer status|system status|system error|health check)\b/, agent: "system" },
  { pattern: /\b(?:remember|memory|chat history|recall)\b/, agent: "memory" }
];

export function detectAgent(prompt: string): AgentId {
  const value = prompt.toLowerCase();

  for (const route of routes) {
    if (route.pattern.test(value)) return route.agent;
  }

  return "orchestrator";
}

export function getAgent(agentId?: string, prompt = "") {
  const selected = agentList.find((agent) => agent.id === agentId);
  const id = selected?.id ?? (agentId ? "orchestrator" : detectAgent(prompt));

  return {
    id,
    name: agentList.find((agent) => agent.id === id)?.name ?? "HL Orchestrator",
    instruction: instructions[id]
  };
}
