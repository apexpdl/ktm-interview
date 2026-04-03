import { resolveOfficerOption } from "../avatar/avatarLoader.js";

const EMBASSY_PROFILES = Object.freeze({
  Nepal: {
    id: "Nepal",
    fundingWeight: 1.35,
    relativesWeight: 1.2,
    universityWeight: 0.95,
    paceModifier: 0.96,
    interruptionBias: 0.06
  },
  India: {
    id: "India",
    fundingWeight: 1.05,
    relativesWeight: 0.9,
    universityWeight: 1.35,
    paceModifier: 0.88,
    interruptionBias: 0.08
  },
  Nigeria: {
    id: "Nigeria",
    fundingWeight: 1.25,
    relativesWeight: 1.1,
    universityWeight: 0.9,
    paceModifier: 0.92,
    interruptionBias: 0.1
  },
  Vietnam: {
    id: "Vietnam",
    fundingWeight: 1.4,
    relativesWeight: 0.85,
    universityWeight: 0.95,
    paceModifier: 0.94,
    interruptionBias: 0.05
  },
  Philippines: {
    id: "Philippines",
    fundingWeight: 1.05,
    relativesWeight: 1.35,
    universityWeight: 0.92,
    paceModifier: 0.95,
    interruptionBias: 0.06
  },
  OtherGeneric: {
    id: "OtherGeneric",
    fundingWeight: 1,
    relativesWeight: 1,
    universityWeight: 1,
    paceModifier: 1,
    interruptionBias: 0.04
  }
});

function toNumber(byte) {
  return byte / 255;
}

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function sampleRange(min, max, value) {
  return min + (max - min) * value;
}

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickProfile(randomValue) {
  if (randomValue < 0.22) {
    return EMBASSY_PROFILES.Nepal;
  }
  if (randomValue < 0.42) {
    return EMBASSY_PROFILES.India;
  }
  if (randomValue < 0.58) {
    return EMBASSY_PROFILES.Nigeria;
  }
  if (randomValue < 0.72) {
    return EMBASSY_PROFILES.Vietnam;
  }
  if (randomValue < 0.86) {
    return EMBASSY_PROFILES.Philippines;
  }
  return EMBASSY_PROFILES.OtherGeneric;
}

export function seedSession({ intake, officerId, model }) {
  const bytes = new Uint32Array(6);
  globalThis.crypto.getRandomValues(bytes);

  const rng = createRng(bytes[0]);
  const profile = pickProfile(rng());
  const officer = resolveOfficerOption(officerId, rng);
  const questionDistribution = model.distributions.questionCount;
  const targetQuestionCount = Math.max(
    3,
    Math.min(
      10,
      Math.round(sampleRange(questionDistribution.min, questionDistribution.p90, rng()))
    )
  );

  const seed = {
    rawSeed: Array.from(bytes),
    officerId,
    officer,
    embassyProfile: profile,
    tokenNumber: String(100 + Math.floor(rng() * 900)),
    windowNumber: String(1 + Math.floor(rng() * 8)),
    OfficerStrictnessIndex: clamp(sampleRange(0.4, 0.75, rng())),
    InterruptProbability: clamp(
      model.interactionProbabilities.interruptionProbability * 0.42 +
        profile.interruptionBias * 0.4 +
        sampleRange(-0.03, 0.04, rng()),
      0.05,
      0.22
    ),
    TypingPauseProbability: clamp(
      model.interactionProbabilities.silentTypingBeforeDecisionProbability +
        sampleRange(-0.08, 0.08, rng())
    ),
    FollowUpDepth: clamp(sampleRange(0.35, 0.88, rng())),
    ApprovalThresholdVariance: clamp(sampleRange(0.08, 0.24, rng())),
    SilenceTolerance: clamp(sampleRange(0.18, 0.74, rng())),
    TopicRevisitChance: clamp(
      model.interactionProbabilities.revisitEarlierAnswerProbability +
        sampleRange(0.02, 0.18, rng())
    ),
    PacingSpeedModifier: profile.paceModifier * sampleRange(0.9, 1.05, rng()),
    targetQuestionCount,
    targetDurationMs: Math.round(sampleRange(90000, 210000, rng())),
    intakeSnapshot: {
      hasUniversity: Boolean(intake.university),
      hasFunding: Boolean(intake.coa),
      hasRelatives: Boolean(intake.relativesInUs)
    },
    rng
  };

  console.log("[SESSION]", {
    embassyProfile: seed.embassyProfile.id,
    officer: seed.officer.label,
    tokenNumber: seed.tokenNumber,
    windowNumber: seed.windowNumber,
    OfficerStrictnessIndex: seed.OfficerStrictnessIndex,
    InterruptProbability: seed.InterruptProbability,
    targetQuestionCount: seed.targetQuestionCount
  });

  return seed;
}

export { EMBASSY_PROFILES };
