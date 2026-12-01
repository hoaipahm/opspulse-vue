import { describe, expect, it } from 'vitest';
import { CsvExporter } from '@/services/CsvExporter';

describe('CsvExporter', () => {
  const exporter = new CsvExporter();

  it('neutralizes spreadsheet formula injection prefixes including leading whitespace', () => {
    expect(exporter.neutralizeCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(exporter.neutralizeCell('=1+1')).toBe("'=1+1");
    expect(exporter.neutralizeCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(exporter.neutralizeCell('-2+3')).toBe("'-2+3");
    expect(exporter.neutralizeCell('@IMPORTXML')).toBe("'@IMPORTXML");
    expect(exporter.neutralizeCell('  =HYPERLINK("http://x")')).toBe(
      '"\'  =HYPERLINK(""http://x"")"',
    );
  });

  it('serializes UTF-8 BOM, Vietnamese headers, commas, quotes, and null values cleanly', () => {
    const csv = exporter.serialize(
      ['Mã', 'Mô tả'],
      [
        ['INC-01', 'Lỗi "Gateway", quá tải'],
        ['INC-02', null],
      ],
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Mã,Mô tả');
    expect(csv).toContain('INC-01,"Lỗi ""Gateway"", quá tải"');
    expect(csv).toContain('INC-02,');
  });
});
