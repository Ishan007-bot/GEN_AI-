import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateCombinedPrice,
  checkStock,
  filterProducts,
  getRamCapacityGB,
  products,
  searchProduct,
} from "../src/products.js";

test("product lookup is case- and whitespace-normalized", () => {
  assert.deepEqual(searchProduct("  asus   VIVObook "), {
    found: true,
    product: {
      id: 2,
      name: "ASUS Vivobook",
      category: "laptop",
      price: 55000,
      stock: 5,
      ram: "16GB",
    },
    currency: "INR",
  });
});

test("unknown products are distinct from out-of-stock products", () => {
  assert.equal(searchProduct("unknown laptop").found, false);
  assert.deepEqual(checkStock("Dell Inspiron"), {
    found: true,
    productName: "Dell Inspiron",
    stock: 0,
    available: false,
  });
  assert.equal(checkStock("not in catalogue").found, false);
});

test("maximum price is inclusive and filter results include stock", () => {
  const result = filterProducts({ category: " LAPTOP ", maxPrice: 60000 });

  assert.deepEqual(
    result.products.map(({ name, price, stock }) => ({ name, price, stock })),
    [
      { name: "Lenovo IdeaPad", price: 45000, stock: 8 },
      { name: "ASUS Vivobook", price: 55000, stock: 5 },
      { name: "Dell Inspiron", price: 60000, stock: 0 },
    ],
  );
});

test("RAM filter excludes products without a RAM field and respects capacity", () => {
  const result = filterProducts({
    category: "laptop",
    maxPrice: 60000,
    minRamGB: 16,
  });

  assert.deepEqual(
    result.products.map((product) => product.name),
    ["ASUS Vivobook", "Dell Inspiron"],
  );
  assert.equal(getRamCapacityGB("16GB"), 16);
  assert.equal(getRamCapacityGB("unknown"), null);
  assert.equal(
    filterProducts({ category: "accessories", minRamGB: 1 }).products.length,
    0,
  );
});

test("invalid filters are rejected and catalog data is not mutated", () => {
  assert.throws(() => filterProducts({ category: "" }), /non-empty string/);
  assert.throws(
    () => filterProducts({ category: "laptop", maxPrice: Infinity }),
    /maxPrice/,
  );
  assert.throws(
    () => filterProducts({ category: "laptop", minRamGB: 0 }),
    /minRamGB/,
  );
  assert.equal(products.length, 6);
  assert.equal(products[3].stock, 0);
});

test("category filter accepts plural forms and synonyms, and flags unknown categories", () => {
  const names = (result) => result.products.map((product) => product.name);
  assert.deepEqual(names(filterProducts({ category: "Laptops", maxPrice: 60000 })), [
    "Lenovo IdeaPad",
    "ASUS Vivobook",
    "Dell Inspiron",
  ]);
  assert.deepEqual(names(filterProducts({ category: "notebook", minRamGB: 16, maxPrice: 60000 })), [
    "ASUS Vivobook",
    "Dell Inspiron",
  ]);
  assert.equal(filterProducts({ category: "accessory" }).products.length, 2);
  assert.equal(filterProducts({ category: "laptops" }).unknownCategory, undefined);

  const unknown = filterProducts({ category: "Electronics" });
  assert.deepEqual(unknown.products, []);
  assert.equal(unknown.unknownCategory, true);
  assert.deepEqual(unknown.availableCategories, ["laptop", "accessories"]);
});

test("bonus: combined price is calculated in JavaScript with an inclusive budget", () => {
  const bundle = calculateCombinedPrice({
    productNames: ["ASUS Vivobook", "logitech mouse", "Mechanical Keyboard"],
    budget: 60000,
  });
  assert.equal(bundle.total, 60000);
  assert.equal(bundle.withinBudget, true);
  assert.equal(bundle.overBudgetBy, 0);
  assert.equal(bundle.allAvailable, true);
  assert.deepEqual(bundle.notFound, []);

  const over = calculateCombinedPrice({
    productNames: ["Dell Inspiron", "Logitech Mouse", "Gaming Chair"],
    budget: 60000,
  });
  assert.equal(over.total, 61500);
  assert.equal(over.withinBudget, false);
  assert.equal(over.overBudgetBy, 1500);
  assert.equal(over.allAvailable, false);
  assert.deepEqual(over.notFound, ["Gaming Chair"]);

  assert.equal(calculateCombinedPrice({ productNames: ["MacBook Air"] }).withinBudget, undefined);
  assert.throws(() => calculateCombinedPrice({ productNames: [] }), /non-empty array/);
  assert.throws(
    () => calculateCombinedPrice({ productNames: ["MacBook Air"], budget: -1 }),
    /non-negative/,
  );
});
