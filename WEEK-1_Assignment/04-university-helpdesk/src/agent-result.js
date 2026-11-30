function messageType(message) {
  return typeof message?.getType === "function"
    ? message.getType()
    : message?.type;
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
