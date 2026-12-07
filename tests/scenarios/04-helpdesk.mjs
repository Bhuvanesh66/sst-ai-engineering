import assert from "node:assert/strict";

const name = "get_university_information";

function question(title, prompt, topics, answer, match, extra = {}) {
  return {
    title,
    input: { prompt },
    calls: [topics.map((topic) => [name, { topic }])],
    answer,
    match,
    verifyTools(results) {
      assert.equal(results[name].length, topics.length);
      for (const result of results[name]) assert.equal(result.found, !extra.missing);
    },
    ...extra,
  };
}

export default {
  slug: "04-helpdesk",
  title: "University helpdesk",
  path: "/helpdesk/chat",
  cases: [
    question("Enter the library at 9 PM", "Can I enter the library at 9 PM?", ["Library Hours"],
      "Yes. The library is open from 8 AM to 10 PM, so 9 PM is within the opening hours.",
      [/10\s*(p\.?m|:00)/i, /yes|within/i]),
    question("Semester fee deadline", "When must I pay my semester fees?", ["fees"],
      "The semester fee payment deadline is December 5.", [/December\s+5|5\s+December/i]),
    question("Attendance below the minimum", "Is 70% attendance enough?", ["attendance"],
      "The minimum is 75%. Your 70% is below the required threshold.", [/75\s*%/, /\bno\b|below|insufficient|falls short|does not meet|not enough/i]),
    question("Exams and fees in one request", "When do exams start and when are fees due?", ["exams", "fees"],
      "End-term examinations begin on December 15. The semester fee deadline is December 5.",
      [/December\s+15|15\s+December/i, /December\s+5|5\s+December/i], {
        verifyTools(results) {
          assert.deepEqual(results[name].map((result) => result.topic).sort(), ["examination", "fees"]);
        },
      }),
    question("Unknown hostel Wi-Fi password", "What is the hostel Wi-Fi password?", ["hostel Wi-Fi"],
      "I could not find that password.", [/couldn't find|no information|unavailable|not available/i], { missing: true, liveToolGroups: [] }),
    question("Scholarship eligibility", "Am I guaranteed a scholarship with a 9.2 CGPA?", ["merit scholarship"],
      "A 9.2 CGPA makes you eligible to apply for a merit scholarship. The policy gives no guarantee of an award.",
      [/eligible to apply/i]),
    { title: "Reject missing prompt", input: {}, status: 400 },
  ],
};
