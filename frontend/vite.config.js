import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { fileURLToPath } from 'node:url';

// 卡池数据在项目外的 ../../Huawei/card_registry.json（见 src/domain/cardRegistry.js），
// 所以要把上一级目录加进 fs.allow，dev server 才肯把 /@fs/… 的 json 发给浏览器。
const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const parentDir = fileURLToPath(new URL('../../', import.meta.url));

// base: './' 让构建产物用相对路径引用资源，
// 这样 dist 放在任意子目录、或用本地 http 服务打开都不会 404（白屏）。
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 4096
  },
  server: {
    fs: {
      // 默认只允许项目根；这里补上 workspace 根和 华为杯/（卡池 json 所在）
      allow: [searchForWorkspaceRoot(projectRoot), projectRoot, parentDir]
    },
    watch: {
      // 编辑器 / 工具做「原子保存」时会先在项目根建一个 .xxx.tmpdir 临时目录，
      // 写完再改名。dev server 的文件监听如果正好扫到这个还被占用的临时文件，
      // 会抛 EBUSY 并让整个进程崩掉（不只是热更新失败）。
      // 这里把这些临时产物排除掉，并保留 Vite 默认要忽略的目录。
      ignored: [
        '**/node_modules/**',
        '**/.git/**',
        '**/.*.tmpdir/**',
        '**/.*.tmpdir',
        '**/*.tmp',
        '**/*.swp',
        '**/~$*'
      ]
    }
  }
});
