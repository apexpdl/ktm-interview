export const OFFICER_OPTIONS = Object.freeze([
  {
    id: "auto",
    label: "Auto",
    type: "auto"
  },
  {
    id: "bald-vo",
    label: "Bald VO",
    skin: "#c89a75",
    hair: "#2b2a2a",
    tie: "#24395f",
    build: "broad",
    hairStyle: "bald",
    facialHair: "clean",
    glasses: false
  },
  {
    id: "bald-vo-2",
    label: "Bald VO 2",
    skin: "#d2ae8e",
    hair: "#66645f",
    tie: "#4d3120",
    build: "thin",
    hairStyle: "balding",
    facialHair: "clean",
    glasses: false
  },
  {
    id: "lady-vo",
    label: "Lady VO",
    skin: "#e6c7b0",
    hair: "#714c39",
    tie: "#4d2338",
    build: "full",
    hairStyle: "lady",
    facialHair: "clean",
    glasses: false
  },
  {
    id: "young-indian-vo",
    label: "Young Indian VO",
    skin: "#b77e58",
    hair: "#181514",
    tie: "#203651",
    build: "regular",
    hairStyle: "short",
    facialHair: "subtle",
    glasses: false
  },
  {
    id: "old-indian-vo",
    label: "Old Indian VO",
    skin: "#aa7454",
    hair: "#726d64",
    tie: "#3d2e20",
    build: "regular",
    hairStyle: "older",
    facialHair: "moustache",
    glasses: false
  },
  {
    id: "round-glasses-vo",
    label: "Round Glasses VO",
    skin: "#d2b092",
    hair: "#2d241d",
    tie: "#263d60",
    build: "slim",
    hairStyle: "messy",
    facialHair: "clean",
    glasses: true
  }
]);

export function resolveOfficerOption(selectedId, rng) {
  if (!selectedId || selectedId === "auto") {
    const selectable = OFFICER_OPTIONS.filter((option) => option.type !== "auto");
    return selectable[Math.floor(rng() * selectable.length)];
  }
  return OFFICER_OPTIONS.find((option) => option.id === selectedId) || OFFICER_OPTIONS[1];
}
