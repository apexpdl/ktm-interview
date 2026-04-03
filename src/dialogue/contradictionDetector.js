function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

export function detectContradictions(memory, entities) {
  const contradictions = [];

  if (entities.university && memory.answers.university?.value) {
    const previous = normalizeText(memory.answers.university.value);
    const current = normalizeText(entities.university);
    if (previous && current && previous !== current) {
      contradictions.push({
        topic: "university",
        previous,
        current,
        severity: 0.6
      });
    }
  }

  if (entities.fundingSource && memory.answers.funding?.value) {
    const previous = normalizeText(memory.answers.funding.value);
    const current = normalizeText(entities.fundingSource);
    if (previous && current && previous !== current) {
      contradictions.push({
        topic: "funding",
        previous,
        current,
        severity: 0.45
      });
    }
  }

  if (entities.relativeStatus && memory.answers.relatives?.status) {
    const previous = normalizeText(memory.answers.relatives.status);
    const current = normalizeText(entities.relativeStatus);
    if (previous && current && previous !== current) {
      contradictions.push({
        topic: "relatives",
        previous,
        current,
        severity: 0.65
      });
    }
  }

  if (entities.sponsorIncome && memory.answers.sponsorIncome?.amount) {
    const previous = Number(memory.answers.sponsorIncome.amount);
    const current = Number(entities.sponsorIncome);
    const delta = Math.abs(previous - current) / Math.max(previous, 1);
    if (previous && current && delta > 0.3) {
      contradictions.push({
        topic: "sponsorIncome",
        previous,
        current,
        severity: 0.55
      });
    }
  }

  return contradictions;
}
