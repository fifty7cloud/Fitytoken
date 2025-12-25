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
  
  createCustomCoin: (data) => 
    axios.post(`${API}/coins/custom`, data, { headers: getHeaders() }),
  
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
};
