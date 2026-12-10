const art = {
  hero: "/art/night-drive-hero.webp",
  drive: "/art/drive.webp",
  orbit: "/art/orbit.webp",
  stack: "/art/stack.webp",
  pinball: "/art/pinball.webp",
  slalom: "/art/slalom.webp",
  gates: "/art/gates.webp",
};

export function mountArcadeArt(container, { kind = "hero" } = {}) {
  if (!Object.hasOwn(art, kind)) return () => {};
  const image = document.createElement("img");
  image.src = art[kind];
  image.alt = "";
  image.decoding = "async";
  if (kind === "hero") image.fetchPriority = "high";
  else image.loading = "lazy";
  Object.assign(image.style, {
    width: "100%",
    height: "100%",
    display: "block",
    objectFit: "cover",
    objectPosition: kind === "hero" ? "var(--arcade-hero-position, 65% 50%)" : "center",
    pointerEvents: "none",
  });
  container.append(image);
  return () => image.remove();
}
