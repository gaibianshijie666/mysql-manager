// 开题报告主组装脚本
const {
  Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel,
  SectionType, NumberFormat, PageNumber,
} = require("docx");
const fs = require("fs");
const path = require("path");

const {
  buildProposalCover, buildHeader, buildPageFooter, buildToc, FONT_HEI, FONT_SUN,
} = require("./gen-proposal");
const { buildBody } = require("./gen-proposal-content");

// ============ 文档配置 ============
const TITLE = "基于大语言模型的 MySQL 智能管理与诊断工具设计与实现";

const coverInfo = {
  year: "2026",
  title: TITLE,
  author: undefined,        // 占位符
  studentId: undefined,
  college: undefined,
  major: undefined,
  enrollment: undefined,
  advisor: undefined,
};

// 页面尺寸与边距(学术标准)
const PAGE_SIZE = { width: 11906, height: 16838 };
const PAGE_MARGIN = { top: 1440, bottom: 1440, left: 1701, right: 1417, header: 850, footer: 992 };

// ============ 组装文档 ============
const doc = new Document({
  creator: "毕业设计",
  title: TITLE,
  styles: {
    default: {
      document: {
        run: { font: FONT_SUN, size: 24, color: "000000" },
        paragraph: { spacing: { line: 360 } },
      },
      heading1: {
        run: { font: FONT_HEI, size: 32, bold: true, color: "000000" },
        paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360, line: 360 } },
      },
      heading2: {
        run: { font: FONT_HEI, size: 30, bold: true, color: "000000" },
        paragraph: { spacing: { before: 360, after: 200, line: 360 } },
      },
      heading3: {
        run: { font: FONT_HEI, size: 28, bold: true, color: "000000" },
        paragraph: { spacing: { before: 240, after: 120, line: 360 } },
      },
    },
  },
  sections: [
    // ===== Section 1: 封面(无页码、无页眉页脚) =====
    {
      properties: {
        page: {
          size: PAGE_SIZE,
          margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
        },
      },
      children: buildProposalCover(coverInfo),
    },
    // ===== Section 2: 目录(罗马数字页码) =====
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: PAGE_SIZE,
          margin: PAGE_MARGIN,
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      headers: { default: buildHeader("本科毕业论文（设计）开题报告") },
      footers: { default: buildPageFooter() },
      children: buildToc(),
    },
    // ===== Section 3: 正文(阿拉伯数字页码,从 1 开始) =====
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: PAGE_SIZE,
          margin: PAGE_MARGIN,
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: buildHeader(TITLE) },
      footers: { default: buildPageFooter() },
      children: buildBody(),
    },
  ],
});

// ============ 输出 ============
const OUT_DIR = path.resolve(__dirname, "..");
const OUT_FILE = path.join(OUT_DIR, "开题报告.docx");

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT_FILE, buf);
  console.log("✓ 开题报告已生成:", OUT_FILE);
  console.log("  标题:", TITLE);
}).catch((err) => {
  console.error("✗ 生成失败:", err);
  process.exit(1);
});
