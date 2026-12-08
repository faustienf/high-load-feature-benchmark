export type GridPosition = {
  row: number
  column: number
}

export type GridSize = {
  rows: number
  columns: number
}

export type GridKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End'

const gridKeys: ReadonlySet<string> = new Set<GridKey>([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
])

export function isGridKey(key: string): key is GridKey {
  return gridKeys.has(key)
}

type IsFocusable = (position: GridPosition) => boolean

function indexesFrom(start: number, step: number, length: number) {
  const indexes: number[] = []
  for (let index = start; index >= 0 && index < length; index += step) indexes.push(index)
  return indexes
}

function alongRow(from: GridPosition, step: number, size: GridSize, isFocusable: IsFocusable) {
  const column = indexesFrom(from.column + step, step, size.columns).find((each) =>
    isFocusable({ row: from.row, column: each }),
  )
  return column === undefined ? from : { row: from.row, column }
}

function acrossRows(from: GridPosition, step: number, size: GridSize, isFocusable: IsFocusable) {
  const row = indexesFrom(from.row + step, step, size.rows).find((each) =>
    isFocusable({ row: each, column: from.column }),
  )
  return row === undefined ? from : { row, column: from.column }
}

function rowEnd(from: GridPosition, step: number, size: GridSize, isFocusable: IsFocusable) {
  const start = step > 0 ? size.columns - 1 : 0
  const column = indexesFrom(start, -step, size.columns).find((each) =>
    isFocusable({ row: from.row, column: each }),
  )
  return column === undefined ? from : { row: from.row, column }
}

export function stepInGrid(
  from: GridPosition,
  key: GridKey,
  size: GridSize,
  isFocusable: IsFocusable,
): GridPosition {
  switch (key) {
    case 'ArrowLeft':
      return alongRow(from, -1, size, isFocusable)
    case 'ArrowRight':
      return alongRow(from, 1, size, isFocusable)
    case 'ArrowUp':
      return acrossRows(from, -1, size, isFocusable)
    case 'ArrowDown':
      return acrossRows(from, 1, size, isFocusable)
    case 'Home':
      return rowEnd(from, -1, size, isFocusable)
    case 'End':
      return rowEnd(from, 1, size, isFocusable)
  }
}

export function firstFocusable(size: GridSize, isFocusable: IsFocusable): GridPosition | null {
  for (let row = 0; row < size.rows; row += 1) {
    for (let column = 0; column < size.columns; column += 1) {
      if (isFocusable({ row, column })) return { row, column }
    }
  }
  return null
}
