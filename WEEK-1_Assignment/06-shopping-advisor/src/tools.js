import { tool } from "langchain";
import { z } from "zod";
import {
  checkStock,
  filterProducts,
  searchProduct,
} from "./products.js";

function createLoggedTool({ name, description, schema, lookup }) {
  return tool(
    async (input) => {
      const serializedInput = JSON.stringify(input).replace(/[\r\n]/g, " ").slice(0, 200);
      console.info(`Shopping tool executed: ${name} input=${serializedInput}`);
      return JSON.stringify(lookup(input));
    },
    { name, description, schema },
  );
}

export function createShoppingTools() {
  return [
    createLoggedTool({
      name: "search_product",
      description:
        "Look up one exact product in the store catalogue. Use for internal store product details, including the fictional price, specifications, and stock.",
      schema: z.object({
        productName: z
          .string()
          .trim()
          .min(1)
          .describe("The store product name to look up."),
      }),
      lookup: ({ productName }) => searchProduct(productName),
    }),
    createLoggedTool({
      name: "filter_products",
      description:
        "Filter internal store products by category and optional inclusive maximum price and minimum RAM in GB. Returns stock for every match; an item with zero stock is not currently purchasable.",
      schema: z.object({
        category: z.string().trim().min(1).describe("Product category to filter."),
        maxPrice: z
          .number()
          .finite()
          .nonnegative()
          .optional()
          .describe("Optional inclusive maximum store price in INR."),
        minRamGB: z
          .number()
          .finite()
          .positive()
          .optional()
          .describe("Optional minimum RAM capacity in GB."),
      }),
      lookup: (input) => filterProducts(input),
    }),
    createLoggedTool({
      name: "check_stock",
      description:
        "Check current fictional store-catalogue stock for one exact product name. Use this for availability; external search cannot verify store stock.",
      schema: z.object({
        productName: z
          .string()
          .trim()
          .min(1)
          .describe("The exact store product name to check."),
      }),
      lookup: ({ productName }) => checkStock(productName),
    }),
  ];
}
