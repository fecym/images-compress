import * as fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {__dirname, buildReportHtml, openFileCrossPlatform, removeDir, isImageFile, ensureDirSync} from "./utils.js";

// 配置项：可修改
const JPEG_QUALITY = 70; // jpeg 压缩质量
const SKIP_SMALL_BYTES = 10 * 1024; // 小于 10KB 的图片直接复制，不压缩


async function compressImage(inputPath, outputPath) {
  const ext = path.extname(inputPath).toLowerCase();
  const stat = fs.statSync(inputPath);

  // 确保输出父目录存在
  ensureDirSync(path.dirname(outputPath));

  if (stat.size <= SKIP_SMALL_BYTES) {
    // 小文件直接复制以避免放大体积或浪费时间
    fs.copyFileSync(inputPath, outputPath);
    const outStat = fs.statSync(outputPath);
    return {ok: true, copied: true, sourceBytes: stat.size, outputBytes: outStat.size, ext};
  }

  try {
    const pipeline = sharp(inputPath);

    if (ext === '.jpg' || ext === '.jpeg') {
      await pipeline.jpeg({
        quality: JPEG_QUALITY,
        progressive: true,
        chromaSubsampling: '4:2:0'
      }).toFile(outputPath);
    } else if (ext === '.png') {
      // 使用索引调色板以减小体积
      await pipeline.png({
        compressionLevel: 9,
        palette: true
      }).toFile(outputPath);
    } else if (ext === '.webp') {
      await pipeline.webp({
        quality: JPEG_QUALITY,
        effort: 4
      }).toFile(outputPath);
    } else {
      // 未知格式，直接复制
      fs.copyFileSync(inputPath, outputPath);
    }

    // 如果压缩后更大，则保留原图，避免体积增大
    const outStat = fs.statSync(outputPath);
    if (outStat.size > stat.size) {
      fs.copyFileSync(inputPath, outputPath);
      return {
        ok: true,
        copied: true,
        sourceBytes: stat.size,
        outputBytes: stat.size,
        ext,
        note: '压缩后更大，已保留原图'
      };
    }

    return {ok: true, copied: false, sourceBytes: stat.size, outputBytes: outStat.size, ext};
  } catch (err) {
    return {ok: false, error: err.message};
  }
}

async function processDirectory(inputDir, outputDir, errors, results) {
  const entries = fs.readdirSync(inputDir, {withFileTypes: true});
  if (inputDir.includes('404')) {
    console.log(entries, 'entries', inputDir)
  }
  for (const entry of entries) {
    const inPath = path.join(inputDir, entry.name);
    const outPath = path.join(outputDir, entry.name);

    if (entry.isDirectory()) {
      ensureDirSync(outPath);
      // eslint-disable-next-line no-await-in-loop
      await processDirectory(inPath, outPath, errors, results);
    } else if (entry.isFile()) {
      try {
        if (isImageFile(inPath)) {
          console.log('🖼️ 处理图片:', inPath);
          const r = await compressImage(inPath, outPath);
          if (!r.ok) {
            errors.push({file: inPath, message: r.error});
            // 失败时保留原文件的拷贝以免丢失
            try {
              fs.copyFileSync(inPath, outPath);
            } catch (e) { /* ignore */
            }
          } else {
            results.push({
              file: inPath,
              outputFile: outPath,
              sourceBytes: r.sourceBytes,
              outputBytes: r.outputBytes,
              copied: r.copied,
              ext: r.ext,
            });
          }
        } else {
          // 非图片直接复制
          // 确保输出父目录存在
          ensureDirSync(path.dirname(outPath));
          const srcSize = fs.statSync(inPath).size;
          fs.copyFileSync(inPath, outPath);
          const outSize = fs.statSync(outPath).size;
          results.push({
            file: inPath,
            outputFile: outPath,
            sourceBytes: srcSize,
            outputBytes: outSize,
            copied: true,
            ext: path.extname(inPath).toLowerCase(),
          });
        }
      } catch (err) {
        errors.push({file: inPath, message: err.message});
      }
    }
  }
}


// === 主流程 ===
async function main(absInput, absOutput) {
  if (!absInput) {
    process.exit(2);
  }

  removeDir(absOutput)

  ensureDirSync(absInput);

  const errors = [];
  const results = [];
  console.log('开始处理：', absInput);
  await processDirectory(absInput, absOutput, errors, results);

  const reportHtml = buildReportHtml(results, errors, absInput, absOutput);
  const reportPath = path.join(absOutput, 'compress-report.html');
  fs.writeFileSync(reportPath, reportHtml, 'utf8');

  console.log(`完成。输出目录：${absOutput}`);
  console.log(`报告已生成：${reportPath}`);

  // 尝试自动打开报告页面
  openFileCrossPlatform(reportPath);
}


const inputFolder = path.resolve(__dirname, './source')
const outputFolder = path.resolve(__dirname, './output')

main(inputFolder, outputFolder).catch((err) => {
  console.error('处理时发生未捕获的错误：', err);
  process.exit(1);
});
