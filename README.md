# 图片压缩工具

一个用于批量压缩图片并生成详细报告的 Node.js 工具。支持递归遍历输入目录，保留目录结构，输出压缩后的文件与可视化报告页面。

## 特性
- 递归处理 `src/source` 下的所有文件，保留目录结构到 `src/output`
- 支持图片格式：`jpg` / `jpeg` / `png` / `webp`
- 小文件（默认小于 10KB）直接复制，避免无意义重压
- 压缩后若变大，自动回退保留原图，确保体积不增
- 生成报告 `compress-report.html`，展示每个文件的原始大小、压缩后大小、压缩比例与节省比例
- 自动尝试打开报告（macOS、Windows、Linux）

## 目录约定
- 输入目录：`src/source`
- 输出目录：`src/output`（每次运行前会被清空）
- 报告文件：`src/output/compress-report.html`

> `.gitignore` 已忽略 `src/source` 与 `src/output`，因此它们不会被提交到版本库。

## 安装与运行
- 依赖：Node.js（建议 18+，支持 ES Modules），`sharp`

安装依赖：
```bash
pnpm install
```

运行工具：
```bash
pnpm start
```

或直接使用 Node：
```bash
node src/index.mjs
```

## 报告说明
- 报告路径：`src/output/compress-report.html`
- 每个文件会展示：
  - 文件路径（相对项目路径）
  - 原始大小
  - 压缩后大小
  - 压缩比例（压缩后/原始）
  - 节省比例（节省/原始）
  - 处理方式（复制或压缩）

顶部还会显示总体统计：处理文件数、原始总大小、压缩后总大小、总体压缩比例与总体节省。

## 配置项
你可以在 `src/index.mjs` 顶部修改以下配置：
- `JPEG_QUALITY`：JPEG/WebP 压缩质量（默认 `70`）
- `SKIP_SMALL_BYTES`：小于该字节数的图片直接复制（默认 `10 * 1024`）

压缩行为（已经内置优化）：
- JPEG：使用 `progressive: true` 和 `chromaSubsampling: '4:2:0'`
- PNG：使用 `compressionLevel: 9` 和 `palette: true`（索引调色板）
- WebP：使用 `effort: 4`
- 若压缩后体积更大，自动回退为原图

输入/输出路径（在文件底部定义）：
```js
const inputFolder = path.resolve(__dirname, './source')
const outputFolder = path.resolve(__dirname, './output')
```

## 使用提示
- 将需要处理的图片放在 `src/source` 下（可以包含多级子目录）
- 运行后，结果会输出到 `src/output`，并生成报告页面
- 非图片文件会直接复制到输出目录，并在报告中统计其大小

## 常见问题
- 报错 “No such file or directory”：脚本已在写入前创建父目录；若仍报错，多为权限或路径问题，请确认你对 `src/output` 有写权限。
- 压缩后反而变大：已开启自动回退机制，最后输出保持原图，不会增大体积；报告中该文件会标记为“复制”。

## 开发说明
- 项目为 ES Modules（`package.json` 的 `"type": "module"`），`__dirname` 通过 `fileURLToPath(import.meta.url)` 兼容实现，确保路径计算正确。