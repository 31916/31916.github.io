import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../site/posts/toeic-600-to-800/shuffle.gs', import.meta.url), 'utf8');

function runShuffle(tabName) {
  const rows = [['word one', '意味1'], ['word two', '意味2']];
  const styles = rows.map(([word, meaning]) => [word, meaning].map((value) => ({ value })));
  const output = new Map();
  const heights = [];
  const requestedNames = [];
  const sheet = {
    getLastRow: () => 2,
    getRange(row, column) {
      return {
        getValues: () => column === 2 ? rows : [['', ''], ['', '']],
        getTextStyles: () => column === 2 ? styles : [[{}, {}], [{}, {}]],
        setValues(values) { output.set(`${row}:${column}`, { values }); },
        setTextStyles(textStyles) { output.get(`${row}:${column}`).styles = textStyles; },
        setWrap: () => {},
      };
    },
    setRowHeightsForced: (...args) => heights.push(args),
  };
  runInNewContext(`${source}\nshuffleAllWordPairs();`, {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName(name) {
          requestedNames.push(name);
          return name === tabName ? sheet : null;
        },
      }),
      newTextStyle: () => ({ build: () => ({}) }),
      flush: () => {},
    },
  });
  const filled = [...output.values()].flatMap(({ values, styles: writtenStyles }) =>
    values.map((pair, i) => ({ pair: [...pair], style: [...writtenStyles[i]] }))
      .filter(({ pair }) => pair.some(Boolean)));
  assert.deepEqual(filled.map(({ pair }) => pair).sort(), rows);
  for (const { pair, style } of filled) assert.deepEqual(style.map(({ value }) => value), pair);
  assert.deepEqual(heights, [[1, 2, 32]]);
  return requestedNames;
}

test('the corrected TOEIC tab is preferred and pairs, text styles, and 32px rows are preserved', () => {
  assert.deepEqual(runShuffle('TOEIC'), ['TOEIC']);
});

test('previously distributed TOIEC copies remain usable', () => {
  assert.deepEqual(runShuffle('TOIEC'), ['TOEIC', 'TOIEC']);
});

test('a missing source tab reports the corrected name', () => {
  assert.throws(() => runShuffle('missing'), /元データの「TOEIC」タブが見つかりません/);
});
