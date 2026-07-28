from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from app.schemas.events import ClientEvent, ServerEvent
from app.services.roulette import RouletteHub

router = APIRouter()
hub = RouletteHub()


@router.websocket("/ws/chat")
async def chat_socket(websocket: WebSocket) -> None:
    client_id = await hub.connect(websocket)

    try:
        while True:
            payload = await websocket.receive_json()
            try:
                event = ClientEvent.model_validate(payload)
            except ValidationError as exc:
                too_long = any(
                    error.get("type") == "string_too_long" for error in exc.errors()
                )
                await websocket.send_json(
                    ServerEvent(
                        type="error",
                        text=(
                            "Сообщение слишком длинное."
                            if too_long
                            else "Не получилось прочитать сообщение."
                        ),
                    ).model_dump(exclude_none=True)
                )
                continue

            match event.type:
                case "message":
                    await hub.relay_message(client_id, event.text or "")
                case "typing":
                    await hub.relay_typing(client_id, bool(event.is_typing))
                case "skip":
                    await hub.skip(client_id)
                case "find":
                    await hub.find(client_id)
    except WebSocketDisconnect:
        await hub.disconnect(client_id)
