export const cabinets = [
  {
    id: "drive",
    title: "Night Drive",
    genre: "Neon sprint",
    cover: "Midnight Expressway",
    accent: "#ff693d",
    icon: "wheel",
    desc: "Dodge roadblocks on the expressway. Thread the gaps and collect cyan rings for 45 points as the road speeds up.",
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
      "Tap a drone to shoot. On keyboard, aim with the arrows and hold Space to fire.",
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
  {
    id: "pinball", title: "Rooftop Pinball", genre: "Pinball",
    cover: "Midnight Rooftop", accent: "#ff8a93", icon: "pinball",
    desc: "Keep the silver ball in play above the city. Every bumper scores 25. Light all three for a 100-point bonus.",
    controls: "Tap either half or press ← and → for the flippers. Space flips both.",
  },
  {
    id: "slalom", title: "Alpine Slalom", genre: "Downhill skiing",
    cover: "Alpine Run", accent: "#8de2ff", icon: "mountain",
    desc: "Carve through sixteen gates. Take the center line and string clean passes together to build your score.",
    controls: "Hold ← and → or A and D to carve. On touch, tap or drag to steer.",
  },
  {
    id: "gates", title: "Pulse Gates", genre: "Rhythm flight",
    cover: "Photon Tunnel", accent: "#ffd18b", icon: "pulse",
    desc: "Send a pulse as the cyan ring meets the amber target. A perfect pulse earns 100 points.",
    controls: "Tap the playfield or press Space when the two rings line up.",
  },
];
export const byId = Object.fromEntries(
  cabinets.map((cabinet) => [cabinet.id, cabinet]),
);
