import { bixiu1, emptyBook } from '../content/books.js'

export const sections = [
  {
    id: 'sync',
    title: '同步讲义',
    subtitle: '教材同步 · 逐节精讲',
    description: '按必修与选修教材顺序编排，覆盖概念、方法与微专题。',
    icon: 'book',
    tone: 'tone-blue',
    books: [
      bixiu1,
      emptyBook('bixiu2', '必修二'),
      emptyBook('xuanxiu1', '选修一'),
      emptyBook('xuanxiu2', '选修二'),
      emptyBook('xuanxiu3', '选修三'),
    ],
  },
  {
    id: 'review',
    title: '一轮复习讲义',
    subtitle: '系统梳理 · 夯实基础',
    description: '按知识板块全面回顾，构建完整的高中数学知识体系。',
    icon: 'review',
    tone: 'tone-teal',
    books: [],
  },
  {
    id: 'league',
    title: '高中数学联赛',
    subtitle: '竞赛拓展 · 思维进阶',
    description: '面向联赛的能力训练，聚焦代数、几何与组合的经典方法。',
    icon: 'trophy',
    tone: 'tone-amber',
    books: [],
  },
  {
    id: 'gaokao',
    title: '高考真题',
    subtitle: '真题演练 · 命题洞察',
    description: '按年份与专题整理高考真题，配合解析与交互演示。',
    icon: 'exam',
    tone: 'tone-violet',
    books: [],
  },
]

export function getSection(sectionId) {
  return sections.find((s) => s.id === sectionId)
}

export function getBook(section, bookId) {
  if (!section || !bookId) return undefined
  return section.books.find((b) => b.id === bookId)
}
