const FORMULA_PREFIX_PATTERN = /^[\s]*[=+\-@\t\r]/;

/**
 * OOP CSV serializer with UTF-8 BOM and spreadsheet formula-injection neutralization.
 */
export class CsvExporter {
  private readonly delimiter: string;

  constructor(delimiter = ',') {
    this.delimiter = delimiter;
  }

  public neutralizeCell(value: string | number | boolean | null | undefined): string {
    if (value === null || value === undefined) {
      return '';
    }
    const raw = String(value);
    const safeValue = FORMULA_PREFIX_PATTERN.test(raw) ? `'${raw}` : raw;
    const escaped = safeValue.replace(/"/g, '""');
    const needsQuotes =
      escaped.includes(this.delimiter) ||
      escaped.includes('"') ||
      escaped.includes('\n') ||
      escaped.includes('\r');
    return needsQuotes ? `"${escaped}"` : escaped;
  }

  public serialize(
    headers: readonly string[],
    rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
  ): string {
    const headerLine = headers.map((header) => this.neutralizeCell(header)).join(this.delimiter);
    const bodyLines = rows.map((row) =>
      row.map((cell) => this.neutralizeCell(cell)).join(this.delimiter),
    );
    return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
  }
}
