import { useEffect, useRef } from 'react'

import { Composer } from './Composer'
import { MessageList } from './MessageList'
import { StatusBar } from './StatusBar'

interface Message {
  id: string
  author: string
  text: string
  createdAt: string
}

interface ChatPanelProps {
  messages: Message[]
  partnerTyping: boolean
  status: 'idle' | 'searching' | 'paired'
  statusText: string
  onStart: () => void
  onSkip: () => void
  onSend: (text: string) => boolean
  onTyping: (isTyping: boolean) => void
}

export function ChatPanel({
  messages,
  partnerTyping,
  status,
  statusText,
  onStart,
  onSkip,
  onSend,
  onTyping,
}: ChatPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const isPaired = status === 'paired'

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, partnerTyping])

  return (
    <main className="chat-card">
      <div className="toolbar">
        <StatusBar
          partnerTyping={partnerTyping}
          status={status}
          text={statusText}
        />
        <div className="toolbar__actions">
          <button className="button button--ghost" onClick={onSkip} disabled={status === 'idle'}>
            Следующий
          </button>
          <button className="button button--dark" onClick={onStart}>
            {status === 'idle' ? 'Начать' : 'Искать'}
          </button>
        </div>
      </div>

      <div className="conversation">
        <MessageList messages={messages} />
        {partnerTyping && <p className="typing">Собеседник набирает сообщение</p>}
        <div ref={bottomRef} />
      </div>

      <Composer
        disabled={!isPaired}
        onSend={onSend}
        onTyping={onTyping}
      />
    </main>
  )
}
