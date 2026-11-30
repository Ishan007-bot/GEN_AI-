function messageType(message) {
  return typeof message?.getType === "function"
    ? message.getType()
    : message?.type;
}

export function getToolResults(result, toolName) {
  if (!Array.isArray(result?.messages)) {
    return [];
  }

  return result.messages.filter(
    (message) => messageType(message) === "tool" && message.name === toolName,
  );
}

function normalizeUrl(candidate) {
  const trimmed = candidate.replace(/[),.;!?}\]]+$/g, "");
  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

function collectUrls(value, urls) {
  if (typeof value === "string") {
    let parsedJson;
    try {
      parsedJson = JSON.parse(value);
    } catch {
      parsedJson = undefined;
    }

    if (parsedJson !== undefined && parsedJson !== value) {
      collectUrls(parsedJson, urls);
    }

    const candidates = value.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
    for (const candidate of candidates) {
      const url = normalizeUrl(candidate);
      if (url) {
        urls.add(url);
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

export function getRetrievedUrls(toolResults) {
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
    if (messageType(messages[index]) !== "ai") {
      continue;
    }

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

  return "";
}

export function verifyAndAppendExternalSources(answer, retrievedUrls) {
  const answerUrls = new Set();
  collectUrls(answer, answerUrls);

  for (const url of answerUrls) {
    if (!retrievedUrls.has(url)) {
      return null;
    }
  }

  if (answerUrls.size === 0) {
    const sources = [...retrievedUrls].slice(0, 5);
    if (sources.length === 0) {
      return null;
    }
    return `${answer}\n\nExternal sources:\n${sources.map((url) => `- ${url}`).join("\n")}`;
  }

  return answer;
}
