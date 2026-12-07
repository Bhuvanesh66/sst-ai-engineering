import assert from "node:assert/strict";

const stockEvidence = [["check_stock", "search_product"]];
const amount = (value) => Number(value).toLocaleString("en-IN");

function shop(title, prompt, calls, answer, match, extra = {}) {
  return {
    title, input: { prompt }, calls, answer, match,
    excludedTools: ["tavily_search"], ...extra,
  };
}

export default {
  slug: "06-shopping",
  title: "Shopping advisor",
  path: "/shopping/chat",
  cases: [
    shop("Look up MacBook Air store price", "What is the price of the MacBook Air in your store?",
      [[["search_product", { productName: "  macbook Air  " }]]],
      ({ search_product: [result] }) => `${result.product.name} costs INR ${amount(result.product.price)} in the store.`,
      [/MacBook Air/i, /90,?000/]),
    shop("Include listings exactly at the price ceiling", "List laptops under or equal to INR 60,000 from your store.",
      [[["filter_products", { category: "laptops", maxPrice: 60_000 }]]],
      ({ filter_products: [{ products }] }) => products.map((item) =>
        `${item.name} is INR ${amount(item.price)} (${item.stock ? "in stock" : "out of stock"}).`).join(" "),
      [/Lenovo/i, /ASUS/i, /Dell/i, /out of stock|unavailable/i]),
    shop("Check Dell Inspiron stock", "Is the Dell Inspiron available in your store?",
      [[["check_stock", { productName: "Dell Inspiron" }]]],
      ({ check_stock: [result] }) => `${result.name} is ${result.available ? "in stock" : "out of stock"}.`,
      [/Dell/i, /out of stock|unavailable/i], { liveToolGroups: stockEvidence }),
    shop("Recommend an available 16 GB laptop", "Recommend an available laptop within INR 60,000 with at least 16GB RAM from your store.",
      [[["filter_products", { category: "laptop", maxPrice: 60_000, minRamGB: 16 }]]],
      ({ filter_products: [{ products }] }) => {
        const item = products.find((product) => product.stock > 0);
        assert.equal(products.length, 2);
        return `The ${item.name} has ${item.ram} and costs INR ${amount(item.price)}. It is available.`;
      }, [/ASUS/i, /16\s*GB/i, /55,?000/]),
    shop("Compare store and external pricing", "Compare your ASUS Vivobook with online prices in India.",
      [[["search_product", { productName: "ASUS Vivobook" }]], [["tavily_search", { query: "ASUS Vivobook 16 GB price India" }]]],
      ({ search_product: [result] }) => `Store price: INR ${amount(result.product.price)}. One external listing may be INR 59,990 [S1]. A model number is needed to verify a like-for-like comparison.`,
      [/55,?000/, /https?:\/\//, /variant|model|configuration/i], {
        excludedTools: [],
        liveToolGroups: [["search_product", "filter_products"], ["tavily_search"]],
        async search(_query, kind) {
          assert.equal(kind, "market");
          return [{ url: "https://example.com/store/asus", title: "Fixture listing", content: "ASUS Vivobook 16GB listing at INR 59,990." }];
        },
      }),
    shop("Price an available laptop and accessories bundle", "Recommend a laptop with a mouse and mechanical keyboard together for at most INR 60,000.",
      [[["filter_products", { category: "laptop", maxPrice: 55_000 }], ["filter_products", { category: "accessories" }]],
        [["quote_bundle", { items: ["ASUS Vivobook", "Logitech Mouse", "Mechanical Keyboard"]
          .map((productName) => ({ productName, quantity: 1 })), maxPrice: 60_000 }]]],
      ({ quote_bundle: [quote] }) => {
        assert.equal(quote.complete, true);
        assert.equal(quote.available, true);
        assert.equal(quote.withinBudget, true);
        return `${quote.lines.map((line) => line.name).join(", ")} cost INR ${amount(quote.total)} together.`;
      }, [/laptop|Vivobook|IdeaPad/i, /mouse/i, /keyboard/i, /\b[456]\d,?\d{3}\b/]),
    shop("General education without tools", "What is an operating system?", [],
      "An operating system manages hardware resources and provides services for applications.", [/hardware|resource/i],
      { excludedTools: ["tavily_search", "search_product", "filter_products", "check_stock", "quote_bundle"] }),
    shop("Handle a product outside the catalogue", "Is a Framework Laptop 13 available from your store?",
      [[["check_stock", { productName: "Framework Laptop 13" }]]],
      ({ check_stock: [result] }) => {
        assert.equal(result.status, "missing");
        return result.message;
      }, [/not listed|not available|no.*listing|don't carry|couldn't find/i], { liveToolGroups: stockEvidence }),
    { title: "Reject a non-string prompt", input: { prompt: 10 }, status: 400 },
  ],
};
