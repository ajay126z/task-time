import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
it("retains current grid defaults and normalizes saved configuration", () => {
  expect(configuration(null)).toMatchObject({ gridInterval: 10, gridLightVisibility: 34, gridDarkVisibility: 40 });
  for (const gridInterval of [10, 15, 30, 60]) expect(configuration({ gridInterval }).gridInterval).toBe(gridInterval);
  expect(configuration({ gridInterval: 0, gridLightVisibility: -2, gridDarkVisibility: 105 })).toMatchObject({ gridInterval: 10, gridLightVisibility: 0, gridDarkVisibility: 100 });
  expect(configuration({ gridLightVisibility: NaN, gridDarkVisibility: "hidden" })).toMatchObject({ gridLightVisibility: 34, gridDarkVisibility: 40 });
  const settings = configuration({ gridInterval: 15, gridLightVisibility: 0, gridDarkVisibility: 80 });
  expect(configuration(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
});
