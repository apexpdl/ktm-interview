import { OFFICER_OPTIONS, resolveOfficerOption } from "./src/avatar/avatarLoader.js";
import { createThreeScene } from "./src/avatar/threeScene.js";

export { OFFICER_OPTIONS };

export function createCharacterSystem({ mount, officer }) {
  return createThreeScene({
    mount,
    officer
  });
}

export function chooseOfficer(selectedId, rng) {
  return resolveOfficerOption(selectedId, rng);
}
