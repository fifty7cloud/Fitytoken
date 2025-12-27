import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const getHeaders = () => {
  const token = localStorage.getItem('fity_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const api = {
  // Market
  getMarketCoins: (limit = 20) => 
    axios.get(`${API}/coins/market?limit=${limit}`),
  
  getCoinPrice: (coinId) => 
    axios.get(`${API}/coins/price/${coinId}`),
  
  // Custom Coins
  getCustomCoins: () => 
    axios.get(`${API}/coins/custom`),
  
  getCustomCoin: (coinId) =>
    axios.get(`${API}/coins/custom/${coinId}`),
  
  createCustomCoin: (data) => 
    axios.post(`${API}/coins/custom`, data, { headers: getHeaders() }),
  
  buyCustomCoin: (coinId, amountUsd) =>
    axios.post(`${API}/coins/custom/${coinId}/buy?amount_usd=${amountUsd}`, {}, { headers: getHeaders() }),
  
  // Wallet
  getWallet: () => 
    axios.get(`${API}/wallet`, { headers: getHeaders() }),
  
  deposit: (coinId, amount) => 
    axios.post(`${API}/wallet/deposit`, { coin_id: coinId, amount }, { headers: getHeaders() }),
  
  // Swap
  swap: (fromCoin, toCoin, amount) => 
    axios.post(`${API}/swap`, { from_coin: fromCoin, to_coin: toCoin, amount }, { headers: getHeaders() }),
  
  // Transactions
  getTransactions: (limit = 50) => 
    axios.get(`${API}/transactions?limit=${limit}`, { headers: getHeaders() }),

  // External Wallets
  connectExternalWallet: (walletAddress, walletType, chain) =>
    axios.post(`${API}/wallet/connect`, { wallet_address: walletAddress, wallet_type: walletType, chain }, { headers: getHeaders() }),
  
  getExternalWallets: () =>
    axios.get(`${API}/wallet/external`, { headers: getHeaders() }),
  
  disconnectExternalWallet: (chain) =>
    axios.delete(`${API}/wallet/external/${chain}`, { headers: getHeaders() }),

  // Transfers
  transfer: (toUserId, coinId, amount) =>
    axios.post(`${API}/wallet/transfer`, { to_user_id: toUserId, coin_id: coinId, amount }, { headers: getHeaders() }),

  // Payments
  getTokenPackages: () =>
    axios.get(`${API}/payments/packages`),
  
  buyTokens: (packageId, originUrl, customAmount = null) =>
    axios.post(`${API}/payments/buy-tokens`, { package_id: packageId, origin_url: originUrl, custom_amount: customAmount }, { headers: getHeaders() }),
  
  getPaymentStatus: (sessionId) =>
    axios.get(`${API}/payments/status/${sessionId}`, { headers: getHeaders() }),
};
