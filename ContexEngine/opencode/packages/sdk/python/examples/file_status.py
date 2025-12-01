from ContexEngine_ai import ContexEngineClient

client = ContexEngineClient()
files = client.file_status() or []
for f in files:
    print(f.path, f.type)
