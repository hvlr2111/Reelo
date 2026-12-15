import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cld } from "./cloudinary";

describe("Cloudinary delivery URLs", () => {
  it("replaces existing transforms with responsive automatic delivery", () => {
    assert.equal(
      cld(
        "https://res.cloudinary.com/reelo/image/upload/w_600,f_auto,q_auto/v123/reelo/avatars/creator.jpg",
        { width: 96 },
      ),
      "https://res.cloudinary.com/reelo/image/upload/f_auto,q_auto,w_96/v123/reelo/avatars/creator.jpg",
    );
  });

  it("leaves non-Cloudinary media URLs unchanged", () => {
    assert.equal(
      cld("https://images.example.com/photo.jpg", { width: 600 }),
      "https://images.example.com/photo.jpg",
    );
  });
});
