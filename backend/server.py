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
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24

# ============= PLATFORM FEE CONFIG =============
PLATFORM_OWNER_ID = os.environ.get('PLATFORM_OWNER_ID', 'eb9e2b80-583f-4a5d-a5ae-10a4520e716a')
PLATFORM_FEES = {
    'swap': 0.003,           # 0.3% on swaps
    'buy_coin': 0.01,        # 1% on custom coin purchases
    'transfer': 0.005,       # 0.5% on transfers
    'create_coin': 1.0       # $1 flat fee for creating coins
}

async def collect_platform_fee(fee_type: str, amount: float, coin_id: str, coin_symbol: str, coin_name: str, payer_id: str):
    """Collect platform fee and send to owner wallet"""
    if fee_type == 'create_coin':
        fee_amount = PLATFORM_FEES['create_coin']  # Flat $1 fee in USDT
        fee_coin_id = 'tether'
        fee_coin_symbol = 'USDT'
        fee_coin_name = 'Tether'
    else:
        fee_rate = PLATFORM_FEES.get(fee_type, 0)
        fee_amount = amount * fee_rate
        fee_coin_id = coin_id
        fee_coin_symbol = coin_symbol
        fee_coin_name = coin_name
    
    if fee_amount <= 0:
        return 0
    
    # Add fee to platform owner's wallet
    owner_wallet = await db.wallets.find_one({'user_id': PLATFORM_OWNER_ID}, {'_id': 0})
    if owner_wallet:
        balances = owner_wallet.get('balances', [])
        found = False
        for b in balances:
            if b['coin_id'] == fee_coin_id:
                b['amount'] += fee_amount
                found = True
                break
        if not found:
            balances.append({
                'coin_id': fee_coin_id,
                'symbol': fee_coin_symbol,
                'name': fee_coin_name,
                'amount': fee_amount
            })
        await db.wallets.update_one(
            {'user_id': PLATFORM_OWNER_ID},
            {'$set': {'balances': balances}}
        )
    else:
        # Create wallet for owner if doesn't exist
        await db.wallets.insert_one({
            'user_id': PLATFORM_OWNER_ID,
            'balances': [{
                'coin_id': fee_coin_id,
                'symbol': fee_coin_symbol,
                'name': fee_coin_name,
                'amount': fee_amount
            }]
        })
    
    # Record fee transaction
    await db.transactions.insert_one({
        'id': str(uuid.uuid4()),
        'user_id': PLATFORM_OWNER_ID,
        'type': 'platform_fee',
        'coin_id': fee_coin_id,
        'amount': fee_amount,
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'details': {
            'fee_type': fee_type,
            'from_user': payer_id,
            'original_amount': amount
        }
    })
    
    return fee_amount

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
    enable_graduation: Optional[bool] = True
    graduation_target: Optional[float] = 10000.0  # $10,000 default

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
    # Graduation fields
    graduation_enabled: Optional[bool] = False
    graduation_target: Optional[float] = 0
    graduation_progress: Optional[float] = 0
    graduation_percentage: Optional[float] = 0
    is_graduated: Optional[bool] = True
    is_presale: Optional[bool] = False
    creator_has_bought: Optional[bool] = False
    presale_buyers: Optional[int] = 0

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
        'created_at': datetime.now(timezone.utc).isoformat(),
        # Graduation system
        'graduation_enabled': data.enable_graduation,
        'graduation_target': data.graduation_target if data.enable_graduation else 0,
        'graduation_progress': 0.0,
        'graduation_percentage': 0.0,
        'is_graduated': not data.enable_graduation,  # If graduation disabled, already "graduated"
        'is_presale': data.enable_graduation,  # Start in presale if graduation enabled
        'creator_has_bought': False,
        'presale_buyers': [],  # List of user IDs who bought during presale
        'presale_amounts': {}  # user_id -> amount mapping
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
        'details': {'coin_name': data.name, 'symbol': data.symbol.upper(), 'graduation_enabled': data.enable_graduation}
    })
    
    response_doc = {k: v for k, v in coin_doc.items() if k not in ['_id', 'presale_buyers', 'presale_amounts']}
    response_doc['presale_buyers'] = len(coin_doc.get('presale_buyers', []))
    return CustomCoinResponse(**response_doc)

@api_router.get('/coins/custom', response_model=List[CustomCoinResponse])
async def get_custom_coins():
    coins = await db.custom_coins.find({}, {'_id': 0}).to_list(100)
    result = []
    for coin in coins:
        response_doc = {k: v for k, v in coin.items() if k not in ['presale_buyers', 'presale_amounts']}
        response_doc['presale_buyers'] = len(coin.get('presale_buyers', []))
        # Set defaults for older coins without graduation fields
        response_doc.setdefault('graduation_enabled', False)
        response_doc.setdefault('graduation_target', 0)
        response_doc.setdefault('graduation_progress', 0)
        response_doc.setdefault('graduation_percentage', 0)
        response_doc.setdefault('is_graduated', True)
        response_doc.setdefault('is_presale', False)
        response_doc.setdefault('creator_has_bought', False)
        result.append(CustomCoinResponse(**response_doc))
    return result

@api_router.get('/coins/custom/{coin_id}')
async def get_custom_coin(coin_id: str):
    """Get a single custom coin by ID"""
    coin = await db.custom_coins.find_one({'id': coin_id}, {'_id': 0})
    if not coin:
        raise HTTPException(status_code=404, detail='Coin not found')
    
    response_doc = {k: v for k, v in coin.items() if k not in ['presale_buyers', 'presale_amounts']}
    response_doc['presale_buyers'] = len(coin.get('presale_buyers', []))
    response_doc.setdefault('graduation_enabled', False)
    response_doc.setdefault('graduation_target', 0)
    response_doc.setdefault('graduation_progress', 0)
    response_doc.setdefault('graduation_percentage', 0)
    response_doc.setdefault('is_graduated', True)
    response_doc.setdefault('is_presale', False)
    response_doc.setdefault('creator_has_bought', False)
    return response_doc

@api_router.post('/coins/custom/{coin_id}/buy')
async def buy_custom_coin(coin_id: str, amount_usd: float, user: dict = Depends(get_current_user)):
    """Buy a custom coin during presale or after graduation"""
    if amount_usd <= 0:
        raise HTTPException(status_code=400, detail='Amount must be positive')
    
    coin = await db.custom_coins.find_one({'id': coin_id}, {'_id': 0})
    if not coin:
        raise HTTPException(status_code=404, detail='Coin not found')
    
    is_creator = coin['creator_id'] == user['id']
    graduation_enabled = coin.get('graduation_enabled', False)
    is_presale = coin.get('is_presale', False)
    creator_has_bought = coin.get('creator_has_bought', False)
    
    # Check if in presale and creator hasn't bought yet
    if graduation_enabled and is_presale and not creator_has_bought and not is_creator:
        raise HTTPException(status_code=400, detail='Creator must make the first purchase to enable presale')
    
    # Check if user has enough USDT
    wallet = await db.wallets.find_one({'user_id': user['id']}, {'_id': 0})
    if not wallet:
        raise HTTPException(status_code=404, detail='Wallet not found')
    
    usdt_balance = 0
    balances = wallet.get('balances', [])
    for b in balances:
        if b['coin_id'] == 'tether':
            usdt_balance = b['amount']
            break
    
    if usdt_balance < amount_usd:
        raise HTTPException(status_code=400, detail='Insufficient USDT balance')
    
    # Calculate tokens to receive
    token_price = coin.get('current_price', 0.01)
    tokens_received = amount_usd / token_price
    
    # Deduct USDT from buyer
    for b in balances:
        if b['coin_id'] == 'tether':
            b['amount'] -= amount_usd
            break
    
    # Add tokens to buyer (or track for presale)
    if graduation_enabled and is_presale and not coin.get('is_graduated', False):
        # Store in presale_amounts, tokens distributed after graduation
        presale_amounts = coin.get('presale_amounts', {})
        presale_amounts[user['id']] = presale_amounts.get(user['id'], 0) + tokens_received
        presale_buyers = coin.get('presale_buyers', [])
        if user['id'] not in presale_buyers:
            presale_buyers.append(user['id'])
        
        # Update graduation progress
        new_progress = coin.get('graduation_progress', 0) + amount_usd
        new_percentage = min(100, (new_progress / coin['graduation_target']) * 100)
        is_now_graduated = new_percentage >= 100
        
        # Update coin
        update_data = {
            'presale_amounts': presale_amounts,
            'presale_buyers': presale_buyers,
            'graduation_progress': new_progress,
            'graduation_percentage': new_percentage,
        }
        
        if is_creator and not creator_has_bought:
            update_data['creator_has_bought'] = True
        
        if is_now_graduated:
            update_data['is_graduated'] = True
            update_data['is_presale'] = False
            # Distribute tokens to all presale buyers
            for buyer_id, buyer_tokens in presale_amounts.items():
                buyer_wallet = await db.wallets.find_one({'user_id': buyer_id}, {'_id': 0})
                if buyer_wallet:
                    buyer_balances = buyer_wallet.get('balances', [])
                    found = False
                    for bb in buyer_balances:
                        if bb['coin_id'] == coin_id:
                            bb['amount'] += buyer_tokens
                            found = True
                            break
                    if not found:
                        buyer_balances.append({
                            'coin_id': coin_id,
                            'symbol': coin['symbol'],
                            'name': coin['name'],
                            'amount': buyer_tokens
                        })
                    await db.wallets.update_one(
                        {'user_id': buyer_id},
                        {'$set': {'balances': buyer_balances}}
                    )
        
        await db.custom_coins.update_one({'id': coin_id}, {'$set': update_data})
        
        # Update buyer's USDT balance
        await db.wallets.update_one(
            {'user_id': user['id']},
            {'$set': {'balances': balances}}
        )
    else:
        # Direct purchase (graduated coin)
        found = False
        for b in balances:
            if b['coin_id'] == coin_id:
                b['amount'] += tokens_received
                found = True
                break
        if not found:
            balances.append({
                'coin_id': coin_id,
                'symbol': coin['symbol'],
                'name': coin['name'],
                'amount': tokens_received
            })
        
        await db.wallets.update_one(
            {'user_id': user['id']},
            {'$set': {'balances': balances}}
        )
    
    # Record transaction
    await db.transactions.insert_one({
        'id': str(uuid.uuid4()),
        'user_id': user['id'],
        'type': 'presale_buy' if (graduation_enabled and is_presale) else 'coin_buy',
        'coin_id': coin_id,
        'amount': tokens_received,
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'details': {
            'amount_usd': amount_usd,
            'token_price': token_price,
            'is_presale': graduation_enabled and is_presale,
            'coin_name': coin['name'],
            'symbol': coin['symbol']
        }
    })
    
    # Get updated coin data
    updated_coin = await db.custom_coins.find_one({'id': coin_id}, {'_id': 0})
    
    return {
        'success': True,
        'tokens_received': tokens_received,
        'amount_paid': amount_usd,
        'is_presale': graduation_enabled and is_presale and not updated_coin.get('is_graduated', False),
        'graduation_percentage': updated_coin.get('graduation_percentage', 0),
        'is_graduated': updated_coin.get('is_graduated', False),
        'message': 'Tokens will be distributed when graduation reaches 100%' if (graduation_enabled and is_presale and not updated_coin.get('is_graduated', False)) else 'Tokens added to wallet'
    }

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
    fee_rate = PLATFORM_FEES['swap']  # 0.3% fee
    fee = data.amount * fee_rate
    net_amount = data.amount - fee
    to_amount = net_amount * rate
    
    # Collect platform fee
    from_symbol = from_balance['symbol']
    from_name = from_balance['name']
    await collect_platform_fee('swap', data.amount, data.from_coin, from_symbol, from_name, user['id'])
    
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

# ============= EXTERNAL WALLET CONNECTION =============

class WalletConnectRequest(BaseModel):
    wallet_address: str
    wallet_type: str  # metamask, phantom, solflare
    chain: str  # ethereum, solana, fantom

class WalletConnectResponse(BaseModel):
    id: str
    user_id: str
    wallet_address: str
    wallet_type: str
    chain: str
    connected_at: str

class TransferRequest(BaseModel):
    to_user_id: str
    coin_id: str
    amount: float

@api_router.post('/wallet/connect', response_model=WalletConnectResponse)
async def connect_external_wallet(data: WalletConnectRequest, user: dict = Depends(get_current_user)):
    """Connect an external wallet (MetaMask, Phantom, Solflare) to user account"""
    # Check if wallet already connected to another user
    existing = await db.external_wallets.find_one({'wallet_address': data.wallet_address.lower()})
    if existing and existing.get('user_id') != user['id']:
        raise HTTPException(status_code=400, detail='Wallet already connected to another account')
    
    wallet_id = str(uuid.uuid4())
    wallet_doc = {
        'id': wallet_id,
        'user_id': user['id'],
        'wallet_address': data.wallet_address.lower(),
        'wallet_type': data.wallet_type,
        'chain': data.chain,
        'connected_at': datetime.now(timezone.utc).isoformat()
    }
    
    # Upsert - update if exists, insert if not
    await db.external_wallets.update_one(
        {'user_id': user['id'], 'chain': data.chain},
        {'$set': wallet_doc},
        upsert=True
    )
    
    return WalletConnectResponse(**wallet_doc)

@api_router.get('/wallet/external')
async def get_external_wallets(user: dict = Depends(get_current_user)):
    """Get all external wallets connected to user"""
    wallets = await db.external_wallets.find({'user_id': user['id']}, {'_id': 0}).to_list(10)
    return wallets

@api_router.delete('/wallet/external/{chain}')
async def disconnect_external_wallet(chain: str, user: dict = Depends(get_current_user)):
    """Disconnect an external wallet"""
    result = await db.external_wallets.delete_one({'user_id': user['id'], 'chain': chain})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Wallet not found')
    return {'success': True, 'message': f'{chain} wallet disconnected'}

@api_router.post('/wallet/transfer')
async def transfer_to_user(data: TransferRequest, user: dict = Depends(get_current_user)):
    """Transfer tokens to another Fity user"""
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail='Amount must be positive')
    
    # Check recipient exists
    recipient = await db.users.find_one({'id': data.to_user_id}, {'_id': 0})
    if not recipient:
        raise HTTPException(status_code=404, detail='Recipient not found')
    
    if recipient['id'] == user['id']:
        raise HTTPException(status_code=400, detail='Cannot transfer to yourself')
    
    # Get sender wallet
    sender_wallet = await db.wallets.find_one({'user_id': user['id']}, {'_id': 0})
    if not sender_wallet:
        raise HTTPException(status_code=404, detail='Wallet not found')
    
    # Check balance
    sender_balances = sender_wallet.get('balances', [])
    sender_balance = None
    coin_info = None
    for b in sender_balances:
        if b['coin_id'] == data.coin_id:
            sender_balance = b
            coin_info = {'symbol': b['symbol'], 'name': b['name']}
            break
    
    # Calculate fee
    fee_rate = PLATFORM_FEES['transfer']  # 0.5% fee
    fee = data.amount * fee_rate
    net_amount = data.amount - fee
    total_deduct = data.amount  # Total to deduct from sender (includes fee)
    
    if not sender_balance or sender_balance['amount'] < total_deduct:
        raise HTTPException(status_code=400, detail='Insufficient balance (including 0.5% transfer fee)')
    
    # Collect platform fee
    await collect_platform_fee('transfer', data.amount, data.coin_id, coin_info['symbol'], coin_info['name'], user['id'])
    
    # Deduct from sender (full amount including fee)
    sender_balance['amount'] -= total_deduct
    await db.wallets.update_one(
        {'user_id': user['id']},
        {'$set': {'balances': sender_balances}}
    )
    
    # Add to recipient (net amount after fee)
    recipient_wallet = await db.wallets.find_one({'user_id': data.to_user_id}, {'_id': 0})
    if recipient_wallet:
        recipient_balances = recipient_wallet.get('balances', [])
        found = False
        for b in recipient_balances:
            if b['coin_id'] == data.coin_id:
                b['amount'] += net_amount
                found = True
                break
        if not found:
            recipient_balances.append({
                'coin_id': data.coin_id,
                'symbol': coin_info['symbol'],
                'name': coin_info['name'],
                'amount': net_amount
            })
        await db.wallets.update_one(
            {'user_id': data.to_user_id},
            {'$set': {'balances': recipient_balances}}
        )
    else:
        await db.wallets.insert_one({
            'user_id': data.to_user_id,
            'balances': [{
                'coin_id': data.coin_id,
                'symbol': coin_info['symbol'],
                'name': coin_info['name'],
                'amount': net_amount
            }]
        })
    
    # Record transactions for both users
    transfer_id = str(uuid.uuid4())
    timestamp = datetime.now(timezone.utc).isoformat()
    
    await db.transactions.insert_many([
        {
            'id': str(uuid.uuid4()),
            'user_id': user['id'],
            'type': 'transfer_out',
            'coin_id': data.coin_id,
            'amount': data.amount,
            'timestamp': timestamp,
            'details': {'to_user': data.to_user_id, 'transfer_id': transfer_id}
        },
        {
            'id': str(uuid.uuid4()),
            'user_id': data.to_user_id,
            'type': 'transfer_in',
            'coin_id': data.coin_id,
            'amount': data.amount,
            'timestamp': timestamp,
            'details': {'from_user': user['id'], 'transfer_id': transfer_id}
        }
    ])
    
    return {
        'success': True,
        'transfer_id': transfer_id,
        'amount': data.amount,
        'coin': coin_info['symbol'],
        'to_user': data.to_user_id
    }

# ============= STRIPE PAYMENT - BUY TOKENS =============

from fastapi import Request
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest, CheckoutSessionResponse, CheckoutStatusResponse

# Token packages (prices in USD)
TOKEN_PACKAGES = {
    'starter': {'usdt': 100.0, 'price': 100.0, 'name': 'Starter Pack'},
    'trader': {'usdt': 500.0, 'price': 500.0, 'name': 'Trader Pack'},
    'whale': {'usdt': 1000.0, 'price': 1000.0, 'name': 'Whale Pack'},
    'custom': {'price_per_usdt': 1.0}  # For custom amounts
}

class BuyTokensRequest(BaseModel):
    package_id: str
    origin_url: str
    custom_amount: Optional[float] = None

@api_router.post('/payments/buy-tokens')
async def create_buy_tokens_checkout(data: BuyTokensRequest, request: Request, user: dict = Depends(get_current_user)):
    """Create a Stripe checkout session to buy USDT tokens"""
    
    if data.package_id not in TOKEN_PACKAGES:
        raise HTTPException(status_code=400, detail='Invalid package')
    
    package = TOKEN_PACKAGES[data.package_id]
    
    # Calculate amount
    if data.package_id == 'custom':
        if not data.custom_amount or data.custom_amount < 10:
            raise HTTPException(status_code=400, detail='Minimum custom amount is $10')
        amount = float(data.custom_amount)
        usdt_amount = amount  # 1:1 for simplicity
        package_name = f'Custom ${int(amount)} USDT'
    else:
        amount = package['price']
        usdt_amount = package['usdt']
        package_name = package['name']
    
    # Initialize Stripe
    stripe_key = os.environ.get('STRIPE_API_KEY')
    host_url = str(request.base_url).rstrip('/')
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_key, webhook_url=webhook_url)
    
    # Build URLs from frontend origin
    success_url = f"{data.origin_url}/dashboard?payment=success&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{data.origin_url}/buy"
    
    # Create checkout session
    checkout_request = CheckoutSessionRequest(
        amount=float(amount),
        currency='usd',
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            'user_id': user['id'],
            'package_id': data.package_id,
            'usdt_amount': str(usdt_amount),
            'package_name': package_name
        }
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Record payment transaction as pending
    await db.payment_transactions.insert_one({
        'id': str(uuid.uuid4()),
        'session_id': session.session_id,
        'user_id': user['id'],
        'amount': amount,
        'currency': 'usd',
        'usdt_amount': usdt_amount,
        'package_id': data.package_id,
        'package_name': package_name,
        'payment_status': 'pending',
        'created_at': datetime.now(timezone.utc).isoformat()
    })
    
    return {
        'checkout_url': session.url,
        'session_id': session.session_id
    }

@api_router.get('/payments/status/{session_id}')
async def get_payment_status(session_id: str, user: dict = Depends(get_current_user)):
    """Check payment status and credit tokens if successful"""
    
    # Get payment record
    payment = await db.payment_transactions.find_one({'session_id': session_id}, {'_id': 0})
    if not payment:
        raise HTTPException(status_code=404, detail='Payment not found')
    
    if payment['user_id'] != user['id']:
        raise HTTPException(status_code=403, detail='Not authorized')
    
    # If already processed, return status
    if payment['payment_status'] in ['paid', 'completed']:
        return {'status': 'completed', 'payment_status': 'paid', 'credited': True}
    
    # Check with Stripe
    stripe_key = os.environ.get('STRIPE_API_KEY')
    stripe_checkout = StripeCheckout(api_key=stripe_key, webhook_url='')
    
    try:
        status = await stripe_checkout.get_checkout_status(session_id)
        
        if status.payment_status == 'paid':
            # Credit tokens to user
            usdt_amount = float(payment['usdt_amount'])
            
            wallet = await db.wallets.find_one({'user_id': user['id']}, {'_id': 0})
            if wallet:
                balances = wallet.get('balances', [])
                found = False
                for b in balances:
                    if b['coin_id'] == 'tether':
                        b['amount'] += usdt_amount
                        found = True
                        break
                if not found:
                    balances.append({
                        'coin_id': 'tether',
                        'symbol': 'USDT',
                        'name': 'Tether',
                        'amount': usdt_amount
                    })
                await db.wallets.update_one(
                    {'user_id': user['id']},
                    {'$set': {'balances': balances}}
                )
            
            # Update payment status
            await db.payment_transactions.update_one(
                {'session_id': session_id},
                {'$set': {'payment_status': 'paid', 'completed_at': datetime.now(timezone.utc).isoformat()}}
            )
            
            # Record transaction
            await db.transactions.insert_one({
                'id': str(uuid.uuid4()),
                'user_id': user['id'],
                'type': 'purchase',
                'coin_id': 'tether',
                'amount': usdt_amount,
                'timestamp': datetime.now(timezone.utc).isoformat(),
                'details': {
                    'package': payment['package_name'],
                    'paid_usd': payment['amount'],
                    'session_id': session_id
                }
            })
            
            return {'status': 'completed', 'payment_status': 'paid', 'credited': True, 'amount': usdt_amount}
        
        elif status.status == 'expired':
            await db.payment_transactions.update_one(
                {'session_id': session_id},
                {'$set': {'payment_status': 'expired'}}
            )
            return {'status': 'expired', 'payment_status': 'expired', 'credited': False}
        
        return {'status': status.status, 'payment_status': status.payment_status, 'credited': False}
    
    except Exception as e:
        logger.error(f'Payment status check error: {e}')
        return {'status': 'pending', 'payment_status': 'pending', 'credited': False}

@api_router.post('/webhook/stripe')
async def stripe_webhook(request: Request):
    """Handle Stripe webhooks"""
    try:
        body = await request.body()
        signature = request.headers.get('Stripe-Signature')
        
        stripe_key = os.environ.get('STRIPE_API_KEY')
        stripe_checkout = StripeCheckout(api_key=stripe_key, webhook_url='')
        
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        
        if webhook_response.payment_status == 'paid':
            session_id = webhook_response.session_id
            metadata = webhook_response.metadata
            
            # Credit tokens
            user_id = metadata.get('user_id')
            usdt_amount = float(metadata.get('usdt_amount', 0))
            
            if user_id and usdt_amount > 0:
                wallet = await db.wallets.find_one({'user_id': user_id}, {'_id': 0})
                if wallet:
                    balances = wallet.get('balances', [])
                    found = False
                    for b in balances:
                        if b['coin_id'] == 'tether':
                            b['amount'] += usdt_amount
                            found = True
                            break
                    if not found:
                        balances.append({
                            'coin_id': 'tether',
                            'symbol': 'USDT',
                            'name': 'Tether',
                            'amount': usdt_amount
                        })
                    await db.wallets.update_one(
                        {'user_id': user_id},
                        {'$set': {'balances': balances}}
                    )
                
                await db.payment_transactions.update_one(
                    {'session_id': session_id},
                    {'$set': {'payment_status': 'paid', 'completed_at': datetime.now(timezone.utc).isoformat()}}
                )
        
        return {'received': True}
    except Exception as e:
        logger.error(f'Webhook error: {e}')
        return {'received': False, 'error': str(e)}

@api_router.get('/payments/packages')
async def get_token_packages():
    """Get available token packages"""
    return {
        'packages': [
            {'id': 'starter', 'name': 'Starter Pack', 'usdt': 100, 'price': 100},
            {'id': 'trader', 'name': 'Trader Pack', 'usdt': 500, 'price': 500},
            {'id': 'whale', 'name': 'Whale Pack', 'usdt': 1000, 'price': 1000},
        ],
        'custom': {'min_amount': 10, 'price_per_usdt': 1.0}
    }

# ============= ROOT =============

@api_router.get('/')
async def root():
    return {'message': 'Fity API - Crypto Swap Platform', 'version': '2.0.0', 'features': ['swap', 'wallet', 'payments', 'external_wallets']}

# Include router
app.include_router(api_router)

# Health check endpoint for Kubernetes (must be at root level, not under /api)
@app.get('/health')
async def health_check():
    """Health check endpoint for Kubernetes deployment"""
    return {'status': 'healthy', 'service': 'fity-api'}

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
