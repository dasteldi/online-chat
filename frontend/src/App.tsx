import { ChatPanel } from './components/ChatPanel'
import { useChatSocket } from './lib/useChatSocket'

export default function App() {
  const chat = useChatSocket()

  return (
    <div className="app-shell">
      <section className="intro">
        <p>
          Случайный текстовый диалог без регистрации. Если разговор не пошёл,
          переключайтесь на следующего человека одним нажатием.
        </p>
      </section>

      <ChatPanel
        messages={chat.messages}
        onSend={chat.sendMessage}
        onSkip={chat.skip}
        onStart={chat.connect}
        onTyping={chat.sendTyping}
        partnerTyping={chat.partnerTyping}
        status={chat.status}
        statusText={chat.statusText}
      />
    </div>
  )
}
