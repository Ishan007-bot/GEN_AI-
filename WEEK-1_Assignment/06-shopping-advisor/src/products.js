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

  const normalizedCategory = normalizeText(category);
  const matchingProducts = catalog.filter((product) => {
    if (normalizeText(product.category) !== normalizedCategory) {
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

  return {
    category: normalizedCategory,
    maxPrice,
    minRamGB,
    products: matchingProducts.map(copyProduct),
    currency: "INR",
  };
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
