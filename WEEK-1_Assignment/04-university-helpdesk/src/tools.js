import { tool } from "langchain";
import { z } from "zod";
import { lookupUniversityInformation } from "./university-data.js";

function safeLogTopic(topic) {
  return topic.replace(/[\r\n\t]/g, " ").slice(0, 100);
}

export function createUniversityInformationTool() {
  return tool(
    async ({ topic }) => {
      const information = lookupUniversityInformation(topic);
      console.info(
        `University information tool executed for topic "${safeLogTopic(topic)}".`,
      );
      return information;
    },
    {
      name: "get_university_information",
      description:
        "Look up a university policy or fact by its topic. Use this tool before making university-specific claims. Supported topics include attendance, examination, fees, library, assignments, and scholarship. It returns a not-found result for other topics.",
      schema: z.object({
        topic: z
          .string()
          .trim()
          .min(1)
          .describe("The university information topic to look up."),
      }),
    },
  );
}
