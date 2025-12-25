from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
from pycoingecko import CoinGeckoAPI
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET')
if not JWT_SECRET:
    import secrets
    JWT_SECRET = secrets.token_hex(32)
    logger.warning('JWT_SECRET not set - generated temporary secret. Set JWT_SECRET in .env for production!')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24

# CoinGecko client
cg = CoinGeckoAPI()

app = FastAPI(title="Fity - Crypto Swap Platform")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ============= MODELS =============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    username: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    username: str
    created_at: str

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

class WalletBalance(BaseModel):
    coin_id: str
    symbol: str
    name: str
    amount: float
    value_usd: float = 0.0

class WalletResponse(BaseModel):
    user_id: str
    balances: List[WalletBalance]
    total_value_usd: float

class DepositRequest(BaseModel):
    coin_id: str
    amount: float

class SwapRequest(BaseModel):
    from_coin: str
    to_coin: str
    amount: float

class SwapResponse(BaseModel):
    id: str
    from_coin: str
    to_coin: str
    from_amount: float
    to_amount: float
    rate: float
    fee: float
    timestamp: str
    status: str

class CustomCoinCreate(BaseModel):
    name: str
    symbol: str
    initial_supply: float
    description: Optional[str] = ""
    icon_url: Optional[str] = ""

class CustomCoinResponse(BaseModel):
    id: str
    name: str
    symbol: str
    total_supply: float
    current_price: float
    creator_id: str
    description: str
    icon_url: str
    created_at: str

class TransactionResponse(BaseModel):
    id: str
    user_id: str
    type: str
    coin_id: str
    amount: float
    timestamp: str
    details: dict

class CoinPrice(BaseModel):
    id: str
    symbol: str
    name: str
    current_price: float
    price_change_24h: float
    price_change_percentage_24h: float
    market_cap: float
    volume_24h: float
    image: str

# ============= AUTH HELPERS =============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str) -> str:
    payload = {
        'user_id': user_id,
        'exp': datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get('user_id')
        user = await db.users.find_one({'id': user_id}, {'_id': 0})
        if not user:
            raise HTTPException(status_code=401, detail='User not found')
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail='Token expired')
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail='Invalid token')

# ============= AUTH ROUTES =============

@api_router.post('/auth/register', response_model=TokenResponse)
async def register(data: UserCreate):
    existing = await db.users.find_one({'email': data.email})
    if existing:
        raise HTTPException(status_code=400, detail='Email already registered')
    
    user_id = str(uuid.uuid4())
    user_doc = {
        'id': user_id,
        'email': data.email,
        'username': data.username,
        'password_hash': hash_password(data.password),
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    # Initialize wallet with some starter USDT
    wallet_doc = {
        'user_id': user_id,
        'balances': [
            {'coin_id': 'tether', 'symbol': 'USDT', 'name': 'Tether', 'amount': 10000.0}
        ]
    }
    await db.wallets.insert_one(wallet_doc)
    
    token = create_token(user_id)
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user_id,
            email=data.email,
            username=data.username,
            created_at=user_doc['created_at']
        )
    )

@api_router.post('/auth/login', response_model=TokenResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({'email': data.email}, {'_id': 0})
    if not user or not verify_password(data.password, user['password_hash']):
        raise HTTPException(status_code=401, detail='Invalid credentials')
    
    token = create_token(user['id'])
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user['id'],
            email=user['email'],
            username=user['username'],
            created_at=user['created_at']
        )
    )

@api_router.get('/auth/me', response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        id=user['id'],
        email=user['email'],
        username=user['username'],
        created_at=user['created_at']
    )

# ============= COINS/MARKET ROUTES =============

@api_router.get('/coins/market', response_model=List[CoinPrice])
async def get_market_coins(limit: int = 20):
    try:
        data = cg.get_coins_markets(
            vs_currency='usd',
            order='market_cap_desc',
            per_page=limit,
            page=1,
            sparkline=False,
            price_change_percentage='24h'
        )
        return [
            CoinPrice(
                id=coin['id'],
                symbol=coin['symbol'].upper(),
                name=coin['name'],
                current_price=coin['current_price'] or 0,
                price_change_24h=coin.get('price_change_24h') or 0,
                price_change_percentage_24h=coin.get('price_change_percentage_24h') or 0,
                market_cap=coin.get('market_cap') or 0,
                volume_24h=coin.get('total_volume') or 0,
                image=coin.get('image') or ''
            )
            for coin in data
        ]
    except Exception as e:
        logger.error(f'CoinGecko API error: {e}')
        # Return mock data if API fails
        return [
            CoinPrice(id='bitcoin', symbol='BTC', name='Bitcoin', current_price=98000, price_change_24h=1200, price_change_percentage_24h=1.2, market_cap=1900000000000, volume_24h=35000000000, image='https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png'),
            CoinPrice(id='ethereum', symbol='ETH', name='Ethereum', current_price=3600, price_change_24h=-50, price_change_percentage_24h=-1.4, market_cap=430000000000, volume_24h=18000000000, image='https://coin-images.coingecko.com/coins/images/279/large/ethereum.png'),
            CoinPrice(id='solana', symbol='SOL', name='Solana', current_price=180, price_change_24h=5, price_change_percentage_24h=2.8, market_cap=85000000000, volume_24h=4500000000, image='https://coin-images.coingecko.com/coins/images/4128/large/solana.png'),
            CoinPrice(id='tether', symbol='USDT', name='Tether', current_price=1, price_change_24h=0, price_change_percentage_24h=0, market_cap=120000000000, volume_24h=80000000000, image='https://coin-images.coingecko.com/coins/images/325/large/Tether.png'),
        ]

@api_router.get('/coins/price/{coin_id}')
async def get_coin_price(coin_id: str):
    try:
        data = cg.get_price(ids=coin_id, vs_currencies='usd', include_24hr_change=True)
        if coin_id not in data:
            raise HTTPException(status_code=404, detail='Coin not found')
        return {
            'coin_id': coin_id,
            'price_usd': data[coin_id]['usd'],
            'change_24h': data[coin_id].get('usd_24h_change', 0)
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f'Price fetch error: {e}')
        raise HTTPException(status_code=500, detail='Failed to fetch price')

# ============= CUSTOM COINS ROUTES =============

@api_router.post('/coins/custom', response_model=CustomCoinResponse)
async def create_custom_coin(data: CustomCoinCreate, user: dict = Depends(get_current_user)):
    existing = await db.custom_coins.find_one({'symbol': data.symbol.upper()})
    if existing:
        raise HTTPException(status_code=400, detail='Symbol already exists')
    
    coin_id = str(uuid.uuid4())
    coin_doc = {
        'id': coin_id,
        'name': data.name,
        'symbol': data.symbol.upper(),
        'total_supply': data.initial_supply,
        'current_price': 0.01,  # Initial price
        'creator_id': user['id'],
        'description': data.description or '',
        'icon_url': data.icon_url or '',
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    await db.custom_coins.insert_one(coin_doc)
    
    # Add initial supply to creator's wallet
    wallet = await db.wallets.find_one({'user_id': user['id']}, {'_id': 0})
    if wallet:
        balances = wallet.get('balances', [])
        balances.append({
            'coin_id': coin_id,
            'symbol': data.symbol.upper(),
            'name': data.name,
            'amount': data.initial_supply
        })
        await db.wallets.update_one(
            {'user_id': user['id']},
            {'$set': {'balances': balances}}
        )
    
    # Record transaction
    await db.transactions.insert_one({
        'id': str(uuid.uuid4()),
        'user_id': user['id'],
        'type': 'coin_creation',
        'coin_id': coin_id,
        'amount': data.initial_supply,
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'details': {'coin_name': data.name, 'symbol': data.symbol.upper()}
    })
    
    return CustomCoinResponse(**{k: v for k, v in coin_doc.items() if k != '_id'})

@api_router.get('/coins/custom', response_model=List[CustomCoinResponse])
async def get_custom_coins():
    coins = await db.custom_coins.find({}, {'_id': 0}).to_list(100)
    return [CustomCoinResponse(**coin) for coin in coins]

# ============= PRICE CACHE =============
# Simple in-memory cache for prices to avoid rate limits
price_cache = {}
price_cache_time = {}
CACHE_TTL = 60  # 60 seconds cache

def get_cached_price(coin_id: str) -> float:
    """Get price from cache or fallback"""
    import time
    now = time.time()
    
    # Check cache
    if coin_id in price_cache and (now - price_cache_time.get(coin_id, 0)) < CACHE_TTL:
        return price_cache[coin_id]
    
    # Fallback prices
    fallback = {
        'bitcoin': 98000, 'ethereum': 3600, 'solana': 180, 'tether': 1,
        'ripple': 2.2, 'cardano': 0.9, 'dogecoin': 0.32, 'polkadot': 7.5,
        'avalanche-2': 38, 'chainlink': 22, 'uniswap': 12, 'litecoin': 105
    }
    return fallback.get(coin_id, 1)

async def update_price_cache():
    """Update price cache from CoinGecko"""
    import time
    try:
        data = cg.get_price(
            ids='bitcoin,ethereum,solana,tether,ripple,cardano,dogecoin',
            vs_currencies='usd'
        )
        now = time.time()
        for coin_id, info in data.items():
            price_cache[coin_id] = info['usd']
            price_cache_time[coin_id] = now
    except Exception as e:
        logger.warning(f'Price cache update failed: {e}')

# ============= WALLET ROUTES =============

@api_router.get('/wallet', response_model=WalletResponse)
async def get_wallet(user: dict = Depends(get_current_user)):
    wallet = await db.wallets.find_one({'user_id': user['id']}, {'_id': 0})
    if not wallet:
        wallet = {'user_id': user['id'], 'balances': []}
        await db.wallets.insert_one(wallet)
    
    # Get current prices for value calculation
    total_usd = 0.0
    balances_with_value = []
    
    for balance in wallet.get('balances', []):
        coin_id = balance['coin_id']
        value_usd = 0.0
        
        # Check if custom coin
        custom_coin = await db.custom_coins.find_one({'id': coin_id}, {'_id': 0})
        if custom_coin:
            value_usd = balance['amount'] * custom_coin['current_price']
        else:
            # Use cached price instead of API call
            price = get_cached_price(coin_id)
            value_usd = balance['amount'] * price
        
        total_usd += value_usd
        balances_with_value.append(WalletBalance(
            coin_id=balance['coin_id'],
            symbol=balance['symbol'],
            name=balance['name'],
            amount=balance['amount'],
            value_usd=round(value_usd, 2)
        ))
    
    return WalletResponse(
        user_id=user['id'],
        balances=balances_with_value,
        total_value_usd=round(total_usd, 2)
    )

@api_router.post('/wallet/deposit', response_model=WalletBalance)
async def deposit(data: DepositRequest, user: dict = Depends(get_current_user)):
    wallet = await db.wallets.find_one({'user_id': user['id']}, {'_id': 0})
    if not wallet:
        raise HTTPException(status_code=404, detail='Wallet not found')
    
    # Get coin info
    coin_info = None
    custom_coin = await db.custom_coins.find_one({'id': data.coin_id}, {'_id': 0})
    if custom_coin:
        coin_info = {'symbol': custom_coin['symbol'], 'name': custom_coin['name']}
    else:
        try:
            coins = cg.get_coins_markets(vs_currency='usd', ids=data.coin_id)
            if coins:
                coin_info = {'symbol': coins[0]['symbol'].upper(), 'name': coins[0]['name']}
        except Exception:
            pass
    
    if not coin_info:
        raise HTTPException(status_code=404, detail='Coin not found')
    
    balances = wallet.get('balances', [])
    found = False
    for b in balances:
        if b['coin_id'] == data.coin_id:
            b['amount'] += data.amount
            found = True
            break
    
    if not found:
        balances.append({
            'coin_id': data.coin_id,
            'symbol': coin_info['symbol'],
            'name': coin_info['name'],
            'amount': data.amount
        })
    
    await db.wallets.update_one(
        {'user_id': user['id']},
        {'$set': {'balances': balances}}
    )
    
    # Record transaction
    await db.transactions.insert_one({
        'id': str(uuid.uuid4()),
        'user_id': user['id'],
        'type': 'deposit',
        'coin_id': data.coin_id,
        'amount': data.amount,
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'details': {'symbol': coin_info['symbol']}
    })
    
    return WalletBalance(
        coin_id=data.coin_id,
        symbol=coin_info['symbol'],
        name=coin_info['name'],
        amount=data.amount,
        value_usd=0
    )

# ============= SWAP ROUTES =============

@api_router.post('/swap', response_model=SwapResponse)
async def swap_coins(data: SwapRequest, user: dict = Depends(get_current_user)):
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail='Amount must be positive')
    
    wallet = await db.wallets.find_one({'user_id': user['id']}, {'_id': 0})
    if not wallet:
        raise HTTPException(status_code=404, detail='Wallet not found')
    
    # Check balance
    balances = wallet.get('balances', [])
    from_balance = None
    for b in balances:
        if b['coin_id'] == data.from_coin:
            from_balance = b
            break
    
    if not from_balance or from_balance['amount'] < data.amount:
        raise HTTPException(status_code=400, detail='Insufficient balance')
    
    # Get prices using cache
    from_price = 1.0
    to_price = 1.0
    
    # Check custom coins first
    from_custom = await db.custom_coins.find_one({'id': data.from_coin}, {'_id': 0})
    to_custom = await db.custom_coins.find_one({'id': data.to_coin}, {'_id': 0})
    
    if from_custom:
        from_price = from_custom['current_price']
    else:
        from_price = get_cached_price(data.from_coin)
    
    # Coin name/symbol mapping
    coin_info = {
        'bitcoin': ('BTC', 'Bitcoin'), 'ethereum': ('ETH', 'Ethereum'),
        'solana': ('SOL', 'Solana'), 'tether': ('USDT', 'Tether'),
        'ripple': ('XRP', 'Ripple'), 'cardano': ('ADA', 'Cardano'),
        'dogecoin': ('DOGE', 'Dogecoin'), 'polkadot': ('DOT', 'Polkadot'),
        'avalanche-2': ('AVAX', 'Avalanche'), 'chainlink': ('LINK', 'Chainlink'),
        'litecoin': ('LTC', 'Litecoin'), 'uniswap': ('UNI', 'Uniswap')
    }
    
    if to_custom:
        to_price = to_custom['current_price']
        to_symbol = to_custom['symbol']
        to_name = to_custom['name']
    else:
        to_price = get_cached_price(data.to_coin)
        to_symbol, to_name = coin_info.get(data.to_coin, (data.to_coin.upper()[:4], data.to_coin.title()))
    
    # Calculate swap
    rate = from_price / to_price
    fee_rate = 0.003  # 0.3% fee
    fee = data.amount * fee_rate
    net_amount = data.amount - fee
    to_amount = net_amount * rate
    
    # Update balances
    for b in balances:
        if b['coin_id'] == data.from_coin:
            b['amount'] -= data.amount
            break
    
    # Add to_coin to wallet
    found = False
    for b in balances:
        if b['coin_id'] == data.to_coin:
            b['amount'] += to_amount
            found = True
            break
    
    if not found:
        balances.append({
            'coin_id': data.to_coin,
            'symbol': to_symbol,
            'name': to_name,
            'amount': to_amount
        })
    
    await db.wallets.update_one(
        {'user_id': user['id']},
        {'$set': {'balances': balances}}
    )
    
    # Record transaction
    swap_id = str(uuid.uuid4())
    timestamp = datetime.now(timezone.utc).isoformat()
    
    await db.transactions.insert_one({
        'id': swap_id,
        'user_id': user['id'],
        'type': 'swap',
        'coin_id': data.from_coin,
        'amount': data.amount,
        'timestamp': timestamp,
        'details': {
            'from_coin': data.from_coin,
            'to_coin': data.to_coin,
            'to_amount': to_amount,
            'rate': rate,
            'fee': fee
        }
    })
    
    return SwapResponse(
        id=swap_id,
        from_coin=data.from_coin,
        to_coin=data.to_coin,
        from_amount=data.amount,
        to_amount=round(to_amount, 8),
        rate=round(rate, 8),
        fee=round(fee, 8),
        timestamp=timestamp,
        status='completed'
    )

# ============= TRANSACTIONS ROUTES =============

@api_router.get('/transactions', response_model=List[TransactionResponse])
async def get_transactions(user: dict = Depends(get_current_user), limit: int = 50):
    txs = await db.transactions.find(
        {'user_id': user['id']},
        {'_id': 0}
    ).sort('timestamp', -1).to_list(limit)
    
    return [TransactionResponse(**tx) for tx in txs]

# ============= ROOT =============

@api_router.get('/')
async def root():
    return {'message': 'Fity API - Crypto Swap Platform', 'version': '1.0.0'}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=['*'],
    allow_headers=['*'],
)

@app.on_event('shutdown')
async def shutdown_db_client():
    client.close()
