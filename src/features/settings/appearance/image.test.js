import { seedFromFile, seedFromPixels } from "./image";

test("image selection uses visible pixels and keeps grey images neutral", () => {
  expect(seedFromPixels([255, 0, 0, 0, 0, 153, 255, 255])).toEqual("#0099ff");
  expect(seedFromPixels([85, 85, 85, 255])).toEqual("#555555");
  expect(() => seedFromPixels([1, 2, 3, 0])).toThrow("visible colors");
});

test("reject unsupported and oversized files before decoding", async () => {
  await expect(seedFromFile({ type: "image/svg+xml", size: 50 })).rejects.toThrow("PNG");
  await expect(seedFromFile({ type: "image/jpeg", size: 10485761 })).rejects.toThrow("10 MB");
});
