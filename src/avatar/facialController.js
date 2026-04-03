export function facialState(mode) {
  const table = {
    idle: { browLeft: 0, browRight: 0, mouth: "neutral", eyes: "open" },
    stare: { browLeft: 1, browRight: -1, mouth: "flat", eyes: "open" },
    speaking: { browLeft: 1, browRight: -1, mouth: "open", eyes: "open" },
    typing: { browLeft: 1, browRight: 0, mouth: "flat", eyes: "half" },
    skeptical: { browLeft: 5, browRight: -1, mouth: "tilt", eyes: "narrow" },
    lean: { browLeft: 2, browRight: 0, mouth: "flat", eyes: "half" },
    smirk: { browLeft: 1, browRight: -2, mouth: "smirk", eyes: "open" },
    decision: { browLeft: 2, browRight: -1, mouth: "flat", eyes: "open" }
  };

  return table[mode] || table.idle;
}
