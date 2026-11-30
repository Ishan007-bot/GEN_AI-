const REQUIRED_SECTIONS = [
  "Current market requirements",
  "Existing strengths",
  "Skill gaps and priorities",
  "Four-week learning roadmap",
  "Project recommendations",
];

function messageType(message) {
  return typeof message?.getType === "function"
    ? message.getType()
    : message?.type;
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
    const candidates = value.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
    for (const candidate of candidates) {
      const trimmed = candidate.replace(/[),.;!?}\]]+$/g, "");
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          urls.add(parsed.href);
        }
      } catch {
        // Ignore text that only resembles a URL.
      }

      try {
        const parsedJson = JSON.parse(value);
        if (parsedJson !== value) {
          collectUrls(parsedJson, urls);
        }
      } catch {
        // Tool output is often plain text rather than JSON.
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
  return REQUIRED_SECTIONS.every((section) =>
    answer.toLowerCase().includes(section.toLowerCase()),
  );
}

export function verifyAndAppendSources(answer, retrievedUrls) {
  const answerUrls = new Set();
  collectUrls(answer, answerUrls);

  for (const url of answerUrls) {
    if (!retrievedUrls.has(url)) {
      return null;
    }
  }

  if (/^sources\s*:/im.test(answer)) {
    return answer;
  }

  const sources = [...(answerUrls.size > 0 ? answerUrls : retrievedUrls)].slice(0, 5);
  if (sources.length === 0) {
    return null;
  }

  return `${answer}\n\nSources:\n${sources.map((url) => `- ${url}`).join("\n")}`;
}
