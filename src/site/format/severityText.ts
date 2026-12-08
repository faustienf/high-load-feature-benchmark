const severityDigits = 1

const exactSeverityDigits = 2

export function severityText(severity: number) {
  return severity.toFixed(severityDigits)
}

export function exactSeverity(severity: number) {
  return severity.toFixed(exactSeverityDigits)
}
