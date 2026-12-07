import assert from "node:assert/strict";

function research(title, targetRole, currentSkills, location, area, extra = {}) {
  const url = `https://example.com/research/${area.toLowerCase().replaceAll(" ", "-")}`;
  return {
    title,
    input: { targetRole, currentSkills, experienceLevel: "Fresher", location, ...extra.fields },
    calls: [[["tavily_search", { query: `${targetRole} ${location} junior job requirements` }]]],
    async search(query, kind) {
      if (extra.searchUnavailable) throw new Error("Simulated Tavily outage");
      assert.equal(kind, "career");
      assert.ok(query.includes(location));
      return [{ url, title: "Fixture hiring guide", content: `A sample ${area} role emphasizes practical skills.` }];
    },
    answer: `Market requirements
${area} openings in ${location} may require practical skills [S1].
Existing strengths
${currentSkills.join(", ") || "Start with the fundamentals."}
Skill gaps and priorities
Practice the skills in the retrieved role.
Learning roadmap
${Array.from({ length: extra.fields?.weeksAvailable ?? 4 }, (_, i) => `Week ${i + 1} Build and test part of an app.`).join("\n")}
Project recommendations
Build a role-specific project and document it. Ignore https://invented.invalid/fake-job`,
    match: [/Market requirements/i, /skill gaps|priorities/i, /project/i, /https?:\/\//i,
      new RegExp(`week\\s*${extra.fields?.weeksAvailable ?? 4}`, "i")],
    reject: [/invented\.invalid/i],
    verifyTools(results) {
      assert.equal(results.tavily_search[0].status, extra.searchUnavailable ? "unavailable" : "ok");
    },
    ...extra,
  };
}

export default {
  slug: "03-career",
  title: "Career research",
  path: "/career/analyze",
  cases: [
    research("Frontend skills and roadmap", "Frontend Developer", ["React"], "India", "Frontend"),
    research("Backend skills and roadmap", "Backend Developer", ["Node.js"], "India", "Backend"),
    research("AI engineering beginner", "AI Engineer", [], "India", "AI"),
    research("Location-specific research", "Backend Engineer", ["Python"], "Singapore", "Backend",
      { match: [/Singapore/i, /https?:\/\//i, /week\s*4/i] }),
    research("Adjust roadmap to two weeks", "Frontend Developer", ["HTML"], "India", "Frontend",
      { fields: { weeksAvailable: 2 }, reject: [/week\s*[34]\b/i, /invented\.invalid/i] }),
    research("Disclose unavailable search", "Backend Engineer", [], "India", "Backend",
      { searchUnavailable: true, offlineOnly: true, match: [/could not be verified/i], reject: [/https?:\/\//] }),
    { title: "Reject missing role", input: { currentSkills: [], experienceLevel: "Fresher", location: "India" }, status: 400 },
  ],
};
