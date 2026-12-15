import type ExcelJS from "exceljs";

export const styleHeaderRow = (worksheet: ExcelJS.Worksheet) => {
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF37474F" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 22;
};

export const formatNumericColumns = (
  worksheet: ExcelJS.Worksheet,
  columns: number[],
  numFmt: string,
  rowRange?: { fromRow: number; toRow: number },
) => {
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    if (
      rowRange &&
      (rowNumber < rowRange.fromRow || rowNumber > rowRange.toRow)
    ) {
      return;
    }
    for (const col of columns) {
      const cell = row.getCell(col);
      if (typeof cell.value === "number") {
        cell.numFmt = numFmt;
      }
    }
  });
};

export const formatCurrencyColumns = (
  worksheet: ExcelJS.Worksheet,
  columns: number[],
  rowRange?: { fromRow: number; toRow: number },
) => {
  formatNumericColumns(worksheet, columns, '"Rp"#,##0', rowRange);
};

export const formatIntegerColumns = (
  worksheet: ExcelJS.Worksheet,
  columns: number[],
  rowRange?: { fromRow: number; toRow: number },
) => {
  formatNumericColumns(worksheet, columns, "#,##0", rowRange);
};

export const sumNumbers = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);
