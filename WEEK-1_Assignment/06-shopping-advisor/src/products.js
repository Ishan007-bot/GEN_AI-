export const products = Object.freeze([
  Object.freeze({
    id: 1,
    name: "Lenovo IdeaPad",
    category: "laptop",
    price: 45000,
    stock: 8,
    ram: "8GB",
  }),
  Object.freeze({
    id: 2,
    name: "ASUS Vivobook",
    category: "laptop",
    price: 55000,
    stock: 5,
    ram: "16GB",
  }),
  Object.freeze({
    id: 3,
    name: "MacBook Air",
    category: "laptop",
    price: 90000,
    stock: 3,
    ram: "16GB",
  }),
  Object.freeze({
    id: 4,
    name: "Dell Inspiron",
    category: "laptop",
    price: 60000,
    stock: 0,
    ram: "16GB",
  }),
  Object.freeze({
    id: 5,
    name: "Logitech Mouse",
    category: "accessories",
    price: 1500,
    stock: 20,
  }),
  Object.freeze({
    id: 6,
    name: "Mechanical Keyboard",
    category: "accessories",
    price: 3500,
    stock: 12,
  }),
]);

function normalizeText(value) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function validateProductList(catalog) {
  if (!Array.isArray(catalog)) {
    throw new TypeError("catalog must be an array.");
  }
}

function copyProduct(product) {
  return { ...product };
}

export function getRamCapacityGB(ram) {
  if (typeof ram !== "string") {
    return null;
  }

  const match = ram.trim().match(/^(\d+(?:\.\d+)?)\s*GB$/i);
  if (!match) {
    return null;
  }

  const capacity = Number(match[1]);
  return Number.isFinite(capacity) && capacity > 0 ? capacity : null;
}

export function searchProduct(productName, catalog = products) {
  if (typeof productName !== "string" || productName.trim() === "") {
    throw new TypeError("productName must be a non-empty string.");
  }
  validateProductList(catalog);

  const normalizedName = normalizeText(productName);
  const product = catalog.find(
    (entry) => normalizeText(entry.name) === normalizedName,
  );

  if (!product) {
    return {
      found: false,
      requestedName: productName.trim(),
      message: `No store product matches "${productName.trim()}".`,
    };
  }

  return { found: true, product: copyProduct(product), currency: "INR" };
}

export function filterProducts(
  { category, maxPrice, minRamGB } = {},
  catalog = products,
) {
  if (typeof category !== "string" || category.trim() === "") {
    throw new TypeError("category must be a non-empty string.");
  }
  if (
    maxPrice !== undefined &&
    (typeof maxPrice !== "number" ||
      !Number.isFinite(maxPrice) ||
      maxPrice < 0)
  ) {
    throw new TypeError("maxPrice must be a finite non-negative number.");
  }
  if (
    minRamGB !== undefined &&
    (typeof minRamGB !== "number" ||
      !Number.isFinite(minRamGB) ||
      minRamGB <= 0)
  ) {
    throw new TypeError("minRamGB must be a finite positive number.");
  }
  validateProductList(catalog);

  const normalizedCategory = normalizeCategory(category);
  const matchingProducts = catalog.filter((product) => {
    if (normalizeCategory(product.category) !== normalizedCategory) {
      return false;
    }
    if (maxPrice !== undefined && product.price > maxPrice) {
      return false;
    }
    if (minRamGB !== undefined) {
      const ramCapacity = getRamCapacityGB(product.ram);
      if (ramCapacity === null || ramCapacity < minRamGB) {
        return false;
      }
    }
    return true;
  });

  const result = {
    category: normalizedCategory,
    maxPrice,
    minRamGB,
    products: matchingProducts.map(copyProduct),
    currency: "INR",
  };
  const availableCategories = [
    ...new Set(catalog.map((product) => normalizeCategory(product.category))),
  ];
  if (!availableCategories.includes(normalizedCategory)) {
    // Lets the agent retry with a real category instead of concluding that
    // the store has no such products.
    result.unknownCategory = true;
    result.availableCategories = availableCategories;
  }
  return result;
}

// Maps singular/plural forms and common synonyms onto the catalogue's
// category names, so "Laptops" or "notebook" still match "laptop".
const CATEGORY_ALIASES = Object.freeze({
  laptop: "laptop",
  laptops: "laptop",
  notebook: "laptop",
  notebooks: "laptop",
  accessory: "accessories",
  accessories: "accessories",
  "laptop accessories": "accessories",
  "computer accessories": "accessories",
  peripherals: "accessories",
});

export function normalizeCategory(category) {
  const normalized = normalizeText(category);
  return CATEGORY_ALIASES[normalized] ?? normalized;
}

export function checkStock(productName, catalog = products) {
  const lookup = searchProduct(productName, catalog);
  if (!lookup.found) {
    return lookup;
  }

  const { product } = lookup;
  return {
    found: true,
    productName: product.name,
    stock: product.stock,
    available: product.stock > 0,
  };
}

// Bonus: deterministic combined price and budget check for selected products.
export function calculateCombinedPrice({ productNames, budget } = {}, catalog = products) {
  if (
    !Array.isArray(productNames) ||
    productNames.length === 0 ||
    productNames.some((name) => typeof name !== "string" || name.trim() === "")
  ) {
    throw new TypeError("productNames must be a non-empty array of product names.");
  }
  if (
    budget !== undefined &&
    (typeof budget !== "number" || !Number.isFinite(budget) || budget < 0)
  ) {
    throw new TypeError("budget must be a finite non-negative number.");
  }

  const items = [];
  const notFound = [];
  for (const name of productNames) {
    const lookup = searchProduct(name, catalog);
    if (lookup.found) {
      const { name: productName, price, stock } = lookup.product;
      items.push({ name: productName, price, stock, available: stock > 0 });
    } else {
      notFound.push(name.trim());
    }
  }

  const total = items.reduce((sum, item) => sum + item.price, 0);
  const result = {
    items,
    notFound,
    total,
    allAvailable: items.length > 0 && items.every((item) => item.available),
    currency: "INR",
  };
  if (budget !== undefined) {
    result.budget = budget;
    result.withinBudget = total <= budget;
    result.remainingBudget = Math.max(0, budget - total);
    result.overBudgetBy = Math.max(0, total - budget);
  }
  return result;
}
