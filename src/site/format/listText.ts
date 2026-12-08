export type ListPart<Item> = {
  item: Item
  separator: string
}

function separatorAfter(index: number, count: number) {
  if (index >= count - 1) return ''
  return index === count - 2 ? ' and ' : ', '
}

export function listParts<Item>(items: readonly Item[]): ListPart<Item>[] {
  return items.map((item, index) => ({ item, separator: separatorAfter(index, items.length) }))
}

export function listText(items: readonly string[]) {
  return listParts(items)
    .map(({ item, separator }) => `${item}${separator}`)
    .join('')
}
