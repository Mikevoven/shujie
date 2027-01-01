# 数阶 · 高中数学学习平台

面向班级学生的数学学习网站。当前为**阶段 0（源码工程重建）+ 必修一全册内容上线**的成果：由上一版单文件 `index.html` 还原为可维护的 Vite + React 源码工程；《必修一讲义》第 0–5 章共 36 节全部上线（第 0 章人工整理，含答案/解析与交互演示；第 1–5 章由 LaTeX 讲义经转换脚本自动导入，含 254 张插图）。

## 快速开始

```powershell
npm install        # 首次安装依赖
npm run dev        # 本地开发：http://localhost:5173
npm run build      # 构建：生成 dist/index.html + dist/figures/
npm run preview    # 预览构建产物：http://localhost:4173
npm run content:convert   # 从《必修一讲义》LaTeX 重新生成 ch1–ch5 的 Markdown 与插图（见下）
```

- 登录页目前仍是原型阶段的本地演示账号（由原 `index.html` 原样保留，见于 `src/auth/AuthContext.jsx`），正式账号体系排在阶段 2。
- 构建产物为 `dist/index.html`（CSS/JS/KaTeX 字体内联，约 4.5 MB）**加上 `dist/figures/`**（254 张讲义插图 PNG，约 2.6 MB）。部署时两者要一起放上去；本地双击 `dist/index.html` 也能看（图片走相对路径 `./figures/…`）。

## 目录结构

```
数阶/
├─ index.html                  Vite 入口
├─ vite.config.js              React + vite-plugin-singlefile
├─ package.json
├─ public/
│  ├─ favicon.svg
│  └─ figures/ch1…ch5/*.png    讲义插图（由 PDF 转成，构建时原样复制到 dist/figures）
├─ reference/                  上一版交付物（original-index.html）与原应用样式（app.css），仅供对照
├─ docs/screenshots/           无头 Chrome 自测截图（第 0 章、全册代表页面、详情页、手机端）
├─ tools/convert-tex/
│  ├─ convert.mjs              LaTeX 讲义 → 网站 Markdown + 插图的转换器
│  ├─ report.json              最近一次转换的统计/告警/KaTeX 校验结果
│  └─ check-result.json        最近一次全量页面自测的逐节记录
└─ src/
   ├─ main.jsx                 引入 KaTeX / JSXGraph / 应用样式
   ├─ App.jsx                  路由（HashRouter）：/login、/、/section/:s/:b/:n、/problem/:id
   ├─ auth/AuthContext.jsx     登录态（原型：前端演示账号，待阶段 2 替换）
   ├─ data/sections.js         四大板块：同步讲义 / 一轮复习 / 联赛 / 高考真题
   ├─ content/
   │  ├─ books.js              教材书目与章节目录（必修一 ch0–ch5 共 36 节，全部挂 source）
   │  └─ bixiu1/ch0…ch5/s*.md  36 节讲义（正文 + 例题 + 解析 + 练习；ch0 人工整理，ch1–ch5 自动生成）
   ├─ lib/
   │  ├─ parseContent.js       讲义 Markdown 解析器（见下）
   │  └─ content.js            节点/题目索引
   ├─ components/
   │  ├─ AppShell.jsx         顶栏 + 路由守卫
   │  ├─ BrandMark.jsx / SectionIconView.jsx
   │  ├─ MathContent.jsx       react-markdown + remark-gfm + remark-math + rehype-katex
   │  ├─ DemoRenderer.jsx      演示块解析、懒加载、进入视口才初始化
   │  └─ ProblemCard.jsx       题目卡片（例 1 / 练习 1 徽标、题型标题、难度、跳题目/解析）
   ├─ pages/
   │  ├─ LoginPage.jsx / HomePage.jsx
   │  ├─ SectionPage.jsx       侧边目录 + 讲义正文 + 题目卡片
   │  └─ ProblemDetail.jsx     题目 / 选项 / 答案 / 解析（无解析时显示占位提示）
   ├─ demos/
   │  ├─ JSXGraphDemo.jsx      2D 演示（5 个预设）
   │  ├─ MathBoxDemo.jsx       3D 演示（圆锥、旋转抛物面）
   │  └─ SolidGeometryDemo.jsx 3D 演示（外接/内切/棱切球、正方体截面）
   └─ styles/
      ├─ app.css               原应用样式（原样迁移）
      ├─ jsxgraph.css          从 jsxgraph 包复制的样式
      └─ lecture.css           讲义正文排版、例题/练习徽标、插图与「暂无解析」占位样式
```

## 内容现状（必修一，按 `必修一.toc` 目录与页码）

| 章 | 节点 | 节数 | 例题 | 练习 | 带答案解析 | 插图 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 第 0 章 | 0.1–0.3 | 3 | 15 | 13 | 28 | 0 | 人工整理：讲解 + 答案 + 分步解析 + 4 个交互演示 |
| 第 1 章 集合与常用逻辑用语 | 1.1–1.6 | 6 | 72 | 89 | 9 | 19 | 1.1 的 9 处解答来自讲义注释掉的 `solution` 环境 |
| 第 2 章 一元二次函数、方程和不等式 | 2.1–2.3 | 3 | 72 | 58 | 15 | 16 | 2.3 的 15 处解析来自讲义注释掉的「解/解析/答案」草稿 |
| 第 3 章 函数的概念与性质 | 3.1–3.7 | 7 | 127 | 115 | 0 | 79 | 含微专题2 |
| 第 4 章 指数函数与对数函数 | 4.1–4.7 | 7 | 123 | 110 | 1 | 82 | 含微专题3、零点、函数模型；4.4 恢复 1 处答案 |
| 第 5 章 三角函数 | 5.1–5.10 | 10 | 140 | 169 | 0 | 58 | 含微专题4、y=A sin(ωx+φ)、三角函数应用 |
| **合计** | | **33** | **534** | **541** | **25** | **254** | 第 1–5 章共 1075 题 |

**关于答案与解析（重要）**：讲义文档类选项为 `result=noanswer`，原稿本身几乎不附答案——例题只留空、练习只留题干。转换器只能恢复作者用 `%` 注释掉的现成解答（1.1 的 9 个 `\begin{solution}`、2.3 的 15 段草稿、4.4 的 1 条答案），因此第 1–5 章中 **25 题有答案解析，其余 1050 题没有**。网站上的处理：

- 卡片右下角链接按 `hasSolution` 显示「查看答案与解析 →」或「查看题目 →」；
- 详情页无解析时显示「答案与解析」块 + 灰色占位提示「本题暂无参考答案与解析，可先独立完成，后续会陆续补充。」；
- 题目标题由题干自动判断（含「（多选）」→ 多选题；含「（ ）」→ 选择题；含 `______` → 填空题；否则例题叫「例题讲解」、练习叫「解答题」），详情页标题、卡片标题都取它。

## 第 1–5 章的自动导入（tools/convert-tex）

```powershell
npm run content:convert                      # 转全部 33 节 + 渲染插图
node tools/convert-tex/convert.mjs --only ch1   # 只转第 1 章
node tools/convert-tex/convert.mjs --no-figures # 只转 Markdown，不动图片
```

- 源目录默认 `C:/Users/19651/Desktop/教学/必修一讲义/tex`（可用环境变量 `TEX_DIR` 覆盖），图片源在该目录的上级 `images/第N章/*.pdf`；插图为 `pdftoppm -png -r 144`（TeX Live 自带）转出的 PNG，输出到 `public/figures/chN/`。
- 输出与第 0 章同一套规范：`## 知识梳理 / 本节核心题型 / 强化训练`、`### 知识点/A 组…`、`#### 1.…`、`> **注意**`/`> **命题**`/`> **证明**` 引用框、Markdown 表格、`:::problem kind="example|exercise"` 题目围栏（题干 → `:::answer` → `:::analysis`）。题干里的 `\paren` 转「（　　）」、`\fillin` 转下划线、`tasks` 选项按 A/B/C/D 排成四段（非选择题的 tasks 和 `enumerate` 转「（1）（2）…」）。
- 讲义里作者用注释掉的方式写的解答（`% \begin{solution}…`、`% \textbf{解析：}…`、`% \paragraph*{答案：}…`）会在预处理阶段恢复成 `\begin{solution}` 并挂到其前面的题目上（答案/解析按「答案：」「解析：/解：」前缀拆段）。
- 正文里的插图 `\includegraphics{images/第N章/x.pdf}` → `![图](./figures/chN/x.png)`，路径里带图号 / 宽度不保留；`figure` 的 `\caption` 转成图片下方斜体说明。
- 转完会做两件事：① 用 KaTeX 逐个公式编译校验（`report.json` 里 `katexErrors` 应为空）；② 核对每节的例题/练习数与源文件 `\begin{example}/\begin{exercise}` 数量一致。
- 讲义约定与特殊处理（后续改讲义时留意）：`\rtc/\ltc` → `\substack` 推不出符号；`\parallelogram` → ▱；`\ding{172…}` → ①②③…；`\text{…$x$…}` 拆成 `\text{…}x\text{…}`；`align*` 里的 `\intertext` 拆成一行 `\text`；个别节用简写 `\tasks(4)` 代替 `\begin{tasks}`；表格的 `\multicolumn/\multirow` 只保留内容单元格（不合并），单元格内竖线转 `\vert`/`\|`。

**已知排版取舍**：复杂表格（合并单元格、`minipage` 里的多条说明）转成普通表格后丢失合并效果、内容挤进一格；`\ref{fig:…}` 图号引用被去掉（会显示成「如图 ，」这类痕迹）；讲义里用 `\vspace{2cm}` 留的答题空白不保留。个别题目仍可能有转换瑕疵，发现后直接改对应 `src/content/bixiu1/ch*/s*.md` 或回头修 `convert.mjs` 再转。

## 第 0 章已录入内容（对应《必修一讲义》Chapter00.tex）

| 节点 | 讲解 | 例题 | 练习 | 交互演示 |
| --- | --- | --- | --- | --- |
| 0.1 因式分解 | 5 种方法 + 二次函数三种形式 | 6 道（双重根式、十字相乘、配方、求根公式、试根法、求解析式） | 3 道 | `quadratic` ×2 |
| 0.2 一元二次方程和韦达定理、一元二次不等式 | 韦达定理与 5 个变形、不等式三步法 + Δ 三种情况表 | 6 道（含参不等式等） | 6 道 | `inequality` |
| 0.3 一元二次方程根的分布 | 读条件、根的分布条件表、方法总结 | 3 道 | 4 道 | `root-location` |

第 0 章每道题都给出了**答案 + 分步解析**（讲义原稿仅为留白练习，解析为新写并已逐题验算）；3 个演示均为新增：`inequality`、`root-location` 为本次新写的 JSXGraph 预设，`quadratic` 增加了 `bounds` 视野覆盖参数。

**勘误说明**：讲义原稿中 0.1 例 2 第（5）小题与强化训练第 2 题第（5）小题的 $x^3$ 经核验无法与其余各项配成两个一次因式之积，应为 $x^2$ 的排印笔误，网站按 $x^2$ 收录，并在 0.1 节例 2 后附了勘误说明。如讲义后续修订，请同步改 `s1.md`。

## 内容写作规范（新增/手改一节讲义时照此书写）

每节一个 `.md` 文件，放在 `src/content/bixiu1/chN/`，在 `src/content/books.js` 对应节点上 `source: md原文` 即可（手动新增节点时）。

1. 普通 Markdown 直接写：`## 方法一：…` 是讲解小标题（`##` 带左侧蓝条、`###`/`####` 为次级标题），`>` 引用块渲染为琥珀色「注意/提示」框，`| 表格 |` 正常渲染，公式用 `$…$`（行内）与 `$$…$$`（块级，须单独成块，前后空行）。
2. 题目用自定义围栏（`例子` 与 `练习` 用同一个语法，`kind` 区分）：

```markdown
:::problem kind="example" title="化简双重根式" difficulty="1" tags="双重根式,化简"
题干……

:::answer
答案……

:::analysis
解析（可含 ```demo 块）……

:::
```

- `kind`：`example`（自动编号「例 1、例 2…」）或 `exercise`（「练习 1、练习 2…」）。
- `title`/`difficulty`/`tags` 可省略：省略时标题按题干自动判断题型、难度默认 2 星、无标签。`hasSolution` 由是否有答案/解析自动得出。
- 题目 id 自动生成：`ch0-s1-ex1`（例 1）、`ch0-s1-pr1`（练习 1），详情页路由 `#/problem/ch0-s1-ex1`。

3. 交互演示用 ```` ```demo ```` 代码块，内容为 JSON：

```json
{"engine":"jsxgraph","preset":"inequality","params":{"a":1,"b":-2,"c":-3},"caption":"拖动 a、b、c 观察解集"}
```

- `engine`：`jsxgraph`（2D）、`mathbox` / `solid-3d`（3D）。
- 可用 `preset`：
  - `jsxgraph`：`quadratic`（a、b、c 滑块，可选 `bounds` 覆盖视野）、`inequality`（抛物线 + 两根 + 解集）、`root-location`（b、c、m、n 滑块，判断两根与区间的位置关系）、`number-line`、`trig-transform`（原版保留）。
  - `mathbox`：`cone`（r、l 滑块）、`paraboloid`（a、level 滑块）。
  - `solid-3d`：`params: {a, s, mode}`，`mode` 取 `circum` / `inscribed` / `edge`。

4. 表格单元格内的公式**不要出现裸 `|` 字符**（如 `\middle|`），会截断表格列；请用 `\mid`（自动转换器已把单元格内竖线转成 `\vert`）。

## 与上一版 `index.html` 的差异

- 源码化：拆分为 `pages / components / demos / lib / content / styles`，`npm run dev` 可实时修改；内容从写死在 bundle 中改为 `src/content/**/*.md`（`?raw` 导入，构建时内联）。
- 新增 `remark-gfm`（支持表格）、`lecture.css`、卡片「例 1 / 练习 1」徽标、可读题目 id、题干题型判断、无解析题目占位、讲义插图与样式。
- 移除了上一版里与教材无关的 6 道占位示例题（p001–p006）；登录、首页、板块结构、兼容旧题的 `options` 渲染逻辑保留。
- 构建产物从纯单文件变为 `dist/index.html`（约 4.5 MB，gzip 约 1.75 MB）+ `dist/figures/`（254 张 PNG，约 2.6 MB）。

## 自测记录

用本机 Chrome（无头模式）实际打开构建产物验证（36 节全量，逐节记录见 `tools/convert-tex/check-result.json`）：

- 36 节页面题目卡片共 1103 张（第 0 章 28 + 第 1–5 章 1075），`katex-error` 0，坏图 0，桌面与 390 px 手机视口均无横向溢出，控制台/页面报错 0；
- 转换器 KaTeX 逐个公式编译校验 0 错误，33 节例题/练习数与源文件完全一致（534 + 541）；
- 题目详情页：有解析的（如 `#/problem/ch1-s1-pr1`、`#/problem/ch2-s3-ex3`）正常显示题目/答案/解析；无解析的（如 `#/problem/ch1-s2-pr1`）显示占位提示「本题暂无参考答案与解析…」；
- 第 0 章 4 个 JSXGraph 演示仍正常挂载并输出结论；第 2 章 2.3 被恢复的解析（含解法 1/2 与配图）渲染正常；
- 截图见 `docs/screenshots/`（`full-*.png` 为全册代表页面，`detail-*.png` 为详情页，`s*-*.png` 为第 0 章）。

## 后续阶段（按优先级）

1. **补答案与解析**：第 1–5 章 1050 题目前无解析，可分批补写（人工或借助工具），写入对应 `:::answer`/`:::analysis` 或直接写进讲义后再转换。
2. **账号与后端**：PocketBase（或 CloudBase）建表、班级邀请码 + 名单登录、移除前端写死账号（阶段 2）。
3. **学习进度**：节点完成状态、继续学习、答题判定、错题本、教师看板（阶段 3）。
4. **部署上线**：轻量服务器 + Nginx + HTTPS + 备份，部署 `dist/index.html` 与 `dist/figures/`（阶段 4）；`public/figures` 可改为对象存储/图床以便后续缓存优化。
