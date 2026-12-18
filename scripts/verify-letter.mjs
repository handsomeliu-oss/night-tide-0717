import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const appSource = readFileSync(resolve(root, 'app.js'), 'utf8');
const sourceText = readFileSync(resolve(root, 'docs/letter-source.txt'), 'utf8');

const match = appSource.match(/const LETTER_PAGES = (\[[\s\S]*?\n  \]);/);
if (!match) {
  console.error('无法在 app.js 中找到 LETTER_PAGES。');
  process.exit(1);
}

const pages = vm.runInNewContext(`(${match[1]})`);
const sourceBlocks = sourceText
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => {
    if (line.startsWith('# ')) return { type: 'heading', text: line.slice(2) };
    const isFinal = line.startsWith('**') && line.endsWith('**');
    return {
      type: 'p',
      text: isFinal ? line.slice(2, -2) : line,
      ...(isFinal ? { final: true } : {})
    };
  });

const renderedBlocks = pages.flatMap((page) => page.blocks);
const normalizedRendered = renderedBlocks.map((block) => ({
  type: block.type,
  text: block.text,
  ...(block.final ? { final: true } : {})
}));

const expected = JSON.stringify(sourceBlocks);
const actual = JSON.stringify(normalizedRendered);

if (expected !== actual) {
  console.error('信件校验失败：app.js 与 docs/letter-source.txt 不一致。');
  const max = Math.max(sourceBlocks.length, normalizedRendered.length);
  for (let index = 0; index < max; index += 1) {
    if (JSON.stringify(sourceBlocks[index]) !== JSON.stringify(normalizedRendered[index])) {
      console.error(`第 ${index + 1} 段不一致：`);
      console.error('原文：', sourceBlocks[index]);
      console.error('页面：', normalizedRendered[index]);
    }
  }
  process.exit(1);
}

const finalSentence = '虽然我们认识的时间很短，但是因为你，我会开始期待明天。';
const finalBlocks = renderedBlocks.filter((block) => block.final);
if (finalBlocks.length !== 1 || finalBlocks[0].text !== finalSentence || renderedBlocks.at(-1) !== finalBlocks[0]) {
  console.error('最后一句不是唯一的结尾段落，或文字不一致。');
  process.exit(1);
}

console.log(`信件校验通过：${pages.length} 页，${renderedBlocks.length} 个段落，共 ${renderedBlocks.reduce((sum, block) => sum + block.text.length, 0)} 个字符，与原文逐字一致。`);
