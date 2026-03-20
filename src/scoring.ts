export function computeGrade(score: number): 'A' | 'B' | 'C' | 'D' {
  if (score >= 90) return 'A';
  if (score >= 70) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

export function gradeColor(grade: 'A' | 'B' | 'C' | 'D'): string {
  switch (grade) {
    case 'A': return '#22c55e';
    case 'B': return '#84cc16';
    case 'C': return '#f59e0b';
    case 'D': return '#ef4444';
  }
}

export function gradeMessage(grade: 'A' | 'B' | 'C' | 'D'): string {
  switch (grade) {
    case 'A': return 'Excellent! Your site is in great shape.';
    case 'B': return 'Good, with room to improve.';
    case 'C': return 'Needs work. We found several issues to fix.';
    case 'D': return 'Poor. Significant issues detected — let\'s fix them.';
  }
}
