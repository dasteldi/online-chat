type Status = 'idle' | 'searching' | 'paired'

interface StatusBarProps {
  status: Status
  text: string
  partnerTyping: boolean
}

const statusCopy: Record<Status, string> = {
  idle: 'свободно',
  searching: 'поиск',
  paired: 'диалог',
}

export function StatusBar({ status, text, partnerTyping }: StatusBarProps) {
  return (
    <section className="status-bar" aria-live="polite">
      <div className={`status-dot status-dot--${status}`} />
      <div>
        <span>{statusCopy[status] || 'статус'}</span>
        <p>{partnerTyping ? 'Собеседник печатает...' : text}</p>
      </div>
    </section>
  )
}
