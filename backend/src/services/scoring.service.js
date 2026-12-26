function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

export function scorePair(a, b) {
  let score = 0;
  const reasons = [];

  if (a.category && b.category && a.category === b.category) {
    score += 30;
    reasons.push('Same category');
  }

  if (a.locationId && b.locationId && a.locationId === b.locationId) {
    score += 20;
    reasons.push('Same location');
  }

  if (a.eventDate && b.eventDate) {
    const diffDays = Math.abs(
      (new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()) /
        (1000 * 60 * 60 * 24)
    );
    if (diffDays <= 3) {
      score += 20;
      reasons.push(`Dates ${Math.round(diffDays)} days apart`);
    } else if (diffDays <= 10) {
      score += 10;
      reasons.push(`Dates ${Math.round(diffDays)} days apart`);
    }
  }

  const tokensA = tokenize(`${a.itemName} ${a.description}`);
  const tokensB = tokenize(`${b.itemName} ${b.description}`);
  if (tokensA.size > 0 && tokensB.size > 0) {
    let overlap = 0;
    for (const t of tokensA) {
      if (tokensB.has(t)) overlap += 1;
    }
    const ratio = overlap / Math.max(tokensA.size, tokensB.size);
    const kwScore = Math.round(ratio * 30);
    if (kwScore > 0) {
      score += kwScore;
      reasons.push('Matching keywords');
    }
  }

  return { score, reasons, match: score >= 50 };
}
