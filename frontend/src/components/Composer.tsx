import { useState, type ChangeEvent, type FormEvent } from 'react'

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
    setText(event.target.value)
    onTyping(event.target.value.trim().length > 0)
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <textarea
        aria-label="Сообщение"
        disabled={disabled}
        maxLength={1200}
        onChange={handleChange}
        placeholder={disabled ? 'Сначала найдите собеседника' : 'Напишите что-нибудь живое...'}
        rows={1}
        value={text}
      />
      <button disabled={disabled || !text.trim()} type="submit">
        Отправить
      </button>
    </form>
  )
}
