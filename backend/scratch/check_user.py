import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv

load_dotenv()

async def check_user():
    client = AsyncIOMotorClient(os.getenv("MONGO_URI"))
    db = client[os.getenv("MONGO_DB", "siem_db")]
    user = await db.users.find_one({"email": "dhanyah0614@gmail.com"})
    print(f"User found: {user is not None}")
    if user:
        print(f"User details: email={user['email']}, is_verified={user.get('is_verified')}")

if __name__ == "__main__":
    asyncio.run(check_user())
