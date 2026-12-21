import type { FilterId, LayoutId } from '@barengbooth/shared'
import { BACKGROUND_MAP, getTemplate, isTemplateCompatible } from './catalog'
import { todayLabel, textItemsFromTemplate, type EditorDoc, type EditorDynamicText } from './types'

export interface EditorDocSeed {
  layoutId: LayoutId
  backgroundId?: string
  templateId?: string | null
  borderId?: string | null
  filterId?: FilterId
  accent?: string
  dynamic?: Partial<EditorDynamicText>
  preserveDynamic?: EditorDynamicText
}

export function createInitialDoc(seed: EditorDocSeed): EditorDoc {
  const templateRaw = getTemplate(seed.templateId ?? null)
  const template =
    templateRaw && isTemplateCompatible(templateRaw, seed.layoutId) ? templateRaw : null
  const backgroundId =
    seed.backgroundId && BACKGROUND_MAP[seed.backgroundId] ? seed.backgroundId : 'original'
  const dynamic: EditorDynamicText = seed.preserveDynamic ?? {
    names: seed.dynamic?.names?.trim() || 'Kamu',
    date: seed.dynamic?.date?.trim() || todayLabel(),
    room: seed.dynamic?.room?.trim() || '',
    title: seed.dynamic?.title?.trim() || 'foto kita',
  }
  return {
    layoutId: seed.layoutId,
    backgroundId,
    customBackground: null,
    templateId: template?.id ?? null,
    borderId: seed.borderId ?? null,
    accent: seed.accent ?? template?.accent ?? '#ff6b5e',
    filterId: seed.filterId ?? 'original',
    filterAdjust: { brightness: 0, contrast: 0, saturation: 0, temperature: 0, vignette: 0 },
    textItems: template ? textItemsFromTemplate(template.texts) : [],
    stickers: [],
    crops: {},
    dynamic,
    backgroundMode: 'template',
    backdropId: null,
  }
}
