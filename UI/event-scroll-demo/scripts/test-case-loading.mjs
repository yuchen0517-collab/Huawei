import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const casesUrl = pathToFileURL(path.join(root, 'cases')).href;
const adapterSource = fs.readFileSync(path.join(root, 'case-adapter.js'), 'utf8');

const context = vm.createContext({
  console,
  URL,
  location: { protocol: 'file:' },
  fetch: async () => {
    throw new TypeError('Failed to fetch');
  },
  setTimeout,
  clearTimeout
});
context.window = context;
context.document = {
  createElement(tag) {
    assert.equal(tag, 'script');
    return {
      onload: null,
      onerror: null,
      remove() {}
    };
  },
  head: {
    appendChild(script) {
      setImmediate(() => {
        try {
          const filename = fileURLToPath(script.src);
          const source = fs.readFileSync(filename, 'utf8');
          vm.runInContext(source, context, { filename });
          script.onload?.();
        } catch (error) {
          script.onerror?.(error);
        }
      });
    }
  }
};

vm.runInContext(adapterSource, context, { filename: 'case-adapter.js' });

try {
  const model = await context.CaseLibrary.loadCase({
    caseId: 'sixparty-2005',
    viewerId: 'cn',
    baseUrl: casesUrl
  });
  assert.equal(model.meta.caseId, 'sixparty-2005');
  assert.equal(model.viewer.partyId, 'cn');
  assert.equal(model.issues.length, 5);
  assert.equal(model.sources.length, 17);
  console.log('PASS: file:// fetch 被拒绝时，仍能读取并裁剪 case.json 数据。');

  /* D 组 6 案也必须有 file:// 回退，保证简报/角色卡能按案 id 读取。 */
  const dCases = {
    'nile-waters-1959': 'eg',
    'itaipu-treaty-1973': 'br',
    'bakassi-greentree-2006': 'ng',
    'un-nauru-trusteeship-1947': 'au',
    'un-southwest-africa-trusteeship-1947': 'za',
    'un-palestine-partition-1947': 'us'
  };
  for (const [caseId, viewerId] of Object.entries(dCases)) {
    const dModel = await context.CaseLibrary.loadCase({
      caseId,
      viewerId,
      baseUrl: casesUrl
    });
    assert.equal(dModel.meta.caseId, caseId);
    assert.equal(dModel.viewer.partyId, viewerId);
  }
  console.log('PASS: D 组 6 案的 case.data.js 回退与席位裁剪可读。');
} catch (error) {
  console.error(`FAIL: file:// 案例读取失败：${error.message}`);
  process.exitCode = 1;
}
