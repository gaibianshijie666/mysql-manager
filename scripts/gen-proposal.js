// 开题报告生成脚本 — 基于 MySQL 智能数据库管理工具毕设项目
const {
  Document, Packer, Paragraph, TextRun, Header, Footer, Table, TableRow, TableCell,
  AlignmentType, HeadingLevel, PageNumber, PageBreak, SectionType, NumberFormat,
  WidthType, BorderStyle, TableOfContents, TabStopType,
} = require("docx");
const fs = require("fs");

// ============ 通用工具 ============
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

function safeText(value, placeholder) {
  if (value === undefined || value === null || value === "" || String(value) === "NaN" || String(value) === "undefined") {
    return placeholder || "【请填写】";
  }
  return String(value);
}

// 字体常量
const FONT_HEI = { ascii: "Times New Roman", eastAsia: "SimHei" };
const FONT_SUN = { ascii: "Times New Roman", eastAsia: "SimSun" };

// ============ 正文段落构造器 ============
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 360, line: 360 },
    children: [new TextRun({ text, bold: true, size: 32, color: "000000", font: FONT_HEI })],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 360, after: 200, line: 360 },
    children: [new TextRun({ text, bold: true, size: 30, color: "000000", font: FONT_HEI })],
  });
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 240, after: 120, line: 360 },
    children: [new TextRun({ text, bold: true, size: 28, color: "000000", font: FONT_HEI })],
  });
}

// 正文段落(首行缩进2字符,1.5倍行距,两端对齐)
function p(text, opts = {}) {
  const runs = Array.isArray(text)
    ? text
    : [new TextRun({ text, size: 24, color: "000000", font: FONT_SUN })];
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: 480 },
    spacing: { line: 360, after: opts.after || 0 },
    children: runs,
  });
}

// 无缩进段落(用于参考文献等)
function pNoIndent(runs, opts = {}) {
  return new Paragraph({
    alignment: opts.align || AlignmentType.LEFT,
    indent: opts.indent,
    spacing: { line: 360, after: opts.after || 60 },
    children: runs,
  });
}

// 带强调(加粗片段)的正文
function pRich(parts, opts = {}) {
  const runs = parts.map((part) => {
    if (typeof part === "string") {
      return new TextRun({ text: part, size: 24, color: "000000", font: FONT_SUN });
    }
    return new TextRun({
      text: part.text,
      bold: !!part.bold,
      size: 24,
      color: "000000",
      font: part.font || FONT_SUN,
    });
  });
  return p(runs, opts);
}

// ============ 封面(开题报告专用,独立 section) ============
function buildProposalCover(info) {
  const { year, title, author, major, enrollment, advisor, college, studentId } = info;

  const infoRows = [
    ["姓\u3000\u3000名", safeText(author, "【姓名】")],
    ["学\u3000\u3000号", safeText(studentId, "【学号】")],
    ["学\u3000\u3000院", safeText(college, "【学院】")],
    ["专\u3000\u3000业", safeText(major, "【专业】")],
    ["入学时间", safeText(enrollment, "【入学时间】")],
    ["指导教师", safeText(advisor, "【指导教师】")],
  ];

  const infoTable = new Table({
    width: { size: 65, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.CENTER,
    borders: allNoBorders,
    rows: infoRows.map(([label, value]) => new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 32, type: WidthType.PERCENTAGE },
          borders: { bottom: NB, top: NB, left: NB, right: NB },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { line: 360 },
            children: [new TextRun({ text: label + "：", size: 28, font: FONT_HEI })],
          })],
        }),
        new TableCell({
          width: { size: 68, type: WidthType.PERCENTAGE },
          borders: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" }, top: NB, left: NB, right: NB },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { line: 360 },
            children: [new TextRun({ text: value, size: 28, font: FONT_SUN })],
          })],
        }),
      ],
    })),
  });

  return [
    // 顶部留白
    new Paragraph({ spacing: { before: 1400 }, children: [] }),
    // 学校名
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 500, line: Math.ceil(22 * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: "【学校名称】", size: 44, bold: true, font: FONT_HEI })],
    }),
    // 文档类型
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1100, line: Math.ceil(18 * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: safeText(year, "2026") + " 届本科毕业论文（设计）开题报告", size: 36, bold: true, font: FONT_HEI })],
    }),
    // 论文题目标签
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new TextRun({ text: "论文题目", size: 28, font: FONT_SUN })],
    }),
    // 题目
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1400, line: Math.ceil(16 * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: safeText(title, "【论文题目】"), size: 32, bold: true, font: FONT_HEI })],
    }),
    // 信息表
    infoTable,
    // 底部日期
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1400, line: Math.ceil(14 * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: safeText(year, "2026") + " 年", size: 28, font: FONT_SUN })],
    }),
  ];
}

// ============ 页眉页脚 ============
function buildHeader(title) {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      border: { bottom: { style: BorderStyle.SINGLE, size: 1, color: "000000" } },
      children: [new TextRun({ text: title, size: 18, color: "333333", font: FONT_SUN })],
    })],
  });
}

function buildPageFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: "- ", size: 21, font: FONT_SUN }),
        new TextRun({ children: [PageNumber.CURRENT], size: 21, font: FONT_SUN }),
        new TextRun({ text: " -", size: 21, font: FONT_SUN }),
      ],
    })],
  });
}

// ============ 目录页 ============
function buildToc() {
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 480, after: 360, line: 360 },
      children: [new TextRun({ text: "目\u3000\u3000录", bold: true, size: 32, font: FONT_HEI })],
    }),
    new TableOfContents("Table of Contents", {
      hyperlink: true,
      headingStyleRange: "1-3",
    }),
    new Paragraph({
      spacing: { before: 200 },
      children: [new TextRun({
        text: "提示：本目录通过域代码生成。编辑后请右键目录区域，选择「更新域」以刷新页码。",
        italics: true, size: 18, color: "888888", font: FONT_SUN,
      })],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

module.exports = {
  NB, allNoBorders, safeText, FONT_HEI, FONT_SUN,
  h1, h2, h3, p, pNoIndent, pRich,
  buildProposalCover, buildHeader, buildPageFooter, buildToc,
};
