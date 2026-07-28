import { useState, type ChangeEvent, type FormEvent } from 'react'

import { MESSAGE_MAX_LENGTH } from '../lib/limits'

interface ComposerProps {
  disabled: boolean
  onSend: (text: string) => boolean
  onTyping: (isTyping: boolean) => void
}

export function Composer({ disabled, onSend, onTyping }: ComposerProps) {
  const [text, setText] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (onSend(text)) {
      setText('')
      onTyping(false)
    }
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const next = event.target.value.slice(0, MESSAGE_MAX_LENGTH)
    setText(next)
    onTyping(next.trim().length > 0)
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <textarea
        aria-label="Сообщение"
        disabled={disabled}
        maxLength={MESSAGE_MAX_LENGTH}
        onChange={handleChange}
        placeholder={disabled ? 'Сначала найдите собеседника' : 'Напишите что-нибудь живое...'}
        rows={1}
        value={text}
      />
      <div className="composer__side">
        <span className="composer__counter" aria-live="polite">
          {text.length}/{MESSAGE_MAX_LENGTH}
        </span>
        <button disabled={disabled || !text.trim()} type="submit">
          Отправить
        </button>
      </div>
    </form>
  )
}
