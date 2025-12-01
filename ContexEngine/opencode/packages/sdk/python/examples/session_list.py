from ContexEngine_ai import ContexEngineClient

client = ContexEngineClient()
print([s.id for s in client.list_sessions() or []])
