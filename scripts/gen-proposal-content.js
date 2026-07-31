// 开题报告正文内容(章节)
const { h1, h2, h3, p, pRich, FONT_HEI, FONT_SUN } = require("./gen-proposal");
const { TextRun, Paragraph, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType } = require("docx");

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };

// 三线表构造器
function threeLineTable(headerCells, dataRows, colWidths) {
  const widths = colWidths || headerCells.map(() => Math.floor(100 / headerCells.length));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 8, color: "000000" },
      bottom: { style: BorderStyle.SINGLE, size: 8, color: "000000" },
      left: NB, right: NB, insideHorizontal: NB, insideVertical: NB,
    },
    rows: [
      new TableRow({
        tableHeader: true, cantSplit: true,
        children: headerCells.map((text, i) => new TableCell({
          width: { size: widths[i], type: WidthType.PERCENTAGE },
          borders: {
            top: NB,
            bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
            left: NB, right: NB,
          },
          margins: { top: 80, bottom: 80, left: 100, right: 100 },
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { line: 360 },
            children: [new TextRun({ text, bold: true, size: 21, font: FONT_HEI })],
          })],
        })),
      }),
      ...dataRows.map((row) => new TableRow({
        cantSplit: true,
        children: row.map((text, i) => new TableCell({
          width: { size: widths[i], type: WidthType.PERCENTAGE },
          borders: { top: NB, bottom: NB, left: NB, right: NB },
          margins: { top: 70, bottom: 70, left: 100, right: 100 },
          children: [new Paragraph({
            alignment: i === 0 ? AlignmentType.LEFT : AlignmentType.LEFT,
            spacing: { line: 360 },
            children: [new TextRun({ text, size: 21, font: FONT_SUN })],
          })],
        })),
      })),
    ],
  });
}

// 表格标题(上方居中)
function tableCaption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 80, line: 360 },
    children: [new TextRun({ text, size: 21, font: FONT_SUN })],
  });
}

function buildBody() {
  const children = [];

  // ============ 第一章 选题背景与意义 ============
  children.push(h1("一、选题背景及研究意义"));

  children.push(h2("（一）选题背景"));
  children.push(p("MySQL 作为全球应用最广泛的开源关系型数据库之一，长期占据 DB-Engines 关系型数据库流行度排行榜前列，被大量互联网企业、中小型组织及个人开发者用于核心业务数据的存储与管理。然而，数据库的日常运维与开发并非易事：从库表结构设计、SQL 编写与优化，到性能监控、故障诊断与备份恢复，每一项都对操作者的专业能力提出了较高要求。"));
  children.push(p("为降低数据库操作门槛，市面上已涌现出 Navicat、DBeaver、MySQL Workbench、DataGrip 等成熟的图形化管理工具，它们在可视化建表、查询编辑、数据导入导出等方面提供了良好支持。但在实际使用中，这些工具仍存在若干不足：其一，Navicat 为商业闭源软件，授权成本较高，对个人用户与学生群体不够友好；其二，多数工具仍以传统图形化交互为主，使用者需要熟悉 SQL 语法并具备一定的运维经验，对数据库初学者和非专业用户存在学习曲线；其三，在智能化辅助方面普遍较为薄弱，难以主动发现性能问题或对自然语言需求做出响应。"));
  children.push(p("与此同时，以大语言模型（Large Language Model，LLM）为代表的人工智能技术在近年来取得突破性进展，其在自然语言理解、代码生成与推理决策方面的能力，为数据库管理工具的智能化升级提供了新的技术路径。业界将人工智能与数据库技术结合的研究方向统称为 AI4DB（Artificial Intelligence for Databases），其中 Text-to-SQL（自然语言转结构化查询语言）、智能 SQL 优化、自动化健康诊断等子方向已成为学术与工程研究的热点。如何将 LLM 的能力以可控、安全的方式融入数据库管理工具，使普通用户也能借助自然语言完成复杂的数据库操作，是本课题的研究出发点。"));

  children.push(h2("（二）研究意义"));
  children.push(p("本课题的研究具有理论意义与实践价值两个层面。"));
  children.push(pRich([
    { text: "1. 理论意义。", bold: true },
    "本课题探索大语言模型与数据库管理工具相结合的实现方法，重点研究基于函数调用（Function Calling）的工具编排机制与人在回路（Human-in-the-Loop）的审批策略。通过对 LLM 在数据库运维场景中安全边界的建模——将 SQL 操作划分为只读、写、数据定义、危险四个风险等级，并对不同等级采取差异化处置——为人工智能技术在数据库领域的可控应用提供一种可参考的工程范式。",
  ]));
  children.push(pRich([
    { text: "2. 实践价值。", bold: true },
    "本课题实现一款跨平台、免费开源的 MySQL 图形化管理工具，具备连接管理、库表浏览、SQL 编辑、可视化建表、数据导入导出、用户权限、备份恢复、性能监控、实体关系图等完整功能。在此基础上，引入 AI 智能体（Agent）模块，支持自然语言转 SQL、SQL 优化建议、执行计划分析与数据库健康巡检。该工具能够降低数据库使用门槛，辅助开发者和数据库初学者高效完成日常开发与运维任务，具有良好的实用价值。",
  ]));

  // ============ 第二章 国内外研究现状 ============
  children.push(h1("二、国内外研究现状"));

  children.push(h2("（一）数据库图形化管理工具现状"));
  children.push(p("经过多年发展，数据库图形化管理工具已形成较为成熟的产品生态。各产品在功能定位、授权模式与技术架构上各有侧重，下表对主流工具进行横向对比。"));
  children.push(tableCaption("表 1  主流 MySQL 图形化管理工具对比"));
  children.push(threeLineTable(
    ["工具", "授权", "跨平台", "技术栈", "智能化能力"],
    [
      ["Navicat", "商业闭源", "是", "原生(C++)", "无内置 AI"],
      ["DBeaver", "开源(Apache 2.0)", "是", "Java/Eclipse", "无内置 AI"],
      ["MySQL Workbench", "免费(GPL)", "是", "C++/Lua", "无内置 AI"],
      ["DataGrip", "商业闭源", "是", "Java(IntelliJ)", "近期接入 AI 助手"],
      ["本课题工具", "开源(MIT)", "是", "Electron/React", "内置 LLM Agent"],
    ],
    [16, 18, 12, 24, 30]
  ));
  children.push(p("从对比可以看出，传统工具的功能覆盖已较为完备，但智能化程度普遍不足。DataGrip 等商业产品近期开始接入 AI 助手，但其能力主要面向代码补全与解释，且依赖商业授权；开源工具 DBeaver、MySQL Workbench 则尚未内置人工智能辅助能力。因此，研发一款免费开源、且原生集成 LLM 智能体的数据库管理工具，具有现实的应用需求。"));

  children.push(h2("（二）人工智能辅助数据库研究现状"));
  children.push(p("人工智能辅助数据库（AI4DB）是数据库领域的重要研究方向，近年来随着大语言模型的发展而加速演进。相关研究主要集中在以下几个方面。"));
  children.push(pRich([
    { text: "1. Text-to-SQL。", bold: true },
    "该方向研究如何将用户的自然语言问题转换为可执行的 SQL 查询。学术界相继提出了 Spider、WikiSQL 等公开评测基准，催生了大量基于深度学习的方法。早期方法多采用序列到序列模型与句法树结构，近年则转向以大语言模型为核心的生成式方法，并通过 Schema Linking（模式链接）技术将生成结果约束在目标库表结构之内，显著提升了生成准确率。",
  ]));
  children.push(pRich([
    { text: "2. 数据库智能运维（AIOps for DB）。", bold: true },
    "该方向将机器学习应用于数据库的自动调优、异常检测与故障诊断。代表性工作包括基于学习型索引（Learned Index）优化存储访问、利用强化学习进行 knob 调参，以及通过时序模型对数据库性能指标进行异常检测等。工业界如云数据库服务也已普遍提供智能诊断功能。",
  ]));
  children.push(pRich([
    { text: "3. 大语言模型智能体（LLM Agent）。", bold: true },
    "在工具调用（Function Calling）能力出现后，LLM 不再仅作为文本生成器，而是能够通过调用外部工具完成多步骤任务。这一范式被广泛应用于代码助手、数据分析、自动化运维等场景。在数据库领域，研究者开始探索以 LLM 为核心、以数据库工具为执行单元的智能体架构，用于自然语言驱动的数据库管理。",
  ]));

  children.push(h2("（三）研究现状评述与本课题切入点"));
  children.push(p("综合上述分析，当前研究与产品现状呈现以下特点：一是传统图形化工具功能完备但智能化不足；二是 AI4DB 学术研究深入，但成果多聚焦于单一任务（如 Text-to-SQL）或需要特定数据集训练，工程落地存在门槛；三是大语言模型智能体为「自然语言驱动 + 安全可控」的数据库管理提供了新的整合范式，但相关开源实现尚不丰富。"));
  children.push(p("本课题的切入点在于：以开源跨平台的桌面应用为载体，将 LLM 智能体与成熟的图形化管理功能深度融合，重点解决智能体在数据库场景下的两个关键问题——其一是如何让模型基于真实库表结构生成准确的 SQL，其二是如何对 LLM 产生的写操作与危险操作进行安全约束。这既区别于纯学术研究的方法探索，也区别于仅做功能堆砌的传统工具，力求在工程可用性与智能化之间取得平衡。"));

  // ============ 第三章 研究内容与目标 ============
  children.push(h1("三、研究内容与预期目标"));

  children.push(h2("（一）研究内容"));
  children.push(p("本课题的研究内容分为基础功能层与智能增强层两部分，具体包括以下模块。"));
  children.push(pRich([
    { text: "1. 基础功能层。", bold: true },
    "实现一款功能完整的 MySQL 图形化管理工具，覆盖连接管理（含密码加密存储与 SSH 隧道）、库表树形浏览、SQL 编辑器（语法高亮、自动补全、多标签页、SQL 格式化）、可视化建表与改表（字段、索引、外键编辑及 DDL 实时预览）、数据可视化增删改查、数据导入导出（SQL/CSV/JSON/Excel 格式）、用户权限管理、备份恢复（基于 mysqldump）、性能监控（服务器状态、进程列表、慢查询、InnoDB 状态）、实体关系图（ER 图）生成与查询历史记录等模块。",
  ]));
  children.push(pRich([
    { text: "2. 智能增强层（核心）。", bold: true },
    "在基础功能之上构建数据库 AI 智能体，基于大语言模型的函数调用机制实现以下能力：自然语言转 SQL（基于目标库表结构生成查询）、SQL 优化与执行计划分析（识别全表扫描、filesort、临时表等问题）、数据库健康巡检（连接数、慢查询、缓存命中率、索引冗余、死锁等多维度检查并给出健康评分）、表数据质量洞察（NULL 率、重复数据、数据质量评分）。同时设计安全控制机制，对模型生成的 SQL 按风险等级分类，对写操作与危险操作引入人工确认。",
  ]));

  children.push(h2("（二）预期目标"));
  children.push(pRich([
    "本课题预期达成以下目标：",
  ]));
  children.push(pRich([
    { text: "1. ", bold: false },
    "完成一款可在 Windows、macOS、Linux 三平台运行的桌面应用，具备上述全部基础功能，能够稳定连接 MySQL 数据库并完成日常管理与运维操作。",
  ]));
  children.push(pRich([
    { text: "2. ", bold: false },
    "实现数据库 AI 智能体模块，用户可通过自然语言与数据库交互，由模型自动调用相应工具完成查询生成、性能分析与健康诊断，且全部写操作均须经用户确认后方可执行，保证安全性。",
  ]));
  children.push(pRich([
    { text: "3. ", bold: false },
    "建立系统化的单元测试体系，对加密、DDL 生成、风险分级、执行计划安全校验、健康评分算法、命名约定关系推断等关键逻辑进行覆盖，核心业务模块测试覆盖率达到较高水平。",
  ]));
  children.push(pRich([
    { text: "4. ", bold: false },
    "形成完整的设计文档与测试报告，论文内容与系统实现相互印证，能够清晰阐述系统架构、关键算法设计与安全保障措施。",
  ]));

  // ============ 第四章 拟采用的研究方法与技术路线 ============
  children.push(h1("四、研究方法与技术路线"));

  children.push(h2("（一）研究方法"));
  children.push(pRich([
    { text: "1. 文献研究法。", bold: true },
    "调研数据库图形化管理工具的现状与大语言模型在数据库领域的应用进展，分析现有方法的优劣，明确本课题的定位与创新点。",
  ]));
  children.push(pRich([
    { text: "2. 工程实现法。", bold: true },
    "采用敏捷开发思想，将系统拆分为多个功能模块，迭代开发与集成。通过模块化设计降低耦合，便于独立开发、测试与维护。",
  ]));
  children.push(pRich([
    { text: "3. 测试验证法。", bold: true },
    "建立单元测试与端到端测试体系，对关键算法与业务逻辑进行验证，借助测试覆盖率工具量化测试充分性，以保障系统质量。",
  ]));
  children.push(pRich([
    { text: "4. 对比分析法。", bold: true },
    "将本工具与 Navicat、DBeaver 等主流产品在功能覆盖、易用性、智能化程度等维度进行对比，验证本课题方案的可行性与价值。",
  ]));

  children.push(h2("（二）技术路线与系统架构"));
  children.push(p("系统采用前后端分离的桌面应用架构，基于 Electron 框架构建。主进程负责数据库连接、业务逻辑与大模型调度，渲染进程负责用户界面展示，两进程间通过安全的进程间通信（Inter-Process Communication，IPC）桥接。整体技术栈与分层设计如下表所示。"));
  children.push(tableCaption("表 2  系统技术栈与分层设计"));
  children.push(threeLineTable(
    ["层级", "技术选型", "职责说明"],
    [
      ["桌面框架", "Electron 30+", "跨平台运行时，主进程 + 渲染进程"],
      ["前端框架", "React 18 + TypeScript 5", "组件化界面开发"],
      ["构建工具", "Vite (electron-vite)", "开发服务器与打包构建"],
      ["UI 组件库", "Arco Design 2.x", "表单、表格、对话框等基础组件"],
      ["SQL 编辑器", "Monaco Editor", "语法高亮、智能补全"],
      ["状态管理", "Zustand 4.x", "轻量级前端状态管理"],
      ["数据库驱动", "mysql2 (连接池)", "MySQL 连接与查询执行"],
      ["加密", "Node crypto (AES-256-GCM)", "连接密码加密存储"],
      ["AI 能力", "大语言模型 + Function Calling", "自然语言转 SQL、健康巡检等"],
    ],
    [22, 30, 48]
  ));

  children.push(h2("（三）关键技术方案"));

  children.push(h3("1. AI 智能体的工具编排机制"));
  children.push(p("AI 智能体采用「LLM 决策 + 工具执行」的循环架构。系统预先定义一组数据库工具（如执行查询、生成写操作 SQL、获取库表结构、分析执行计划、健康巡检、数据洞察），并将其以函数定义的形式提供给大语言模型。当用户输入自然语言请求时，模型根据系统提示词与工具定义进行推理，决定调用哪个工具及相应参数；系统执行对应工具并将结果回传模型，模型据此继续推理或生成最终回复。该循环最多迭代若干轮，直至模型不再发起工具调用为止。"));

  children.push(h3("2. 基于 Schema 约束的 SQL 生成"));
  children.push(p("为保证模型生成的 SQL 准确且不脱离实际库表结构，系统在生成查询前通过 get_schema 工具动态获取目标数据库的表、字段、索引等元信息，并将其注入模型的上下文。这一机制使模型在生成 SQL 时能够基于真实的模式信息，避免编造不存在的表名或列名，从而提升生成准确率。"));

  children.push(h3("3. SQL 风险分级与人在回路审批"));
  children.push(p("安全性是 AI 智能体应用于数据库场景的核心关切。系统通过对 SQL 文本进行解析，将操作划分为只读（read）、写操作（write）、数据定义（ddl）与危险（dangerous）四个等级。对于只读操作允许直接执行；对于写操作与数据定义，模型生成待确认的 SQL 并向用户发起审批请求，仅在用户明确同意后才执行；对于 TRUNCATE、DROP DATABASE 等危险操作予以明确警告。此外，执行计划分析功能对 ANALYZE 模式进行安全限制，仅允许对 SELECT/WITH 语句执行 ANALYZE，防止借由 EXPLAIN ANALYZE 间接执行写操作。"));

  children.push(h3("4. 可视化建表与 ER 图推断"));
  children.push(p("可视化建表模块将用户的图形化编辑转换为标准 CREATE TABLE 语句，支持字段、主键、索引、外键及表选项的编辑，并对默认值、注释中的特殊字符进行转义以防范注入。ER 图模块除依据外键关系绘制实体关系外，还实现了基于命名约定的关系推断算法——当某张表含有形如 xxx_id 的列、且库中存在名为 xxx 的表时，自动推断二者之间存在关联，从而在缺失显式外键的场景下也能辅助用户理解库表关系。"));

  // ============ 第五章 关键问题与解决方案 ============
  children.push(h1("五、拟解决的关键问题"));

  children.push(pRich([
    { text: "1. 大语言模型生成 SQL 的准确性与安全性。", bold: true },
    "模型可能生成语法错误、脱离实际表结构或具有破坏性的 SQL。拟通过 Schema 注入约束生成范围、风险分级拦截危险操作、人工审批把关写操作三重机制加以解决，并在系统提示词中明确约束模型遵守标准语法、不编造对象名。",
  ]));
  children.push(pRich([
    { text: "2. 智能体执行循环的稳定性与可控性。", bold: true },
    "多轮工具调用可能出现无限循环或异常。拟通过设置最大迭代次数限制、工具执行异常捕获、中止控制（abort 信号）等机制保证循环可控，任何单次工具失败不影响整体流程的稳定性。",
  ]));
  children.push(pRich([
    { text: "3. 跨平台桌面应用的稳定性与性能。", bold: true },
    "Electron 应用存在内存占用较高、数据库连接管理等挑战。拟通过连接池复用、懒加载库表树、虚拟滚动大数据量表格、按需释放资源等手段优化性能与内存使用。",
  ]));
  children.push(pRich([
    { text: "4. 关键业务逻辑的正确性验证。", bold: true },
    "加密、DDL 生成、风险分级、健康评分等逻辑一旦出错后果严重。拟通过系统化的单元测试，对正常、边界与异常路径进行覆盖，并以测试覆盖率指标量化验证充分性。",
  ]));

  // ============ 第六章 研究进度安排 ============
  children.push(h1("六、研究进度安排"));
  children.push(p("本课题研究进度按以下阶段划分，整体安排约 16 周。"));
  children.push(tableCaption("表 3  研究进度安排"));
  children.push(threeLineTable(
    ["阶段", "时间", "主要工作内容"],
    [
      ["文献调研与需求分析", "第 1–2 周", "调研相关工具与文献，明确需求与功能范围"],
      ["系统设计与原型搭建", "第 3–4 周", "完成架构设计、技术选型，搭建项目骨架"],
      ["基础功能开发", "第 5–8 周", "实现连接管理、SQL 编辑器、建表、数据管理等模块"],
      ["AI 智能体开发", "第 9–11 周", "实现工具编排、Schema 注入、风险分级与审批机制"],
      ["增强功能开发", "第 12–13 周", "实现监控、ER 图、导入导出、备份恢复等模块"],
      ["测试与优化", "第 14–15 周", "编写单元测试，修复缺陷，性能优化"],
      ["论文撰写与答辩准备", "第 16 周", "撰写毕业论文，整理文档，准备答辩"],
    ],
    [26, 16, 58]
  ));

  // ============ 第七章 预期成果 ============
  children.push(h1("七、预期成果"));
  children.push(pRich([
    { text: "1. ", bold: false },
    "一套功能完整、跨平台运行的 MySQL 智能数据库管理工具软件及其源代码（开源发布）。",
  ]));
  children.push(pRich([
    { text: "2. ", bold: false },
    "完整的系统设计文档，包括架构设计、模块设计、关键算法说明等。",
  ]));
  children.push(pRich([
    { text: "3. ", bold: false },
    "系统化的测试用例与测试报告，覆盖核心业务逻辑并给出覆盖率指标。",
  ]));
  children.push(pRich([
    { text: "4. ", bold: false },
    "符合规范的本科毕业论文一篇，完整阐述研究背景、设计方案、实现细节与测试结论。",
  ]));

  // ============ 参考文献 ============
  children.push(h1("参考文献"));
  const refs = [
    "Hector Garcia-Molina, Jeffrey Ullman, Jennifer Widom. 数据库系统实现[M]. 第2版. 杨冬青, 等译. 北京: 机械工业出版社, 2010.",
    "C. J. Date. An Introduction to Database Systems[M]. 8th ed. Boston: Addison-Wesley, 2003.",
    "Tao Yu, Rui Zhang, Kai Yang, et al. Spider: A Large-Scale Human-Labeled Dataset for Complex and Cross-Domain Semantic Parsing and Text-to-SQL Task[C]// EMNLP. 2018.",
    "Dawei Qi, Yuxuan Li, Yongrui Lian, et al. An Overview of Text-to-SQL Parsing[J]. Journal of Computer Research and Development, 2022, 59(5): 945-969.",
    "Jiexin Wang, Eun-Jung Lee. A Survey on Text-to-SQL Generation: Deep Learning Approaches and Datasets[J]. ACM Computing Surveys, 2023, 56(3): 1-38.",
    "Kraska T, Beutel A, Chi E H, et al. The Case for Learned Index Structures[C]// SIGMOD. 2018: 489-504.",
    "Van Aken D, Pavlo A, Gordon G J, et al. Automatic Database Management System Tuning Through Large-scale Machine Learning[C]// SIGMOD. 2017: 1009-1024.",
    "Marcus Schöller. AIOps for Database Management Systems[C]// ICDEW. 2021: 1-6.",
    "Yao Shunyu, Zhao Jeffrey, Yu Dian, et al. ReAct: Synergizing Reasoning and Acting in Language Models[C]// ICLR. 2023.",
    "Schick T, Dwivedi-Yu J, Dessì R, et al. Toolformer: Language Models Can Teach Themselves to Use Tools[C]// NeurIPS. 2023.",
    "OpenAI. GPT-4 Technical Report[R/OL]. (2023-03-15). https://arxiv.org/abs/2303.08774.",
    "DeepSeek-AI. DeepSeek-V2: A Strong, Economical, and Efficient Mixture-of-Experts Language Model[R/OL]. (2024-05-07). https://arxiv.org/abs/2405.04434.",
    "Zhihao Jiang, Hongyu Li, et al. A Survey on Large Language Model based Autonomous Agents[J]. arXiv preprint, 2024.",
    "Electron. Electron Documentation[EB/OL]. (2026). https://www.electronjs.org/docs.",
    "MySQL. MySQL 8.0 Reference Manual[EB/OL]. (2026). https://dev.mysql.com/doc/refman/8.0/en.",
    "Oracle. MySQL NDB Cluster and Performance Schema Documentation[EB/OL]. (2026). https://dev.mysql.com/doc.",
    "DBeaver Community. DBeaver Documentation[EB/OL]. (2026). https://dbeaver.io/docs.",
  ];
  refs.forEach((ref, i) => {
    children.push(new Paragraph({
      alignment: AlignmentType.LEFT,
      indent: { left: 480, hanging: 480 },
      spacing: { line: 360, after: 60 },
      children: [new TextRun({ text: `[${i + 1}] ${ref}`, size: 21, font: FONT_SUN })],
    }));
  });

  return children;
}

module.exports = { buildBody, threeLineTable, tableCaption };
