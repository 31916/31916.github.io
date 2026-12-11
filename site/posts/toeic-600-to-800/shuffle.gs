/** @OnlyCurrentDoc */

function shuffleAllWordPairs() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName('TOEIC')
    || spreadsheet.getSheetByName('TOIEC'); // 以前のコピーにも対応
  if (!sheet) {
    throw new Error('元データの「TOEIC」タブが見つかりません。配布用シートをコピーして使ってください。');
  }
  const lastRow = sheet.getLastRow();
  if (lastRow === 0) return;
  const rowHeight = 32; // 元の単語表の行高（px）

  // ペアの入る列セット（B–C, E–F, H–I, K–L, N–O, Q–R）
  const pairCols = [2, 5, 8, 11, 14, 17];
  const pageSize = 36; // 1ブロック = 36行

  // ---- 1. 全データを収集 ----
  let allPairs = [];
  let allStyles = [];

  pairCols.forEach(col => {
    const range = sheet.getRange(1, col, lastRow, 2);
    allPairs = allPairs.concat(range.getValues());
    allStyles = allStyles.concat(range.getTextStyles());
  });

  // ---- 2. 空白を除いてシャッフル ----
  let filledPairs = [], filledStyles = [];
  let emptyPairs = [], emptyStyles = [];

  allPairs.forEach((pair, i) => {
    const isEmpty = !pair[0] && !pair[1];
    if (isEmpty) {
      emptyPairs.push(pair);
      emptyStyles.push(allStyles[i]);
    } else {
      filledPairs.push(pair);
      filledStyles.push(allStyles[i]);
    }
  });

  // シャッフル関数
  function shuffle(array, styles) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
      [styles[i], styles[j]] = [styles[j], styles[i]];
    }
  }
  shuffle(filledPairs, filledStyles);

  // シャッフル後に空白を最後に追加
  const shuffledPairs = filledPairs.concat(emptyPairs);
  const shuffledStyles = filledStyles.concat(emptyStyles);

  // ---- 3. 再配置 ----
  let index = 0;
  for (let block = 0; block < Math.ceil(shuffledPairs.length / pageSize); block++) {
    const colIndex = block % pairCols.length;
    const col = pairCols[colIndex];
    const rowStart = Math.floor(block / pairCols.length) * pageSize + 1;

    const chunkPairs = shuffledPairs.slice(index, index + pageSize);
    const chunkStyles = shuffledStyles.slice(index, index + pageSize);
    index += pageSize;

    const range = sheet.getRange(rowStart, col, pageSize, 2);

    // 空白埋め調整（不足分は空白にする）
    let values = Array(pageSize).fill(["", ""]);
    let styles = Array(pageSize).fill([SpreadsheetApp.newTextStyle().build(), SpreadsheetApp.newTextStyle().build()]);
    for (let i = 0; i < chunkPairs.length; i++) {
      values[i] = chunkPairs[i];
      styles[i] = chunkStyles[i];
    }

    range.setValues(values);
    range.setTextStyles(styles);
    range.setWrap(true);
  }

  sheet.setRowHeightsForced(1, sheet.getLastRow(), rowHeight);
  SpreadsheetApp.flush();
}
