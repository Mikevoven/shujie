// 教材书目与章节目录（页码依据讲义 必修一.toc）
// node.source：该节的讲义 Markdown 原文（?raw 导入），由 tools/convert-tex/convert.mjs 从 LaTeX 讲义生成。
import ch0s1 from './bixiu1/ch0/s1.md?raw'
import ch0s2 from './bixiu1/ch0/s2.md?raw'
import ch0s3 from './bixiu1/ch0/s3.md?raw'
import ch1s1 from './bixiu1/ch1/s1.md?raw'
import ch1s2 from './bixiu1/ch1/s2.md?raw'
import ch1s3 from './bixiu1/ch1/s3.md?raw'
import ch1s4 from './bixiu1/ch1/s4.md?raw'
import ch1s5 from './bixiu1/ch1/s5.md?raw'
import ch1s6 from './bixiu1/ch1/s6.md?raw'
import ch2s1 from './bixiu1/ch2/s1.md?raw'
import ch2s2 from './bixiu1/ch2/s2.md?raw'
import ch2s3 from './bixiu1/ch2/s3.md?raw'
import ch3s1 from './bixiu1/ch3/s1.md?raw'
import ch3s2 from './bixiu1/ch3/s2.md?raw'
import ch3s3 from './bixiu1/ch3/s3.md?raw'
import ch3s4 from './bixiu1/ch3/s4.md?raw'
import ch3s5 from './bixiu1/ch3/s5.md?raw'
import ch3s6 from './bixiu1/ch3/s6.md?raw'
import ch3s7 from './bixiu1/ch3/s7.md?raw'
import ch4s1 from './bixiu1/ch4/s1.md?raw'
import ch4s2 from './bixiu1/ch4/s2.md?raw'
import ch4s3 from './bixiu1/ch4/s3.md?raw'
import ch4s4 from './bixiu1/ch4/s4.md?raw'
import ch4s5 from './bixiu1/ch4/s5.md?raw'
import ch4s6 from './bixiu1/ch4/s6.md?raw'
import ch4s7 from './bixiu1/ch4/s7.md?raw'
import ch5s1 from './bixiu1/ch5/s1.md?raw'
import ch5s2 from './bixiu1/ch5/s2.md?raw'
import ch5s3 from './bixiu1/ch5/s3.md?raw'
import ch5s4 from './bixiu1/ch5/s4.md?raw'
import ch5s5 from './bixiu1/ch5/s5.md?raw'
import ch5s6 from './bixiu1/ch5/s6.md?raw'
import ch5s7 from './bixiu1/ch5/s7.md?raw'
import ch5s8 from './bixiu1/ch5/s8.md?raw'
import ch5s9 from './bixiu1/ch5/s9.md?raw'
import ch5s10 from './bixiu1/ch5/s10.md?raw'

export const bixiu1 = {
  id: 'bixiu1',
  title: '必修一',
  chapters: [
    {
      id: 'ch0',
      title: '第 0 章 初升高衔接知识与方法',
      page: 1,
      nodes: [
        { id: 'ch0-s1', title: '0.1 因式分解', page: 1, source: ch0s1 },
        { id: 'ch0-s2', title: '0.2 一元二次方程和韦达定理、一元二次不等式', page: 7, source: ch0s2 },
        { id: 'ch0-s3', title: '0.3 一元二次方程根的分布', page: 11, source: ch0s3 },
      ],
    },
    {
      id: 'ch1',
      title: '第 1 章 集合与常用逻辑用语',
      page: 13,
      nodes: [
        { id: 'ch1-s1', title: '1.1 集合的概念', page: 13, source: ch1s1 },
        { id: 'ch1-s2', title: '1.2 集合间的基本关系', page: 21, source: ch1s2 },
        { id: 'ch1-s3', title: '1.3 集合的基本运算', page: 30, source: ch1s3 },
        { id: 'ch1-s4', title: '1.4 微专题1：集合新定义问题', page: 41, source: ch1s4 },
        { id: 'ch1-s5', title: '1.5 充分条件与必要条件', page: 46, source: ch1s5 },
        { id: 'ch1-s6', title: '1.6 全称量词与存在量词', page: 55, source: ch1s6 },
      ],
    },
    {
      id: 'ch2',
      title: '第 2 章 一元二次函数、方程和不等式',
      page: 63,
      nodes: [
        { id: 'ch2-s1', title: '2.1 等式性质与不等式性质', page: 63, source: ch2s1 },
        { id: 'ch2-s2', title: '2.2 基本不等式', page: 72, source: ch2s2 },
        { id: 'ch2-s3', title: '2.3 二次函数与一元二次方程、不等式', page: 88, source: ch2s3 },
      ],
    },
    {
      id: 'ch3',
      title: '第 3 章 函数的概念与性质',
      page: 98,
      nodes: [
        { id: 'ch3-s1', title: '3.1 函数的概念', page: 98, source: ch3s1 },
        { id: 'ch3-s2', title: '3.2 函数的表示法', page: 109, source: ch3s2 },
        { id: 'ch3-s3', title: '3.3 单调性与最大（小）值', page: 125, source: ch3s3 },
        { id: 'ch3-s4', title: '3.4 奇偶性', page: 138, source: ch3s4 },
        { id: 'ch3-s5', title: '3.5 微专题2：函数拔高题型', page: 155, source: ch3s5 },
        { id: 'ch3-s6', title: '3.6 幂函数', page: 164, source: ch3s6 },
        { id: 'ch3-s7', title: '3.7 函数的应用（一）', page: 173, source: ch3s7 },
      ],
    },
    {
      id: 'ch4',
      title: '第 4 章 指数函数与对数函数',
      page: 179,
      nodes: [
        { id: 'ch4-s1', title: '4.1 指数', page: 179, source: ch4s1 },
        { id: 'ch4-s2', title: '4.2 指数函数', page: 186, source: ch4s2 },
        { id: 'ch4-s3', title: '4.3 对数', page: 197, source: ch4s3 },
        { id: 'ch4-s4', title: '4.4 对数函数', page: 206, source: ch4s4 },
        { id: 'ch4-s5', title: '4.5 微专题3：指数、对数的常见重要“丑函数”', page: 219, source: ch4s5 },
        { id: 'ch4-s6', title: '4.6 函数的零点与方程的解', page: 228, source: ch4s6 },
        { id: 'ch4-s7', title: '4.7 函数模型的应用', page: 245, source: ch4s7 },
      ],
    },
    {
      id: 'ch5',
      title: '第 5 章 三角函数',
      page: 251,
      nodes: [
        { id: 'ch5-s1', title: '5.1 任意角和弧度制', page: 251, source: ch5s1 },
        { id: 'ch5-s2', title: '5.2 三角函数的概念', page: 262, source: ch5s2 },
        { id: 'ch5-s3', title: '5.3 诱导公式', page: 272, source: ch5s3 },
        { id: 'ch5-s4', title: '5.4 正弦函数、余弦函数的图象与性质', page: 278, source: ch5s4 },
        { id: 'ch5-s5', title: '5.5 正切函数的性质与图象', page: 289, source: ch5s5 },
        { id: 'ch5-s6', title: '5.6 两角和与差的正弦、余弦和正切公式', page: 297, source: ch5s6 },
        { id: 'ch5-s7', title: '5.7 简单的三角恒等变换', page: 311, source: ch5s7 },
        { id: 'ch5-s8', title: '5.8 微专题4：三大统一思想——角度、名称、次数', page: 316, source: ch5s8 },
        { id: 'ch5-s9', title: '5.9 函数 y = A sin(ωx + φ)', page: 321, source: ch5s9 },
        { id: 'ch5-s10', title: '5.10 三角函数的应用', page: 333, source: ch5s10 },
      ],
    },
  ],
}

export const emptyBook = (id, title) => ({ id, title, chapters: [] })
