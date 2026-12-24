/** Render the catalogue as plain text so readers that skip JavaScript still get every game. */
import { GENRES, PLATFORMS } from '../assets/model.js';

export const LIST_MARKER = '<!-- game-list -->';

const HEADER = 'Canon Vault game list. One game per line: title (year) | genre | platforms | main story hours | description.';
const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const escapeHtml = (text) => text.replace(/[&<>]/g, (character) => HTML_ENTITIES[character]);

function describe({ title, metadata, genre, platforms, time, note }) {
  const year = metadata?.year ? ` (${metadata.year})` : '';
  const systems = platforms?.map((id) => PLATFORMS[id]).join(', ') ?? 'platforms unknown';
  const hours = time ? `${time.estimated ? 'about ' : ''}${Math.round(time.seconds / 3600)} h` : 'length unknown';
  return [`${title}${year}`, GENRES[genre], systems, hours, note].join(' | ');
}

export function renderText({ games }) {
  return `${HEADER}\n\n${games.map(describe).join('\n')}\n`;
}

export function embedList(html, text) {
  if (!html.includes(LIST_MARKER)) throw new Error(`index.html is missing ${LIST_MARKER}`);
  const block = `<div class="shell"><details class="text-list"><summary>Full game list as text</summary>
<p><a href="./games.txt">Open as a plain text file</a></p>
<pre>${escapeHtml(text)}</pre></details></div>`;
  return html.replace(LIST_MARKER, () => block);
}
