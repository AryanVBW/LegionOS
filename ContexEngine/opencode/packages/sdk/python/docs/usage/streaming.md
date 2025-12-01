# Streaming (SSE)

Subscribe to the event stream. The wrapper provides both sync and async interfaces.

```python
from ContexEngine_ai import ContexEngineClient

client = ContexEngineClient()

# Sync streaming
for event in client.subscribe_events():
    print(event)
    break
```

Async variant:

```python
import asyncio
from ContexEngine_ai import ContexEngineClient

async def main():
    client = ContexEngineClient()
    async for event in client.subscribe_events_async():
        print(event)
        break

asyncio.run(main())
```
