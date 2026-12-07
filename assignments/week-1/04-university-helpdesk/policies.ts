const policies = [
  { topic: "attendance", aliases: ["attendance requirement", "class attendance"], information: "Students must maintain a minimum attendance of 75%." },
  { topic: "examination", aliases: ["examinations", "exam", "exams", "end term exams"], information: "End-term examinations begin on December 15." },
  { topic: "fees", aliases: ["fee", "semester fee", "semester fees", "tuition", "fee payment"], information: "The semester fee payment deadline is December 5." },
  { topic: "library", aliases: ["library hours", "library timings"], information: "The library is open from 8 AM to 10 PM." },
  { topic: "assignments", aliases: ["assignment", "late submission", "late submissions"], information: "Late submissions carry a penalty of 10% per day." },
  { topic: "scholarship", aliases: ["scholarships", "merit scholarship"], information: "Students with a CGPA above 9 are eligible to apply for a merit scholarship." },
];

export function findPolicy(topic: string) {
  const normalized = topic.toLowerCase().trim().replace(/[-_\s]+/g, " ");
  const match = policies.find((policy) => policy.topic === normalized || policy.aliases.includes(normalized));
  return match
    ? { found: true as const, topic: match.topic, information: match.information }
    : { found: false as const, information: "No policy is available for this topic." };
}
