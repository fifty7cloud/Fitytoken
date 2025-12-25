# Fity - Crypto Swap Platform

## Original Requirements
Build an app named "Fity" for swapping digital coins where people can buy coins and make coins.

## Architecture & Features Implemented

### Backend (FastAPI + MongoDB)
- **Authentication**: JWT-based login/register with bcrypt password hashing
- **Wallet System**: Each user gets 10,000 USDT on signup
- **Market Data**: Live cryptocurrency prices from CoinGecko API
- **Swap Engine**: Real-time coin-to-coin swaps with 0.3% fee
- **Custom Coins**: Users can create their own tokens
- **Transaction History**: Complete record of all user activities

### Frontend (React + TailwindCSS)
- **Landing Page**: "Noir Electric" dark theme with crypto aesthetics
- **Dashboard**: Portfolio overview with holdings and value
- **Market Page**: Live prices for 20+ cryptocurrencies
- **Swap Interface**: Real-time rate estimates and execution
- **Create Coin**: Custom token creation with preview
- **Transaction History**: Complete activity log

### API Endpoints
- POST /api/auth/register - User registration
- POST /api/auth/login - User authentication
- GET /api/auth/me - Get current user
- GET /api/coins/market - Live market prices
- GET /api/coins/custom - List custom coins
- POST /api/coins/custom - Create custom coin
- GET /api/wallet - Get user wallet
- POST /api/wallet/deposit - Deposit coins
- POST /api/swap - Execute swap
- GET /api/transactions - Transaction history

## Next Tasks
1. Add price charts with historical data (Recharts)
2. Implement order book for custom coins
3. Add notifications for price alerts
4. Implement referral system
5. Add portfolio analytics and P/L tracking
