/** A picture picked by a teacher or the team, made small enough to load fast: square for portraits, whole for the gallery. */
export async function shrink(file: File, square = true): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("bad_file");
  const img = await createImageBitmap(file).catch(() => {
    throw new Error("bad_file");
  });
  const c = document.createElement("canvas");
  if (square) {
    const side = Math.min(img.width, img.height);
    c.width = c.height = Math.min(600, side);
    c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, c.width, c.height);
  } else {
    const k = Math.min(1, 1000 / Math.max(img.width, img.height));
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  }
  return c.toDataURL("image/jpeg", 0.8);
}
