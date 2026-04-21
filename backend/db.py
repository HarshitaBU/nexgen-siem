import motor.motor_asyncio
from config import settings

client = None
db = None


async def connect_db():
    global client, db
    print("[+] Connecting to MongoDB...")
    try:
        client = motor.motor_asyncio.AsyncIOMotorClient(settings.mongo_url, serverSelectionTimeoutMS=2000)
        # Attempt to get server info to trigger connection check
        await client.server_info()
        db = client[settings.mongo_db]
        print("[+] Connected to local MongoDB")
    except Exception as e:
        print(f"[!] Local MongoDB not found on port 27017! Falling back to in-memory MOCK MongoDB. ({e})")
        import mongomock_motor
        client = mongomock_motor.AsyncMongoMockClient()
        db = client[settings.mongo_db]

    # Create indexes
    await db.logs.create_index([("timestamp", -1)])
    await db.logs.create_index([("source_ip", 1)])
    await db.logs.create_index([("severity", 1)])
    await db.logs.create_index([("event_type", 1)])
    await db.alerts.create_index([("timestamp", -1)])
    await db.alerts.create_index([("status", 1)])
    await db.alerts.create_index([("risk_score", -1)])
    await db.users.create_index([("email", 1)], unique=True)
    await db.behaviors.create_index([("entity_id", 1)])
    await db.reports.create_index([("created_at", -1)])
    print("[+] MongoDB connected and indexes created")


async def disconnect_db():
    global client
    if client:
        client.close()
        print("MongoDB disconnected")


def get_db() -> motor.motor_asyncio.AsyncIOMotorDatabase:
    return db
