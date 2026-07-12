interface Message {
  id: string
  author: string
  text: string
  createdAt: string
}

interface MessageListProps {
  messages: Message[]
}

export function MessageList({ messages }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="empty-state">
        <p>Здесь появится разговор.</p>
        <span>Начните поиск, дождитесь пары и напишите первое сообщение.</span>
      </div>
    )
  }

  return (
    <ol className="messages">
      {messages.map((message) => (
        <li
          className={`message message--${message.author}`}
          key={message.id}
        >
          <p>{message.text}</p>
        </li>
      ))}
    </ol>
  )
}
