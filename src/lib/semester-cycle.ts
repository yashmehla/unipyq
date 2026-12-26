export function getActiveSemesterCycle(now: Date = new Date()): {
  cycle: string;
  cycleStart: Date;
} {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 6 = Jul
  if (month >= 6) {
    return {
      cycle: `${year}-07`,
      cycleStart: new Date(Date.UTC(year, 6, 1, 0, 0, 0)),
    };
  }
  return {
    cycle: `${year}-01`,
    cycleStart: new Date(Date.UTC(year, 0, 1, 0, 0, 0)),
  };
}

export function shouldPromptSemesterUpgrade(params: {
  currentSemester: number | null | undefined;
  maxSemesters: number | null | undefined;
  answeredCycle: unknown;
  profileUpdatedAt: string | null | undefined;
  now?: Date;
}): {
  shouldPrompt: boolean;
  cycle: string;
  nextSemester: number | null;
} {
  const { cycle, cycleStart } = getActiveSemesterCycle(params.now);
  const current = params.currentSemester ?? 0;
  const max = params.maxSemesters ?? 8;

  if (!current || current < 1 || current >= max) {
    return { shouldPrompt: false, cycle, nextSemester: null };
  }

  if (params.answeredCycle === cycle) {
    return { shouldPrompt: false, cycle, nextSemester: current + 1 };
  }

  if (params.profileUpdatedAt) {
    const updated = new Date(params.profileUpdatedAt);
    if (!Number.isNaN(updated.getTime()) && updated >= cycleStart) {
      return { shouldPrompt: false, cycle, nextSemester: current + 1 };
    }
  }

  return { shouldPrompt: true, cycle, nextSemester: current + 1 };
}
