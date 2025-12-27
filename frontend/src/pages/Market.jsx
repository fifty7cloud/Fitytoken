import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { CoinCard } from '../components/CoinCard';
import { motion } from 'framer-motion';
import { RefreshCw, Search } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Market() {
  const [coins, setCoins] = useState([]);
  const [customCoins, setCustomCoins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const { user } = useAuth();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [marketRes, customRes] = await Promise.all([
        api.getMarketCoins(20),
        api.getCustomCoins()
      ]);
      setCoins(marketRes.data);
      setCustomCoins(customRes.data);
    } catch (err) {
      console.error('Failed to fetch market data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, []);

  const handleCoinClick = (coinId) => {
    if (user) {
      navigate(`/swap?coin=${coinId}`);
    } else {
      navigate('/login');
    }
  };

  const filteredCoins = coins.filter(
    (coin) =>
      coin.name.toLowerCase().includes(search.toLowerCase()) ||
      coin.symbol.toLowerCase().includes(search.toLowerCase())
  );

  const filteredCustomCoins = customCoins.filter(
    (coin) =>
      coin.name.toLowerCase().includes(search.toLowerCase()) ||
      coin.symbol.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="market-page">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-mono font-bold text-2xl sm:text-3xl mb-2">MARKET</h1>
              <p className="text-[#A1A1AA]">Live cryptocurrency prices</p>
            </div>
            <div className="flex gap-3">
              <div className="relative">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                <Input
                  placeholder="Search coins..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 w-64 font-mono"
                  data-testid="market-search"
                />
              </div>
              <Button onClick={fetchData} variant="outline" size="icon" data-testid="refresh-market">
                <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Live indicator */}
        <div className="flex items-center gap-2 mb-6">
          <span className="w-2 h-2 rounded-full bg-success pulse-live" />
          <span className="font-mono text-sm text-[#A1A1AA]">LIVE PRICES</span>
        </div>

        {/* Market Coins Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="market-loading">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-48 bg-[#0A0A0A] animate-pulse rounded" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="market-grid">
              {filteredCoins.map((coin) => (
                <CoinCard key={coin.id} coin={coin} onClick={() => handleCoinClick(coin.id)} />
              ))}
            </div>

            {/* Custom Coins Section */}
            {filteredCustomCoins.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-12"
              >
                <h2 className="font-mono font-bold text-xl mb-6">COMMUNITY COINS</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="custom-coins-grid">
                  {filteredCustomCoins.map((coin) => (
                    <motion.div
                      key={coin.id}
                      whileHover={{ y: -4 }}
                      onClick={() => navigate(`/coin/${coin.id}`)}
                      className="bg-[#0A0A0A] border border-[#27272A] p-4 cursor-pointer coin-card"
                      data-testid={`custom-coin-${coin.id}`}
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-full bg-[#7000FF]/20 flex items-center justify-center">
                          <span className="font-mono font-bold text-[#7000FF]">{coin.symbol.slice(0, 2)}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-mono font-bold truncate">{coin.name}</h3>
                          <p className="text-[#52525B] font-mono text-sm">{coin.symbol}</p>
                        </div>
                        {coin.graduation_enabled && !coin.is_graduated && (
                          <span className="px-1.5 py-0.5 bg-[#7000FF]/10 text-[#7000FF] text-xs font-mono flex-shrink-0">
                            PRESALE
                          </span>
                        )}
                        {coin.is_graduated && coin.graduation_enabled && (
                          <span className="px-1.5 py-0.5 bg-success/10 text-success text-xs font-mono flex-shrink-0">
                            ✓
                          </span>
                        )}
                      </div>
                      
                      {/* Graduation Progress Bar */}
                      {coin.graduation_enabled && !coin.is_graduated && (
                        <div className="mb-3">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#52525B]">Graduation</span>
                            <span className="text-[#7000FF] font-mono">{Math.round(coin.graduation_percentage || 0)}%</span>
                          </div>
                          <div className="h-1.5 bg-[#121212] overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-[#7000FF] to-[#9333EA]"
                              style={{ width: `${coin.graduation_percentage || 0}%` }}
                            />
                          </div>
                        </div>
                      )}
                      
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-[#52525B] text-sm">Price</span>
                          <span className="font-mono font-bold">${coin.current_price.toFixed(4)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#52525B] text-sm">Supply</span>
                          <span className="font-mono text-[#A1A1AA]">{coin.total_supply.toLocaleString()}</span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </>
        )}

        {/* Empty state */}
        {!loading && filteredCoins.length === 0 && filteredCustomCoins.length === 0 && (
          <div className="text-center py-16" data-testid="no-results">
            <p className="text-[#A1A1AA]">No coins found matching "{search}"</p>
          </div>
        )}
      </div>
    </div>
  );
}
