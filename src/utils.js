
import {spawn} from 'node:child_process'
import fs from 'node:fs';
import path, { dirname } from 'node:path'
import {fileURLToPath} from 'node:url'
export const __dirname = dirname(fileURLToPath(import.meta.url))
console.log(import.meta.url, 'import.meta.url')
console.log(fileURLToPath(import.meta.url), 'fileURLToPath(import.meta.url)')
console.log(__dirname, '__dirname')

export function isImageFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
}

export function ensureDirSync(dirPath) {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, {recursive: true});
}
export function openFileCrossPlatform(filePath) {
  const platform = process.platform;
  try {
    if (platform === 'darwin') {
      spawn('open', [filePath], {stdio: 'ignore', detached: true}).unref();
    } else if (platform === 'win32') {
      // use start via cmd
      spawn('cmd', ['/c', 'start', '""', filePath], {stdio: 'ignore', detached: true}).unref();
    } else {
      // linux: xdg-open
      spawn('xdg-open', [filePath], {stdio: 'ignore', detached: true}).unref();
    }
  } catch (err) {
    // 若打开失败，不要抛出异常
    console.warn('无法自动打开报告文件，请手动查看：', filePath);
  }
}

export function removeDir(dirPath) {
  if (fs.existsSync(dirPath)) {
    fs.rmSync(dirPath, { recursive: true, force: true });
    console.log(`✅ 已删除文件夹: ${dirPath}`);
  } else {
    console.log(`⚠️ 文件夹不存在: ${dirPath}`);
  }
}


export function formatBytes(n) {
  let v = Number(n) || 0;
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  const decimals = v >= 100 ? 0 : v >= 10 ? 1 : 2;
  return `${v.toFixed(decimals)} ${units[i]}`;
}

export function formatPercent(p) {
  const v = Number.isFinite(p) ? p : 0;
  return `${(v * 100).toFixed(1)}%`;
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReportHtml(processed, errors, inputRoot, outputRoot) {
  processed.forEach(process => {
    process.relativeFile = path.relative(__dirname, process.file)
    // process.relativeOutputFile= path.relative(__dirname, process.outputFile)
  })
  const now = new Date().toLocaleString();
  const totalFiles = processed.length;
  const totalSrcBytes = processed.reduce((sum, p) => sum + (p.sourceBytes || 0), 0);
  const totalOutBytes = processed.reduce((sum, p) => sum + (p.outputBytes || 0), 0);
  const overallRatio = totalSrcBytes > 0 ? totalOutBytes / totalSrcBytes : 1;
  const overallSaving = totalSrcBytes > 0 ? (totalSrcBytes - totalOutBytes) / totalSrcBytes : 0;

  const rows = processed
    .map((p, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(p.relativeFile)}</td>
        <td>${formatBytes(p.sourceBytes)}</td>
        <td>${formatBytes(p.outputBytes)}</td>
        <td>${formatPercent(p.outputBytes / p.sourceBytes)}</td>
        <td>${formatPercent((p.sourceBytes - p.outputBytes) / p.sourceBytes)}</td>
        <td>${p.copied ? '复制' : '压缩'}</td>
      </tr>
    `)
    .join('\n');

  const errorRows = errors
    .map((e, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(e.file)}</td>
        <td>${escapeHtml(e.message)}</td>
      </tr>
    `)
    .join('\n');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>图片压缩报告</title>
  <style>
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial;padding:24px}
    h1{font-size:20px}
    table{width:100%;border-collapse:collapse;margin-top:12px}
    th,td{border:1px solid #ddd;padding:8px;text-align:left}
    th{background:#f5f5f5}
    .ok{color:green}
    .bad{color:crimson}
    .meta{color:#666;margin-top:6px}
    .summary{margin-top:12px;padding:10px;background:#f9f9f9;border:1px solid #eee}
  </style>
</head>
<body>
  <h1>图片压缩报告</h1>
  <div class="meta">处理时间: ${now}</div>
  <div class="meta">源目录: ${escapeHtml(inputRoot)}</div>
  <div class="meta">输出目录: ${escapeHtml(outputRoot)}</div>

  <div class="summary">
    <div>处理文件数: ${totalFiles}</div>
    <div>原始总大小: ${formatBytes(totalSrcBytes)}</div>
    <div>压缩后总大小: ${formatBytes(totalOutBytes)}</div>
    <div>总体压缩比例: ${formatPercent(overallRatio)}</div>
    <div>总体节省: ${formatPercent(overallSaving)}</div>
  </div>

  <table>
    <thead>
      <tr><th>#</th><th>文件路径</th><th>原始大小</th><th>压缩后大小</th><th>压缩比例</th><th>节省</th><th>处理</th></tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  ${errors.length > 0 ? `
  <h2 style="margin-top:24px">错误信息</h2>
  <table>
    <thead>
      <tr><th>#</th><th>文件路径</th><th>错误信息</th></tr>
    </thead>
    <tbody>
      ${errorRows}
    </tbody>
  </table>
  ` : '<div class="ok" style="margin-top:12px">🎉 全部处理成功，没有错误。</div>'}

  <script>
    // 自动滚到错误表格顶部（如果有）
    if (${errors.length} > 0) {
      const el = document.querySelector('h2');
      if (el) el.scrollIntoView();
    }
  </script>
</body>
</html>`;
}

