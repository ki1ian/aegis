import type { AgentRow, Squad, SquadRow } from '../agents/rows.ts'

/** All sizes are in rem. */
export const CELL_HEIGHT = 4.25
const CELL_MIN_WIDTH = 6.5
/** The name of a squad, above its agents. */
export const TITLE_HEIGHT = 1.75
const GAP = 0.5

/** A narrower region has no room for its title. */
const REGION_MIN_COLUMNS = 2
/** More sub-agents than this continue in the next row. */
const SUB_AGENTS_PER_ROW = 5

export interface Place {
  key: string
  /** The middle of the sign. */
  x: number
  y: number
  /** Whether links lead down from here, so that the name has to stand above the sign. */
  leads: boolean
}

export interface Region extends Box {
  row: SquadRow
  /** Row by row, from left to right. */
  places: Place[]
}

export interface MapLayout {
  regions: Region[]
  cellWidth: number
  height: number
}

/** A rectangle by its left upper corner. */
interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Agents on a grid, counted in cells. */
interface Block {
  width: number
  height: number
  cells: { key: string; column: number; row: number; leads: boolean }[]
}

/**
 * Gives every agent a place on the map. The same agents always get the same places, and a change of
 * state moves nobody. Each squad is a region, and sub-agents stand below the agent they work for.
 */
export function layoutMap(squads: Squad[], width: number): MapLayout {
  const columns = Math.max(
    REGION_MIN_COLUMNS,
    Math.floor(width / CELL_MIN_WIDTH),
  )
  const cellWidth = Math.max(width / columns, CELL_MIN_WIDTH)

  const families = squads.map((squad) =>
    squad.families.map((family) => familyBlock(family, columns)),
  )

  // Wide regions are low, but fewer fit side by side. This takes what makes the lowest map.
  let best = arrange(families, columns, columns)
  for (let widest = columns - 1; widest >= REGION_MIN_COLUMNS; widest--) {
    const other = arrange(families, columns, widest)
    if (other.height < best.height) best = other
  }

  return {
    cellWidth,
    height: best.height,
    regions: best.regions.map(({ block, x, y, width, height }, index) => {
      // A small squad stands in the middle of its region.
      const left = x + (width - block.width) / 2
      return {
        row: squads[index].row,
        x: x * cellWidth + GAP / 2,
        y: y + GAP / 2,
        width: width * cellWidth - GAP,
        height: height - GAP,
        places: block.cells
          .toSorted((a, b) => a.row - b.row || a.column - b.column)
          .map(({ key, column, row, leads }) => ({
            key,
            x: (left + column + 0.5) * cellWidth,
            y: y + GAP / 2 + TITLE_HEIGHT + (row + 0.5) * CELL_HEIGHT,
            leads,
          })),
      }
    }),
  }
}

/** Places the squads, each as a region of at most this width. */
function arrange(squads: Block[][], columns: number, widest: number) {
  const blocks = squads.map((families) => {
    // A family is never squeezed, because its links would lie on top of each other.
    return pack(
      families,
      Math.max(widest, ...families.map(({ width }) => width)),
    )
  })
  const boxes = blocks.map(({ width, height }) => ({
    width: Math.max(width, REGION_MIN_COLUMNS),
    height: TITLE_HEIGHT + height * CELL_HEIGHT + GAP,
  }))
  const { places, height } = stack(boxes, columns)
  return {
    height,
    regions: blocks.map((block, index) => ({
      block,
      ...boxes[index],
      ...places[index],
    })),
  }
}

/** An agent, and in rows below it the agents that work for it. */
function familyBlock([head, ...rest]: AgentRow[], columns: number): Block {
  const { key } = head.agent
  if (rest.length === 0) {
    const cells = [{ key, column: 0, row: 0, leads: false }]
    return { width: 1, height: 1, cells }
  }

  const children: AgentRow[][] = []
  for (const row of rest) {
    if (row.depth === head.depth + 1) children.push([row])
    else children.at(-1)!.push(row)
  }
  const most = Math.min(columns, SUB_AGENTS_PER_ROW)
  // Whoever has sub-agents of their own comes last, where no other link has to pass them.
  children.sort((a, b) => Number(a.length > 1) - Number(b.length > 1))
  const rows = inRows(
    children.map((child) => familyBlock(child, columns)),
    most,
  )
  const width = Math.max(...rows.map(widthOf))

  let row = 1
  let before = NaN
  const cells: Block['cells'] = [
    { key, column: (width - 1) / 2, row: 0, leads: true },
  ]
  for (const blocks of rows) {
    const own = widthOf(blocks)
    let column = (width - own) / 2
    // Half a cell to the side, a link passes between two agents of the row above, not behind one.
    if (own % 2 === before % 2 && own < width) column += 0.5
    before = own
    for (const block of blocks) {
      cells.push(...moved(block, column, row))
      column += block.width
    }
    row += Math.max(...blocks.map(({ height }) => height))
  }
  return { width, height: row, cells }
}

const widthOf = (blocks: Block[]) =>
  blocks.reduce((sum, { width }) => sum + width, 0)

/** Every second row is one cell shorter, so that its agents stand between those above. */
function inRows(blocks: Block[], most: number) {
  const rows: Block[][] = []
  for (const block of blocks) {
    const room = rows.length % 2 === 1 ? most : most - 1
    const last = rows.at(-1)
    if (last && widthOf(last) + block.width <= room) last.push(block)
    else rows.push([block])
  }
  return rows
}

const moved = ({ cells }: Block, columns: number, rows: number) =>
  cells.map((cell) => ({
    ...cell,
    column: cell.column + columns,
    row: cell.row + rows,
  }))

/** Puts the families of a squad together. */
function pack(blocks: Block[], columns: number): Block {
  const { places, height } = stack(blocks, columns)
  return {
    height,
    width: Math.max(...places.map(({ x }, i) => x + blocks[i].width)),
    cells: places.flatMap(({ x, y }, i) => moved(blocks[i], x, y)),
  }
}

/** Puts each box as high as possible, and there as far left as possible. */
function stack(boxes: { width: number; height: number }[], columns: number) {
  const filled = Array<number>(columns).fill(0)
  const places = boxes.map(({ width, height }) => {
    let x = 0
    let y = Infinity
    for (let start = 0; start + width <= columns; start++) {
      const top = Math.max(...filled.slice(start, start + width))
      if (top < y) [x, y] = [start, top]
    }
    filled.fill(y + height, x, x + width)
    return { x, y }
  })
  return { places, height: Math.max(0, ...filled) }
}
