// Each required section is matched by a tolerant pattern so harmless wording
// changes from the model ("4-Week Roadmap", "Skill Gaps & Priorities") do not
// turn a complete answer into a 502.
const REQUIRED_SECTIONS = [
  /(current\s+)?market\s+requirements/i,
  /(existing|current)\s+strengths/i,
  /skill\s+gaps/i,
  /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[\s-]*weeks?\s+(learning\s+)?(roadmap|plan)|learning\s+roadmap/i,
  /project\s+recommendations|recommended\s+projects/i,
];

const SOURCES_HEADING = /^\s*(?:#{1,6}\s*|\*\*)?sources\b/im;

function messageType(message) {
  return typeof message?.getType === "function"
    ? message.getType()
    : message?.type;
}

// One log-safe line per tool call the agent made, e.g.
// `tavily_search args={"query":"backend developer jobs India"}`.
export function describeToolCalls(result) {
  if (!Array.isArray(result?.messages)) {
    return [];
  }

  return result.messages
    .filter((message) => messageType(message) === "ai")
    .flatMap((message) => message.tool_calls ?? [])
    .map((call) => {
      const args = JSON.stringify(call.args ?? {}).replace(/[\r\n]/g, " ").slice(0, 300);
      return `${call.name} args=${args}`;
    });
}

export function getSearchToolResults(result, toolName) {
  if (!Array.isArray(result?.messages)) {
    return [];
  }

  return result.messages.filter(
    (message) => messageType(message) === "tool" && message.name === toolName,
  );
}

function collectUrls(value, urls) {
  if (typeof value === "string") {
    try {
      const parsedJson = JSON.parse(value);
      if (parsedJson !== null && typeof parsedJson === "object") {
        collectUrls(parsedJson, urls);
      }
    } catch {
      // Tool output is often plain text rather than JSON.
    }

    const candidates = value.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
    for (const candidate of candidates) {
      const trimmed = candidate.replace(/[),.;!?}\]*]+$/g, "");
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          urls.add(parsed.href);
        }
      } catch {
        // Ignore text that only resembles a URL.
      }
    }

    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectUrls(item, urls);
    }
    return;
  }

  if (value !== null && typeof value === "object") {
    for (const item of Object.values(value)) {
      collectUrls(item, urls);
    }
  }
}

export function getRetrievedSourceUrls(toolResults) {
  const urls = new Set();
  for (const message of toolResults) {
    collectUrls(message.content, urls);
  }
  return urls;
}

export function extractFinalAnswer(result) {
  const messages = result?.messages;
  if (!Array.isArray(messages)) {
    return "";
  }

  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messageType(messages[index]) === "ai") {
      const content = messages[index].content;
      if (typeof content === "string") {
        return content.trim();
      }

      if (Array.isArray(content)) {
        return content
          .map((block) => {
            if (typeof block === "string") {
              return block;
            }
            if (
              block !== null &&
              typeof block === "object" &&
              block.type === "text" &&
              typeof block.text === "string"
            ) {
              return block.text;
            }
            return "";
          })
          .join("")
          .trim();
      }
      return "";
    }
  }

  return "";
}

export function hasRequiredSections(answer) {
  return REQUIRED_SECTIONS.every((section) => section.test(answer));
}

export function verifyAndAppendSources(answer, retrievedUrls) {
  const answerUrls = new Set();
  collectUrls(answer, answerUrls);

  for (const url of answerUrls) {
    if (!retrievedUrls.has(url)) {
      return null;
    }
  }

  if (SOURCES_HEADING.test(answer) && answerUrls.size > 0) {
    return answer;
  }

  const sources = [...(answerUrls.size > 0 ? answerUrls : retrievedUrls)].slice(0, 5);
  if (sources.length === 0) {
    return null;
  }

  return `${answer}\n\nSources:\n${sources.map((url) => `- ${url}`).join("\n")}`;
}
