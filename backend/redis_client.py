import asyncio
from config import settings

redis_client = None

async def connect_redis():
    global redis_client
    print("[+] Connecting to Redis...")

    try:
        import redis.asyncio as aioredis

        redis_client = aioredis.from_url(
            settings.redis_url,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=2,
            socket_timeout=2,
        )

        await redis_client.ping()
        print("[+] Connected to Redis")

    except Exception:
        redis_client = None
        print("[!] Redis not available, using fallback (disabled)")


async def disconnect_redis():
    global redis_client
    if redis_client:
        await redis_client.close()
        print("[-] Redis disconnected")