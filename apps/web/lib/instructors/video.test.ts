import { describe, expect, it } from "vitest";
import { introVideo } from "./video";

const src = (u: string | null) => introVideo(u)?.src ?? null;
describe("introduction video", () => {
  it("Vimeo, with sharing extras and unlisted keys", () => {
    expect(src("https://vimeo.com/1167280840?fl=pl&fe=sh")).toBe("https://player.vimeo.com/video/1167280840?dnt=1&playsinline=1");
    expect(src("https://vimeo.com/123456789/abcdef1234?share=copy")).toBe("https://player.vimeo.com/video/123456789?h=abcdef1234&dnt=1&playsinline=1");
    expect(src("https://player.vimeo.com/video/123456789?h=abcdef1234")).toContain("h=abcdef1234");
  });
  it("every kind of YouTube link", () => {
    for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s", "https://youtu.be/dQw4w9WgXcQ?si=x", "https://m.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/live/dQw4w9WgXcQ"])
      expect(src(u)).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1");
    expect(introVideo("https://www.youtube.com/shorts/dQw4w9WgXcQ")?.tall).toBe(true);
  });
  it("nothing else is ever embedded", () => {
    for (const u of [null, "", "abc", "http://youtu.be/dQw4w9WgXcQ", "https://example.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.io/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/@channel", "https://youtu.be/%22%3E%3Cscript", "https://vimeo.com/about", "javascript:alert(1)"])
      expect(src(u)).toBeNull();
  });
});
