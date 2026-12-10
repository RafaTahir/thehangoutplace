export const cabinets = [
  {
    id: "drive",
    title: "Night Drive",
    genre: "Endless racer",
    cover: "Midnight Expressway",
    accent: "#ff693d",
    icon: "wheel",
    desc: "Dodge traffic on a neon expressway. Collect cyan rings for 45 points as the road speeds up.",
    controls: "Use ← and →, or tap the left and right sides to change lanes.",
  },
  {
    id: "orbit",
    title: "Orbit Break",
    genre: "Target shooter",
    cover: "Orbital Sector",
    accent: "#5de2c5",
    icon: "cross",
    desc: "Track the orbiting drones and take your shot before the clock runs out.",
    controls:
      "Tap or click a drone. On keyboard, aim with the arrows and fire with Space.",
  },
  {
    id: "stack",
    title: "Stack Attack",
    genre: "Precision stacker",
    cover: "Violet Heights",
    accent: "#bb90fc",
    icon: "layers",
    desc: "Drop each moving floor onto the last. Perfect alignment keeps your tower growing.",
    controls: "Tap the playfield or press Space to drop a floor.",
  },
];
export const byId = Object.fromEntries(
  cabinets.map((cabinet) => [cabinet.id, cabinet]),
);
