interface Product {
  id: number;
  name: string;
  category: "laptop" | "accessories";
  price: number;
  stock: number;
  ram?: string;
}

const products: readonly Product[] = [
  { id: 1, name: "Lenovo IdeaPad", category: "laptop", price: 45_000, stock: 8, ram: "8GB" },
  { id: 2, name: "ASUS Vivobook", category: "laptop", price: 55_000, stock: 5, ram: "16GB" },
  { id: 3, name: "MacBook Air", category: "laptop", price: 90_000, stock: 3, ram: "16GB" },
  { id: 4, name: "Dell Inspiron", category: "laptop", price: 60_000, stock: 0, ram: "16GB" },
  { id: 5, name: "Logitech Mouse", category: "accessories", price: 1_500, stock: 20 },
  { id: 6, name: "Mechanical Keyboard", category: "accessories", price: 3_500, stock: 12 },
];

const currency = "INR";
const normalize = (name: string) => name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");

export function findProduct(productName: string) {
  const query = normalize(productName);
  const exact = products.find((product) => normalize(product.name) === query);
  if (exact) return { status: "found" as const, currency, product: exact };

  const matches = query.length >= 3 ? products.filter((product) => normalize(product.name).includes(query)) : [];
  if (matches.length === 1) return { status: "found" as const, currency, product: matches[0] };
  if (matches.length > 1) return { status: "ambiguous" as const, candidates: matches.map(({ name }) => name) };
  return { status: "missing" as const, message: "This product is not listed in the store catalogue." };
}

export function checkStock(productName: string) {
  const result = findProduct(productName);
  if (result.status !== "found") return result;
  const { name, stock } = result.product;
  return { status: "found" as const, name, available: stock > 0, stock };
}

export interface Filters {
  category: string;
  maxPrice?: number;
  minRamGB?: number;
}

export function filterProducts({ category, maxPrice, minRamGB }: Filters) {
  const normalized = normalize(category);
  const categories: Record<string, Product["category"]> = {
    laptop: "laptop", laptops: "laptop", accessories: "accessories", accessory: "accessories",
  };
  const target = Object.hasOwn(categories, normalized) ? categories[normalized] : undefined;
  const matches = products.filter((product) => (
    product.category === target
    && (maxPrice === undefined || product.price <= maxPrice)
    && (minRamGB === undefined || (product.ram !== undefined && Number.parseInt(product.ram, 10) >= minRamGB))
  )).sort((left, right) => left.price - right.price);
  return { currency, knownCategory: target !== undefined, products: matches };
}

interface Selection {
  productName: string;
  quantity: number;
}

export function quoteBundle(items: Selection[], maxPrice?: number) {
  const counts = new Map<number, { product: Product; quantity: number }>();
  const unresolved: string[] = [];
  for (const item of items) {
    const result = findProduct(item.productName);
    if (result.status !== "found") {
      unresolved.push(item.productName);
      continue;
    }
    const { product } = result;
    counts.set(product.id, { product, quantity: (counts.get(product.id)?.quantity ?? 0) + item.quantity });
  }
  const lines = [...counts.values()].map(({ product, quantity }) => ({
    name: product.name, quantity, stock: product.stock, available: product.stock >= quantity,
    price: product.price, subtotal: product.price * quantity,
  }));
  if (unresolved.length) return { currency, complete: false, unresolved, lines };

  const total = lines.reduce((sum, line) => sum + line.subtotal, 0);
  return {
    currency, complete: true, lines, total, maxPrice,
    available: lines.every((line) => line.available),
    withinBudget: maxPrice === undefined ? undefined : total <= maxPrice,
  };
}
