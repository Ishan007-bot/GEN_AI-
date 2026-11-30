export function createGeminiReplyGenerator({ client, model }) {
  if (typeof client?.models?.generateContent !== "function") {
    throw new TypeError("A Gemini client with models.generateContent is required.");
  }

  if (typeof model !== "string" || model.trim() === "") {
    throw new TypeError("A non-empty Gemini model identifier is required.");
  }

  return async function generateReply(prompt) {
    const result = await client.models.generateContent({
      model,
      contents: prompt,
    });

    return result.text;
  };
}
