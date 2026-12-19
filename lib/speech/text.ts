export const assets = '/speech/v1';
export const maxText = 75_000;
export const maxWave = 6_000;
export const maxSummary = 3_000;
export const maxPages = 30;

export const sample =
  'The Eastside Library will reopen on Saturday after six weeks of repairs. The new entrance faces the park. On opening day, a free reading club for children starts at ten in the morning. The library will offer longer evening hours on Tuesdays and Thursdays.';

export function validateText(text: string) {
  if (text.length > maxText) return 'Choose a shorter section of up to 75,000 characters.';
  if (/[\p{Cc}]/u.test(text.replace(/[\n\r\t]/g, '')))
    return 'Remove control characters or choose a plain text file.';
  if (!/[\p{L}\p{N}]/u.test(text)) return 'Enter some words or numbers to read.';
}

// Long utterances stall on some platforms. Prefer sentence and word boundaries
// and never split a surrogate pair, even with an unbroken string.
export function passages(text: string): string[] {
  const parts: string[] = [];
  for (let rest = text.trim(); rest; ) {
    const start = rest.slice(0, 200);
    let end = start.length;
    const sentence = /[.!?。！？](?:["”’)]?)(?=\s|$)|\n/u.exec(start);
    if (sentence) end = sentence.index + sentence[0].length;
    else if (rest.length > end) {
      const space = start.lastIndexOf(' ');
      if (space > 0) end = space;
      else if (start.charCodeAt(end - 1) >= 0xd800 && start.charCodeAt(end - 1) <= 0xdbff) end--;
    }
    parts.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trimStart();
  }
  return parts;
}

export function englishScript(text: string) {
  if (text.length > maxWave) throw Error('Choose up to 6,000 characters for WAV audio.');
  const clean = text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, ' - ');
  if (/[^\x20-\x7e\r\n\t]/u.test(clean) || !/[a-z0-9]/i.test(clean)) {
    throw Error(
      'The WAV voices read English. Remove special symbols or use an installed voice for other languages.',
    );
  }
  if (/\S{201}/.test(clean)) throw Error('Break up words longer than 200 characters for WAV audio.');
  return clean;
}

export function pageRange(from: string, to: string, count: number) {
  const first = Number(from);
  const last = Number(to);
  if (![from, to].every((s) => /^\d+$/.test(s)) || first < 1 || last < first || last > count) {
    throw Error('Choose a start and end page in order from 1 to ' + count + '.');
  }
  if (last - first + 1 > maxPages) throw Error('Select at most 30 pages at a time.');
  return { first, last };
}
