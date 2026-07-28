import { useCallback, useEffect, useReducer, useRef } from 'react'

import {
  MESSAGE_BURST_WINDOW_MS,
  validateOutgoingMessage,
} from './limits'

const socketUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws/chat'

type Status = 'idle' | 'searching' | 'paired'

interface Message {
  id: string
  author: string
  text: string
  createdAt: string
}

interface ChatState {
  clientId: string | null
  messages: Message[]
  partnerTyping: boolean
  status: Status
  statusText: string
}

type ChatAction =
  | { type: 'reset' }
  | { type: 'connected'; clientId: string }
  | { type: 'searching' }
  | { type: 'matched' }
  | { type: 'partner_left' }
  | { type: 'message'; text: string }
  | { type: 'typing'; isTyping: boolean }
  | { type: 'sent'; text: string }
  | { type: 'error'; text: string }
  | { type: 'closed' }

const initialState: ChatState = {
  clientId: null,
  messages: [],
  partnerTyping: false,
  status: 'idle',
  statusText: 'Нажмите «Начать», чтобы найти случайного собеседника.',
}

function makeMessage(author: string, text: string): Message {
  return {
    id: crypto.randomUUID(),
    author,
    text,
    createdAt: new Date().toISOString(),
  }
}

function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'reset':
      return initialState
    case 'connected':
      return {
        ...state,
        clientId: action.clientId,
        status: 'searching',
        statusText: 'Подключаемся к комнате ожидания...',
      }
    case 'searching':
      return {
        ...state,
        partnerTyping: false,
        status: 'searching',
        statusText: 'Ищем человека онлайн.',
        messages: [],
      }
    case 'matched':
      return {
        ...state,
        partnerTyping: false,
        status: 'paired',
        statusText: 'Собеседник найден. Можно писать.',
        messages: [makeMessage('system', 'Вы в приватном анонимном диалоге.')],
      }
    case 'partner_left':
      return {
        ...state,
        partnerTyping: false,
        status: 'searching',
        statusText: 'Собеседник ушёл. Ищем нового.',
        messages: [],
      }
    case 'message':
      return {
        ...state,
        partnerTyping: false,
        messages: [...state.messages, makeMessage('stranger', action.text)],
      }
    case 'typing':
      return { ...state, partnerTyping: action.isTyping }
    case 'sent':
      return {
        ...state,
        messages: [...state.messages, makeMessage('me', action.text)],
      }
    case 'error':
      return {
        ...state,
        statusText: action.text || 'Что-то пошло не так.',
        messages: [...state.messages, makeMessage('system', action.text || 'Ошибка соединения.')],
      }
    case 'closed':
      return {
        ...state,
        partnerTyping: false,
        status: 'idle',
        statusText: 'Соединение закрыто. Можно начать заново.',
      }
    default:
      return state
  }
}

interface UseChatSocketReturn extends ChatState {
  connect: () => void
  sendMessage: (text: string) => boolean
  sendTyping: (isTyping: boolean) => void
  skip: () => void
}

export function useChatSocket(): UseChatSocketReturn {
  const [state, dispatch] = useReducer(chatReducer, initialState)
  const socketRef = useRef<WebSocket | null>(null)
  const typingTimerRef = useRef<number | null>(null)
  const sentAtRef = useRef<number[]>([])

  const sendEvent = useCallback((payload: Record<string, unknown>) => {
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return false
    }

    socket.send(JSON.stringify(payload))
    return true
  }, [])

  const connect = useCallback(() => {
    if (
      socketRef.current &&
      [WebSocket.CONNECTING, WebSocket.OPEN].includes(socketRef.current.readyState)
    ) {
      sendEvent({ type: 'find' })
      return
    }

    dispatch({ type: 'searching' })
    const socket = new WebSocket(socketUrl)
    socketRef.current = socket

    socket.addEventListener('message', (event: MessageEvent) => {
      const payload = JSON.parse(event.data)

      switch (payload.type) {
        case 'connected':
          dispatch({ type: 'connected', clientId: payload.client_id })
          break
        case 'searching':
          dispatch({ type: 'searching' })
          break
        case 'matched':
          dispatch({ type: 'matched' })
          break
        case 'message':
          dispatch({ type: 'message', text: payload.text })
          break
        case 'typing':
          dispatch({ type: 'typing', isTyping: payload.is_typing })
          break
        case 'partner_left':
          dispatch({ type: 'partner_left' })
          break
        case 'error':
          dispatch({ type: 'error', text: payload.text })
          break
        default:
          break
      }
    })

    socket.addEventListener('close', () => {
      socketRef.current = null
      dispatch({ type: 'closed' })
    })

    socket.addEventListener('error', () => {
      dispatch({ type: 'error', text: 'Сервер недоступен.' })
    })
  }, [sendEvent])

  const sendMessage = useCallback(
    (text: string) => {
      const now = Date.now()
      sentAtRef.current = sentAtRef.current.filter(
        (ts) => now - ts <= MESSAGE_BURST_WINDOW_MS,
      )

      const check = validateOutgoingMessage(text, sentAtRef.current, now)
      if (!check.ok) {
        dispatch({ type: 'error', text: check.reason })
        return false
      }

      const didSend = sendEvent({ type: 'message', text: check.cleanText })
      if (didSend) {
        sentAtRef.current.push(now)
        dispatch({ type: 'sent', text: check.cleanText })
      }
      return didSend
    },
    [sendEvent],
  )

  const skip = useCallback(() => {
    sendEvent({ type: 'skip' })
  }, [sendEvent])

  const sendTyping = useCallback(
    (isTyping: boolean) => {
      window.clearTimeout(typingTimerRef.current!)
      sendEvent({ type: 'typing', is_typing: isTyping, isTyping })

      if (isTyping) {
        typingTimerRef.current = window.setTimeout(() => {
          sendEvent({ type: 'typing', is_typing: false, isTyping: false })
        }, 1200)
      }
    },
    [sendEvent],
  )

  useEffect(() => {
    return () => {
      window.clearTimeout(typingTimerRef.current!)
      socketRef.current?.close()
    }
  }, [])

  return {
    ...state,
    connect,
    sendMessage,
    sendTyping,
    skip,
  }
}
