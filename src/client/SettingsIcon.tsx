import { IconMicrophoneOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'

/**
 * Settings navigation icon for the dsh-ears section.
 *
 * Uses the same microphone glyph as the composer voice-input button so the
 * section is recognisable at a glance, instead of the generic settings gear.
 */
export function EarsSettingsIcon() {
  return <IconMicrophoneOutlineRegular size={16} />
}
