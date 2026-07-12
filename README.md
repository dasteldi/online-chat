# Чат рулетка

Простенькая текстовая чат-рулетка на python fastapi и react.

## Структура

- `backend` - FastAPI-приложение с WebSocket endpoint.
- `frontend` - React/Vite минималистичный интерфейс.

## Запуск backend

```
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Запуск frontend

```
cd frontend
npm install
npm run dev
```