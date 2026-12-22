import { roomRuleText } from '../../data/headroomBands.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { Unbroken } from './Unbroken.tsx'

export function RoomRule() {
  return (
    <ReadAs text="the room under a line is about 100% divided by its load">
      <Unbroken>{roomRuleText}</Unbroken>
    </ReadAs>
  )
}
