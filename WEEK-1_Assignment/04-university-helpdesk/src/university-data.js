export const universityInformation = Object.freeze([
  {
    topic: "attendance",
    information: "Students must maintain a minimum attendance of 75%.",
  },
  {
    topic: "examination",
    information: "End-term examinations begin on December 15.",
  },
  {
    topic: "fees",
    information: "The semester fee payment deadline is December 5.",
  },
  {
    topic: "library",
    information: "The library is open from 8 AM to 10 PM.",
  },
  {
    topic: "assignments",
    information: "Late submissions carry a penalty of 10% per day.",
  },
  {
    topic: "scholarship",
    information:
      "Students with a CGPA above 9 are eligible to apply for a merit scholarship.",
  },
]);

// Common paraphrases the agent may pass as a topic, mapped to the canonical
// data topic. Matching stays exact after normalization, so unrelated topics
// such as "hostel wifi" still return a not-found result.
const TOPIC_ALIASES = Object.freeze({
  attendance: "attendance",
  "attendance requirement": "attendance",
  "minimum attendance": "attendance",
  exam: "examination",
  exams: "examination",
  examinations: "examination",
  "end-term exams": "examination",
  "end term exams": "examination",
  "exam schedule": "examination",
  fee: "fees",
  "fee deadline": "fees",
  "fee payment": "fees",
  "semester fees": "fees",
  tuition: "fees",
  library: "library",
  "library hours": "library",
  "library timings": "library",
  assignment: "assignments",
  "late submission": "assignments",
  "late submissions": "assignments",
  "assignment penalty": "assignments",
  scholarships: "scholarship",
  "merit scholarship": "scholarship",
});

function normalizeTopic(topic) {
  const normalized = topic.trim().toLowerCase().replace(/[\s_]+/g, " ");
  return TOPIC_ALIASES[normalized] ?? normalized;
}

export function lookupUniversityInformation(topic) {
  if (typeof topic !== "string" || topic.trim() === "") {
    throw new TypeError("topic must be a non-empty string.");
  }

  const normalizedTopic = normalizeTopic(topic);
  const matchingInformation = universityInformation.find(
    (entry) => entry.topic === normalizedTopic,
  );

  if (!matchingInformation) {
    return `No university information found for topic "${normalizedTopic}".`;
  }

  return matchingInformation.information;
}
