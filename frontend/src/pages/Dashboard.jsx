import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { Wallet, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const { user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchWallet = async () => {
    try {
      const res = await api.getWallet();
      setWallet(res.data);
    } catch (err) {
      console.error('Failed to fetch wallet:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWallet();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] pt-20 px-4" data-testid="dashboard-loading">
        <div className="max-w-7xl mx-auto animate-pulse space-y-8">
          <div className="h-32 bg-[#0A0A0A] rounded" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => <div key={i} className="h-48 bg-[#0A0A0A] rounded" />)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="dashboard-page">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="font-mono font-bold text-2xl sm:text-3xl mb-2">WELCOME, {user?.username?.toUpperCase()}</h1>
          <p className="text-[#A1A1AA]">Your portfolio overview</p>
        </motion.div>

        {/* Total Value Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass p-6 sm:p-8 mb-8"
          data-testid="total-value-card"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-[#52525B] font-mono text-sm uppercase tracking-wider mb-2">Total Portfolio Value</p>
              <p className="font-mono font-black text-4xl sm:text-5xl" data-testid="portfolio-value">
                ${(wallet?.total_value_usd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="flex gap-3">
              <Button onClick={fetchWallet} variant="outline" size="icon" data-testid="refresh-btn">
                <RefreshCw size={18} />
              </Button>
              <Link to="/swap">
                <Button className="font-mono uppercase" data-testid="swap-now-btn">Swap Now</Button>
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Holdings Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-mono font-bold text-xl">YOUR HOLDINGS</h2>
            <span className="text-[#52525B] font-mono text-sm">{wallet?.balances?.length || 0} ASSETS</span>
          </div>

          {wallet?.balances?.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="holdings-grid">
              {wallet.balances.map((balance, i) => (
                <motion.div
                  key={balance.coin_id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 * i }}
                  className="bg-[#0A0A0A] border border-[#27272A] p-5 hover:border-[#3F3F46] transition-colors"
                  data-testid={`holding-${balance.coin_id}`}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-[#121212] flex items-center justify-center">
                      <span className="font-mono font-bold text-sm">{balance.symbol.slice(0, 2)}</span>
                    </div>
                    <div>
                      <p className="font-mono font-bold">{balance.name}</p>
                      <p className="text-[#52525B] font-mono text-sm">{balance.symbol}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[#52525B] text-sm">Amount</span>
                      <span className="font-mono font-bold">{balance.amount.toLocaleString(undefined, { maximumFractionDigits: 8 })}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#52525B] text-sm">Value</span>
                      <span className="font-mono text-success">${balance.value_usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="bg-[#0A0A0A] border border-[#27272A] p-12 text-center" data-testid="no-holdings">
              <Wallet size={48} className="mx-auto text-[#52525B] mb-4" />
              <p className="text-[#A1A1AA] mb-4">No holdings yet</p>
              <Link to="/swap">
                <Button className="font-mono uppercase">Start Trading</Button>
              </Link>
            </div>
          )}
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <Link to="/swap" className="block" data-testid="quick-swap">
            <div className="bg-[#0A0A0A] border border-[#27272A] p-6 hover:border-[#7000FF] transition-colors text-center">
              <TrendingUp size={24} className="mx-auto mb-3 text-[#7000FF]" />
              <p className="font-mono font-bold">SWAP COINS</p>
            </div>
          </Link>
          <Link to="/market" className="block" data-testid="quick-market">
            <div className="bg-[#0A0A0A] border border-[#27272A] p-6 hover:border-success transition-colors text-center">
              <TrendingUp size={24} className="mx-auto mb-3 text-success" />
              <p className="font-mono font-bold">VIEW MARKET</p>
            </div>
          </Link>
          <Link to="/create" className="block" data-testid="quick-create">
            <div className="bg-[#0A0A0A] border border-[#27272A] p-6 hover:border-[#F59E0B] transition-colors text-center">
              <Wallet size={24} className="mx-auto mb-3 text-[#F59E0B]" />
              <p className="font-mono font-bold">CREATE COIN</p>
            </div>
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
