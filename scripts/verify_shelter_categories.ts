import assert from "node:assert/strict";
import products from "../src/data/custom_products.json";
import { matchProductCategory } from "../src/utils/categoryMatching";

const shelters = [
  ...products.filter((product) => matchProductCategory(product, "bomb-shelters")),
  { name: "Modular Residence Bunker", category: "Modular Homes" },
  { name: "Modular Home", slug: "bombshelter-plan-01", category: "Modular Homes" },
  { name: "Prairie Modern", category: "Bomb Shelters" },
];

assert.ok(shelters.length > 3, "Include real shelter products in the regression check");
for (const shelter of shelters) {
  for (const category of ["modular-homes", "Modular Homes", "modular-homes-1"]) {
    assert.equal(matchProductCategory(shelter, category), false, `${shelter.name} leaked into ${category}`);
  }
  assert.equal(matchProductCategory(shelter, "Bomb Shelters"), true);
  assert.equal(matchProductCategory(shelter, "All"), true);
}

assert.equal(matchProductCategory({ name: "Modern Craftsman", category: "Modular Homes" }, "modular-homes"), true);
assert.equal(matchProductCategory({ name: "Amish Built Modular Cabin" }, "modular-homes"), true);
assert.equal(matchProductCategory({ name: "Modern Craftsman", category: "Modular Homes" }, "bomb-shelters"), false);
console.log(`Verified ${shelters.length} shelter cases remain in Bomb Shelters and stay out of Modular Homes; residential controls passed.`);
