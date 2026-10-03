import { useState } from 'react'
import { PUSH_BODY_MAX, PUSH_TITLE_MAX, type PushText } from '../lib/push'

export interface PushDraft extends PushText {
  notify: boolean
}

/** Title and body inputs with counters, plus a preview of how the phone shows it. */
export function PushTextFields({ idPrefix, value, onChange }: { idPrefix: string; value: PushText; onChange: (next: PushText) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <label htmlFor={`${idPrefix}-title`} className="text-sm font-semibold text-ink">
          Title
        </label>
        <input
          id={`${idPrefix}-title`}
          type="text"
          value={value.title}
          maxLength={PUSH_TITLE_MAX}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          aria-describedby={`${idPrefix}-title-count`}
          className="mt-1 block w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
        />
        <p id={`${idPrefix}-title-count`} className="mt-1 text-xs tabular-nums text-ink-muted">
          {value.title.trim().length} / {PUSH_TITLE_MAX} characters
        </p>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-body`} className="text-sm font-semibold text-ink">
          Message
        </label>
        <textarea
          id={`${idPrefix}-body`}
          rows={3}
          value={value.body}
          maxLength={PUSH_BODY_MAX}
          onChange={(e) => onChange({ ...value, body: e.target.value })}
          aria-describedby={`${idPrefix}-body-count`}
          className="mt-1 block w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
        />
        <p id={`${idPrefix}-body-count`} className="mt-1 text-xs tabular-nums text-ink-muted">
          {value.body.trim().length} / {PUSH_BODY_MAX} characters
        </p>
      </div>
      <PushPreview text={value} />
    </div>
  )
}

/** Roughly what the phone's notification shade shows. */
export function PushPreview({ text }: { text: PushText }) {
  const title = text.title.trim()
  const body = text.body.trim()
  return (
    <figure>
      <figcaption className="text-xs font-semibold text-ink-muted">Preview on a phone</figcaption>
      <div className="mt-1 rounded-panel bg-ink p-3 text-surface">
        <p className="flex gap-2 text-xs text-surface">
          <span className="font-semibold">SmartEvac</span>
          <span>now</span>
        </p>
        <p className={`mt-1 text-sm font-semibold ${title ? '' : 'italic'}`}>{title || 'No title'}</p>
        <p className={`mt-1 whitespace-pre-line break-words text-sm ${body ? '' : 'italic'}`}>{body || 'No message'}</p>
      </div>
    </figure>
  )
}

/**
 * The push part of a confirm dialog. Keeps its own state (the dialog's content
 * is fixed when it opens) and reports every change through onChange, which
 * the caller keeps for the action to read when it runs. With a checkbox it
 * starts unchecked; without one the push is the point of the dialog.
 */
export function NotifyPhonesOption({ idPrefix, initial, withCheckbox, onChange }: { idPrefix: string; initial: PushDraft; withCheckbox: boolean; onChange: (next: PushDraft) => void }) {
  const [value, setValue] = useState<PushDraft>(initial)
  function update(next: PushDraft) {
    setValue(next)
    onChange(next)
  }
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
      {withCheckbox && (
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={value.notify}
            onChange={(e) => update({ ...value, notify: e.target.checked })}
            className="h-4 w-4 accent-ink"
          />
          Notify phones
        </label>
      )}
      {value.notify && <PushTextFields idPrefix={idPrefix} value={value} onChange={(text) => update({ ...value, ...text })} />}
    </div>
  )
}
