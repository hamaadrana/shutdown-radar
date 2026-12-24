from openai import OpenAI

client = OpenAI()


def summarise(text):
    reply = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": f"Summarise this:\n{text}"}],
    )
    return reply.choices[0].message.content


def transcribe(path):
    with open(path, "rb") as audio:
        return client.audio.transcriptions.create(model="whisper-1", file=audio).text
