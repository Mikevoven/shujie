import { sections } from '../data/sections.js'
import { parseNode } from './parseContent.js'

const nodeIndex = new Map()
const parsedCache = new Map()

for (const section of sections) {
  for (const book of section.books) {
    for (const chapter of book.chapters) {
      for (const node of chapter.nodes) {
        nodeIndex.set(node.id, { section, book, chapter, node })
      }
    }
  }
}

export function findNode(nodeId) {
  return nodeIndex.get(nodeId)
}

export function getNodeContent(nodeId) {
  const entry = nodeIndex.get(nodeId)
  if (!entry || !entry.node.source) return null
  if (!parsedCache.has(nodeId)) {
    parsedCache.set(
      nodeId,
      parseNode(entry.node.source, {
        nodeId,
        nodeTitle: entry.node.title,
        chapterTitle: entry.chapter.title,
        bookTitle: entry.book.title,
        sectionId: entry.section.id,
        bookId: entry.book.id,
      }),
    )
  }
  return parsedCache.get(nodeId)
}

export function findProblem(problemId) {
  for (const [nodeId, entry] of nodeIndex) {
    if (!entry.node.source) continue
    const content = getNodeContent(nodeId)
    const hit = content.problems.find((p) => p.id === problemId)
    if (hit) return hit
  }
  return null
}
