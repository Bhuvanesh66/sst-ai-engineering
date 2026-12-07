const expenses = [
  { id: 1, category: "food", amount: 450 },
  { id: 2, category: "travel", amount: 1_200 },
  { id: 3, category: "shopping", amount: 2_500 },
  { id: 4, category: "food", amount: 800 },
  { id: 5, category: "entertainment", amount: 1_500 },
  { id: 6, category: "travel", amount: 600 },
  { id: 7, category: "food", amount: 950 },
  { id: 8, category: "shopping", amount: 3_000 },
  { id: 9, category: "utilities", amount: 1_800 },
  { id: 10, category: "entertainment", amount: 700 },
];

const monthlyBudget = 20_000;
const currency = "INR";

export function totalExpenses() {
  return { currency, total: expenses.reduce((total, expense) => total + expense.amount, 0) };
}

export function categoryExpenses(category: string) {
  const normalized = category.trim().toLowerCase();
  const items = expenses.filter((expense) => expense.category === normalized);
  return items.length
    ? { found: true as const, currency, category: normalized, total: items.reduce((sum, item) => sum + item.amount, 0) }
    : { found: false as const, message: "No recorded expenses in this category." };
}

export function expenseBreakdown() {
  const categories = new Map<string, number>();
  for (const { category, amount } of expenses) {
    categories.set(category, (categories.get(category) ?? 0) + amount);
  }
  return {
    currency,
    categories: [...categories].map(([category, amount]) => ({ category, amount }))
      .sort((left, right) => right.amount - left.amount || left.category.localeCompare(right.category)),
  };
}

export function budgetStatus(proposedAmount?: number) {
  const { total } = totalExpenses();
  const remaining = monthlyBudget - total;
  const status = { currency, monthlyBudget, total, remaining };
  if (proposedAmount === undefined) return status;

  const balancePaise = remaining * 100 - Math.round(proposedAmount * 100);
  return {
    ...status,
    proposedAmount,
    withinBudget: balancePaise >= 0,
    remainingAfterPurchase: balancePaise / 100,
    shortfall: Math.max(0, -balancePaise) / 100,
  };
}
