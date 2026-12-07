import assert from "node:assert/strict";

const amount = (value) => Number(value).toLocaleString("en-IN");

function expense(title, prompt, name, args, answer, match) {
  return {
    title,
    input: { prompt },
    calls: [[[name, args]]],
    answer: (results) => answer(results[name][0]),
    match,
  };
}

export default {
  slug: "05-expenses",
  title: "Expense assistant",
  path: "/expenses/chat",
  cases: [
    expense("Calculate total spending", "How much have I spent?", "get_total_expenses", {},
      ({ total }) => `You have spent INR ${amount(total)}.`, [/13,?500/]),
    expense("Calculate food spending", "How much did I spend on food?", "get_category_expenses", { category: "  Food  " },
      ({ total }) => `You spent INR ${amount(total)} on food.`, [/2,?200/, /food/i]),
    expense("Identify the largest category", "Which category is highest?", "get_expense_breakdown", {},
      ({ categories }) => `${categories[0].category} is highest at INR ${amount(categories[0].amount)}.`, [/shopping/i, /5,?500/]),
    expense("Calculate remaining budget", "How much budget remains?", "get_budget_status", {},
      ({ monthlyBudget, remaining }) => `You have INR ${amount(remaining)} left out of INR ${amount(monthlyBudget)}.`, [/6,?500/]),
    expense("Check purchase shortfall", "Can I spend another INR 8,000?", "get_budget_status", { proposedAmount: 8_000 },
      ({ withinBudget, shortfall }) => {
        assert.equal(withinBudget, false);
        return `That purchase exceeds the budget by INR ${amount(shortfall)}.`;
      }, [/1,?500/, /exceed|short/i]),
    expense("Ground advice in the breakdown", "How can I reduce expenses?", "get_expense_breakdown", {},
      ({ categories }) => `Start with discretionary ${categories[0].category}, your largest category at INR ${amount(categories[0].amount)}.`, [/shopping/i]),
    expense("Handle an unrecorded category", "How much did I spend on rent?", "get_category_expenses", { category: "rent" },
      ({ found, message }) => {
        assert.equal(found, false);
        return message;
      }, [/no (record|expense|rent)|don't have .*record/i]),
    {
      title: "Combine breakdown and available budget",
      input: { prompt: "Where am I spending the most and how much budget is left?" },
      calls: [[["get_expense_breakdown", {}]], [["get_budget_status", {}]]],
      answer(results) {
        const highest = results.get_expense_breakdown[0].categories[0];
        const status = results.get_budget_status[0];
        return `${highest.category} is highest at INR ${amount(highest.amount)}. You have INR ${amount(status.remaining)} left.`;
      },
      match: [/shopping/i, /5,?500/, /6,?500/],
    },
    { title: "Reject whitespace-only prompt", input: { prompt: "   " }, status: 400 },
  ],
};
