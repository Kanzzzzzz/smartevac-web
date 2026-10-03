// CSV escaping for the Report downloads (src/lib/csv.ts).
import { describe, expect, it } from 'vitest'
import { BOM, csvCell, toCsv } from '../src/lib/csv.ts'

describe('csvCell', () => {
  it('leaves plain text and numbers alone', () => {
    expect(csvCell('Janiuay Plaza Dome')).toBe('Janiuay Plaza Dome')
    expect(csvCell(26)).toBe('26')
    expect(csvCell(-5)).toBe('-5')
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
    expect(csvCell(true)).toBe('yes')
  })

  it('quotes commas, quotes and line breaks, doubling inner quotes', () => {
    expect(csvCell('Locsin St, segment 2')).toBe('"Locsin St, segment 2"')
    expect(csvCell('the "old" road')).toBe('"the ""old"" road"')
    expect(csvCell('line one\nline two')).toBe('"line one\nline two"')
    expect(csvCell('a\r\nb')).toBe('"a\r\nb"')
  })

  it('neutralizes text a spreadsheet would run as a formula', () => {
    expect(csvCell('=HYPERLINK("http://x","click")')).toBe('"\'=HYPERLINK(""http://x"",""click"")"')
    expect(csvCell('+1+1')).toBe("'+1+1")
    expect(csvCell('-2+3')).toBe("'-2+3")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(csvCell('\tcmd')).toBe("'\tcmd")
    expect(csvCell('\r=1')).toBe('"\'\r=1"')
    // Only at the start: an equals sign later is just text.
    expect(csvCell('a=b')).toBe('a=b')
  })
})

describe('toCsv', () => {
  it('starts with a UTF-8 BOM and uses CRLF rows', () => {
    const csv = toCsv(['name', 'note'], [['Pototan, Iloilo', '=1+1'], ['Señora Ana', null]])
    expect(csv.startsWith(BOM)).toBe(true)
    expect(csv).toBe(`${BOM}name,note\r\n"Pototan, Iloilo",'=1+1\r\nSeñora Ana,\r\n`)
  })
})
